import { ValidationError } from "@/lib/errors";
import {
  buscarUserPorEmail,
  obtenerUserSeguro,
  obtenerPasswordHash,
  verificarEmailConCodigo,
  aplicarPasswordConCodigo,
  listarPersonalDeJugador,
} from "@/repositories/user.repository";
import { listarEsperasDeCuenta } from "@/repositories/vinculo.repository";
import { notificar } from "@/services/notificacion.service";
import {
  emitirTokenAuth,
  buscarTokenVigenteDe,
  incrementarIntentos,
  type CodigoValidado,
  type TipoTokenAuth,
} from "@/repositories/token-auth.repository";
import { crearAuditGlobal } from "@/repositories/audit.repository";
import { generarOtp, hashCodigo, mismoHash, MAX_INTENTOS_CODIGO } from "@/lib/tokens";
import { hashPassword, isCommonPassword, verifyPassword } from "@/lib/auth/password";
import { firmarPruebaDeClave } from "@/lib/auth/prueba-de-clave";
import {
  enviarRecuperacion,
  enviarSetPassword,
  enviarVerificacion,
} from "@/services/email.service";

/**
 * Flujos de auth por correo (Capa 3): recuperación, alta de cuenta
 * (set-password) y verificación de email. Todos usan CÓDIGO OTP de 6 dígitos, no
 * enlaces: un código hay que tipearlo de vuelta en el flujo, así un correo
 * equivocado no deja un botón clickeable que tome control de la cuenta (dato
 * sensible: son familias de menores).
 */

type TipoCodigo = "RECUPERACION" | "SET_PASSWORD" | "VERIFICACION_EMAIL";

const TTL: Record<TipoCodigo, number> = {
  RECUPERACION: 30 * 60 * 1000, // 30 min
  SET_PASSWORD: 24 * 60 * 60 * 1000, // 24 h
  VERIFICACION_EMAIL: 48 * 60 * 60 * 1000, // 48 h
};

const MENSAJE_CODIGO_INVALIDO = "El código no es válido o venció. Pide uno nuevo.";
const MENSAJE_CLAVE_NUEVA = "Para verificar tu correo crea una contraseña nueva.";

/** Emite un código (invalidando los previos del mismo tipo). Devuelve el código. */
async function emitirCodigo(userId: string, tipo: TipoCodigo): Promise<string> {
  const codigo = generarOtp();
  await emitirTokenAuth({
    userId,
    tipo,
    tokenHash: hashCodigo(userId, codigo),
    expiraEn: new Date(Date.now() + TTL[tipo]),
  });
  return codigo;
}

/**
 * Puede recuperar la contraseña una cuenta activa y también la desactivada SOLO
 * por un vínculo rechazado: quien prueba el buzón se queda con la cuenta aunque
 * otra persona la haya creado con su correo. Sigue desactivada hasta que vuelva
 * a pedir el vínculo desde el registro.
 */
const admiteRecuperacion = (user: { activo: boolean; desactivadaPorRechazoEn: Date | null }) =>
  user.activo || user.desactivadaPorRechazoEn != null;

/**
 * "Olvidé mi contraseña". NO revela si el correo existe (anti-enumeración):
 * el llamador siempre responde con un mensaje genérico.
 */
export async function solicitarRecuperacion(email: string): Promise<void> {
  const user = await buscarUserPorEmail(email);
  if (!user || !admiteRecuperacion(user)) return;
  const codigo = await emitirCodigo(user.id, "RECUPERACION");
  await enviarRecuperacion(user.email, codigo);
}

/**
 * Envía el link/código para fijar contraseña **sin romper el alta ni el reset**
 * si el correo falla. La clave temporal que se muestra en pantalla queda como
 * respaldo (clave mientras no haya dominio verificado en Resend).
 *
 * Existe para que quien crea una cuenta no tenga que dictar una contraseña
 * temporal por teléfono o WhatsApp: eso la expone en un canal que no controlamos.
 * La URL base la resuelve la capa de acción (necesita `headers()`).
 */
export async function avisarSetPassword(
  email: string,
  urlBase: string,
): Promise<void> {
  try {
    await emitirSetPassword(email, urlBase);
  } catch (e) {
    console.error("[alta] no se pudo enviar el link de set-password:", e);
  }
}

/**
 * Alta de cuenta: envía un código para que el responsable fije su contraseña,
 * más un enlace de comodidad a la página de activación con el correo precargado
 * (el código lo tipea el usuario). Silencioso si el usuario no existe.
 */
export async function emitirSetPassword(
  email: string,
  urlBase: string,
): Promise<void> {
  const user = await buscarUserPorEmail(email);
  if (!user) return;
  const codigo = await emitirCodigo(user.id, "SET_PASSWORD");
  const url = `${urlBase}/recuperar?paso=codigo&email=${encodeURIComponent(
    user.email,
  )}`;
  await enviarSetPassword(user.email, user.nombre, codigo, url);
}

/**
 * Registro: envía un código para verificar la dirección. Silencioso si el
 * usuario no existe o ya está verificado.
 */
export async function emitirVerificacion(email: string): Promise<void> {
  const user = await buscarUserPorEmail(email);
  if (!user || user.emailVerificado) return;
  const codigo = await emitirCodigo(user.id, "VERIFICACION_EMAIL");
  await enviarVerificacion(user.email, user.nombre, codigo);
}

/** ¿El usuario tiene el correo verificado? (aviso suave del panel). */
export async function emailVerificadoDe(userId: string): Promise<boolean> {
  const user = await obtenerUserSeguro(userId);
  // Si no se puede leer, no molestamos con el aviso.
  return user?.emailVerificado ?? true;
}

/** Reenvía el código de verificación al usuario logueado (si falta verificar). */
export async function reenviarVerificacion(userId: string): Promise<void> {
  const user = await obtenerUserSeguro(userId);
  if (!user || user.emailVerificado) return;
  await emitirVerificacion(user.email);
}

/**
 * Confirma el correo del usuario LOGUEADO con su código. Lanza ValidationError
 * si el código es incorrecto o venció (contando intentos). Auditado.
 *
 * Una cuenta de familia, además, crea en el mismo paso una contraseña nueva: quien
 * la tuvo antes (el personal que la restableció, o quien registró un correo ajeno)
 * no debe seguir entrando una vez que el titular probó su buzón. Cambiar el hash
 * cierra todas las sesiones, incluida esta: quien llama debe pedir ingresar de nuevo.
 */
export async function verificarMiEmailConCodigo(
  userId: string,
  codigo: string,
  passwordNueva?: string,
): Promise<{ claveCambiada: boolean }> {
  const registro = await buscarTokenVigenteDe(userId, "VERIFICACION_EMAIL");
  if (!registro || registro.intentos >= MAX_INTENTOS_CODIGO) {
    throw new ValidationError(MENSAJE_CODIGO_INVALIDO);
  }
  if (!mismoHash(registro.tokenHash, hashCodigo(userId, codigo))) {
    await incrementarIntentos(registro.id);
    throw new ValidationError("Código incorrecto.");
  }
  const user = await obtenerUserSeguro(userId);
  if (!user) throw new ValidationError("Sesión inválida.");

  const codigoValidado: CodigoValidado = {
    id: registro.id,
    userId: user.id,
    tipo: "VERIFICACION_EMAIL",
  };
  const auditar = (accion: string) =>
    crearAuditGlobal({
      actorId: user.id,
      actorRol: user.rol,
      accion,
      entidad: "User",
      entidadId: user.id,
      escuelaId: user.escuelaId,
    });

  if (user.rol !== "JUGADOR") {
    if (!(await verificarEmailConCodigo(codigoValidado))) {
      throw new ValidationError(MENSAJE_CODIGO_INVALIDO);
    }
    await auditar("VERIFICAR_EMAIL");
    return { claveCambiada: false };
  }

  // Se valida antes de gastar el código: si la contraseña no sirve, el titular
  // puede corregirla con el mismo código.
  if (!passwordNueva) {
    throw new ValidationError(MENSAJE_CLAVE_NUEVA);
  }
  if (isCommonPassword(passwordNueva)) {
    throw new ValidationError("Esa contraseña es demasiado común, elige otra.");
  }
  const actual = await obtenerPasswordHash(user.id);
  if (!actual) throw new ValidationError("Sesión inválida.");
  if (await verifyPassword(passwordNueva, actual.passwordHash)) {
    throw new ValidationError(
      "La contraseña nueva debe ser distinta de la que usas ahora.",
    );
  }

  if (!(await verificarEmailConCodigo(codigoValidado, await hashPassword(passwordNueva)))) {
    throw new ValidationError(MENSAJE_CODIGO_INVALIDO);
  }
  await auditar("VERIFICAR_EMAIL");
  await auditar("CAMBIAR_PASSWORD");
  await avisarVinculoListo(user.id, user.escuelaId);
  return { claveCambiada: true };
}

/**
 * Si la familia tenía un vínculo esperando, la dirección se entera de que ya puede
 * confirmarlo (antes solo lo veía al entrar a Jugadores). Un aviso que falla no
 * deshace la verificación.
 */
async function avisarVinculoListo(userId: string, escuelaId: string | null) {
  if (!escuelaId) return;
  try {
    if ((await listarEsperasDeCuenta(userId)).length === 0) return;
    const direccion = (await listarPersonalDeJugador(escuelaId, ""))
      .filter((u) => u.rol === "ESCUELA_ADMIN")
      .map((u) => u.id);
    await notificar(direccion, {
      tipo: "SISTEMA",
      titulo: "Ya puedes confirmar un vínculo",
      cuerpo: "Una familia verificó su correo y está esperando tu confirmación.",
      url: "/escuela/jugadores",
      prioridad: "alta",
    });
  } catch (e) {
    console.error("[vinculo] no se avisó a la dirección:", e instanceof Error ? e.message : e);
  }
}

/**
 * Fija una contraseña nueva validando el CÓDIGO (recuperación o alta de cuenta).
 * Como el usuario probó acceso al correo (recibió el código), el email queda
 * verificado. Anti-fuerza-bruta por intentos del token. Auditado.
 */
export async function fijarPasswordConCodigo(
  email: string,
  codigo: string,
  nueva: string,
): Promise<{ pruebaDeClave?: string }> {
  if (isCommonPassword(nueva)) {
    throw new ValidationError("Esa contraseña es demasiado común, elige otra.");
  }

  const user = await buscarUserPorEmail(email);
  // Mensaje genérico e idéntico en todos los caminos: no revela si el correo
  // existe ni por qué falla (anti-enumeración / anti-fuerza-bruta).
  const invalido = new ValidationError(MENSAJE_CODIGO_INVALIDO);
  if (!user || !admiteRecuperacion(user)) throw invalido;

  // Los códigos vigentes de los dos tipos: el que se presenta puede ser de
  // cualquiera. Solo un código que no coincide con ninguno cuenta como intento
  // fallido (en todos); uno válido de otro tipo no gasta los del primero.
  const hash = hashCodigo(user.id, codigo);
  const tipos: TipoTokenAuth[] = ["SET_PASSWORD", "RECUPERACION"];
  const vigentes = [];
  for (const tipo of tipos) {
    const reg = await buscarTokenVigenteDe(user.id, tipo);
    if (reg && reg.intentos < MAX_INTENTOS_CODIGO) vigentes.push({ ...reg, tipo });
  }
  const registro = vigentes.find((reg) => mismoHash(reg.tokenHash, hash));
  if (!registro) {
    for (const reg of vigentes) await incrementarIntentos(reg.id);
    throw invalido;
  }

  // Una familia no puede dejar la contraseña que ya tiene: es la que pudo poner
  // quien la restableció. Se mira con el código ya validado y antes de gastarlo.
  if (user.rol === "JUGADOR") {
    const actual = await obtenerPasswordHash(user.id);
    if (!actual) throw invalido;
    if (await verifyPassword(nueva, actual.passwordHash)) {
      throw new ValidationError("La contraseña nueva debe ser distinta de la que usas ahora.");
    }
  }

  const passwordHash = await hashPassword(nueva);
  // Todo en una transacción. Cuenta rechazada: ningún código pedido por quien la
  // tenía antes sigue vivo (sus sesiones ya cayeron con la contraseña). Fijarla con
  // un código prueba el buzón → el correo queda verificado.
  const aplicada = await aplicarPasswordConCodigo({
    codigo: { id: registro.id, userId: user.id, tipo: registro.tipo },
    passwordHash,
    invalidarTodosLosCodigos: !user.activo,
    auditoria: {
      actorId: user.id,
      actorRol: user.rol,
      accion: "FIJAR_PASSWORD",
      entidad: "User",
      entidadId: user.id,
      escuelaId: user.escuelaId,
    },
  });
  if (!aplicada) throw invalido;
  return user.activo ? {} : { pruebaDeClave: firmarPruebaDeClave(user.id, passwordHash) };
}
