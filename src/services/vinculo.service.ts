/**
 * Confirmación, por la escuela, de quien se vinculó a un jugador que YA existía.
 * Hasta entonces esa cuenta no ve nada del jugador (`lib/vinculo`).
 *
 * Solo la dirección de la escuela confirma o rechaza: el entrenador ve los
 * códigos de jugador, así que no puede ser quien apruebe.
 */
import type { AuthContext } from "@/lib/auth/context";
import { requireEscuela, requireRole } from "@/lib/auth/guards";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { DECLARACION_ACUDIENTE_VERSION } from "@/lib/legal";
import { rateLimit } from "@/lib/rate-limit";
import { registrarAuditoria } from "@/services/audit.service";
import { acudienteConfirmado } from "@/lib/vinculo";
import { listarHijos, obtenerJugadorPorCodigo } from "@/repositories/jugador.repository";
import {
  listarPersonalDeJugador,
  nombresDeUsuariosDeEscuela,
  obtenerUserSeguro,
} from "@/repositories/user.repository";
import {
  cancelarSolicitudPropia,
  confirmarVinculoPendiente,
  contarVinculosPendientes,
  listarEsperasDeCuenta,
  listarHijosConfirmadosDeCuentas,
  listarVinculosPendientes,
  obtenerVinculoPendiente,
  rechazarVinculoPendiente,
  solicitarVinculoDeCuentaExistente,
} from "@/repositories/vinculo.repository";
import { armarNotificaciones } from "@/services/notificacion.service";
import { enviarVinculoConfirmado } from "@/services/email.service";
import { obtenerEscuela } from "@/repositories/escuela.repository";
import { urlPublicaBase } from "@/lib/url-publica";

export interface VinculoPendienteDTO {
  jugadorId: string;
  jugadorNombre: string;
  categoriaNombre: string;
  solicitanteId: string;
  solicitanteNombre: string;
  solicitanteEmail: string;
  /** Sin verificar no se puede confirmar. */
  correoVerificado: boolean;
  desde: string;
  /** La cuenta ya existía y tenía hijos confirmados: suma a otro. */
  cuentaExistente: boolean;
  /** Nombres de los hijos que esa cuenta ya tiene confirmados. */
  hijosConfirmados: string[];
  /**
   * Nombre del entrenador que inscribió al jugador y creó esta cuenta; `null` si el
   * pedido lo hizo la propia familia (con el código del jugador).
   */
  inscritoPorNombre: string | null;
}

const SIN_VERIFICAR =
  "Esa cuenta todavía no ha verificado su correo. Pídele a la familia que entre y lo verifique para poder confirmarla.";
const YA_NO_ESTA = "Esa solicitud ya no está pendiente. Recarga la página.";

function exigirDireccion(ctx: AuthContext): string {
  requireRole(ctx, ["ESCUELA_ADMIN"]);
  return requireEscuela(ctx);
}

export async function listarVinculosPorConfirmar(
  ctx: AuthContext,
): Promise<VinculoPendienteDTO[]> {
  const escuelaId = exigirDireccion(ctx);
  const filas = await listarVinculosPendientes(escuelaId);
  const yaTenian = await listarHijosConfirmadosDeCuentas(
    escuelaId,
    [...new Set(filas.flatMap((j) => (j.padre ? [j.padre.id] : [])))],
  );
  const hijosDe = (cuentaId: string) =>
    yaTenian.filter((h) => h.cuentaId === cuentaId).map((h) => h.nombre);
  // Solo nombres de gente de ESTA escuela: un id que no lo sea no deja rastro.
  const inscriptores = await nombresDeUsuariosDeEscuela(
    escuelaId,
    [...new Set(filas.flatMap((j) => (j.vinculoInscritoPorId ? [j.vinculoInscritoPorId] : [])))],
  );
  const nombreDelInscriptor = (id: string | null) =>
    id ? (inscriptores.find((u) => u.id === id)?.nombre ?? "Un entrenador") : null;
  return filas.flatMap((j) =>
    j.padre
      ? [
          {
            jugadorId: j.id,
            jugadorNombre: `${j.nombre} ${j.apellido}`,
            categoriaNombre: j.categoria.nombre,
            solicitanteId: j.padre.id,
            solicitanteNombre: j.padre.nombre,
            solicitanteEmail: j.padre.email,
            correoVerificado: j.padre.emailVerificado,
            desde: j.vinculoPorConfirmarDesde!.toISOString(),
            cuentaExistente: hijosDe(j.padre.id).length > 0,
            hijosConfirmados: hijosDe(j.padre.id),
            inscritoPorNombre: nombreDelInscriptor(j.vinculoInscritoPorId),
          },
        ]
      : [],
  );
}

export async function contarVinculosPorConfirmar(ctx: AuthContext): Promise<number> {
  return contarVinculosPendientes(exigirDireccion(ctx));
}

async function cargarPendiente(ctx: AuthContext, jugadorId: string, solicitanteId: string) {
  const escuelaId = exigirDireccion(ctx);
  const jugador = await obtenerVinculoPendiente(escuelaId, jugadorId, solicitanteId);
  if (!jugador) throw new NotFoundError(YA_NO_ESTA);
  return { escuelaId, jugador };
}

const auditoriaDe = (ctx: AuthContext, escuelaId: string, accion: string, jugadorId: string) => ({
  actorId: ctx.userId,
  actorRol: ctx.rol,
  accion,
  entidad: "Jugador",
  entidadId: jugadorId,
  escuelaId,
});

export async function confirmarVinculo(
  ctx: AuthContext,
  jugadorId: string,
  solicitanteId: string,
): Promise<void> {
  const { escuelaId, jugador } = await cargarPendiente(ctx, jugadorId, solicitanteId);
  // Los datos del formulario los escribe quien reclama: solo el código enviado
  // al buzón prueba que el correo que ve la escuela es suyo.
  if (!jugador.padre?.emailVerificado) throw new ValidationError(SIN_VERIFICAR);
  const res = await confirmarVinculoPendiente({
    escuelaId,
    jugadorId,
    solicitanteId,
    auditoria: auditoriaDe(ctx, escuelaId, "CONFIRMAR_VINCULO", jugadorId),
    avisos: armarNotificaciones([solicitanteId], {
      tipo: "SISTEMA",
      titulo: "La escuela confirmó tu vínculo",
      cuerpo: `Ya puedes ver a ${jugador.nombre} en tu cuenta.`,
      url: "/jugador",
    }),
  });
  if (!res.ok) throw new NotFoundError(YA_NO_ESTA);
  await avisarPorCorreo(escuelaId, jugador.padre);
}

/** El vínculo ya quedó confirmado: un correo que falla no lo deshace. */
async function avisarPorCorreo(escuelaId: string, familia: { email: string; nombre: string }) {
  try {
    const escuela = await obtenerEscuela(escuelaId);
    if (!escuela) return;
    await enviarVinculoConfirmado(
      familia.email,
      familia.nombre,
      escuela.nombre,
      `${urlPublicaBase()}/login`,
    );
  } catch (e) {
    console.error("[vinculo] no se envió el aviso:", e instanceof Error ? e.message : e);
  }
}

export async function rechazarVinculo(
  ctx: AuthContext,
  jugadorId: string,
  solicitanteId: string,
): Promise<{ cuentaDesactivada: boolean }> {
  const { escuelaId } = await cargarPendiente(ctx, jugadorId, solicitanteId);
  const res = await rechazarVinculoPendiente({
    escuelaId,
    jugadorId,
    solicitanteId,
    auditoria: auditoriaDe(ctx, escuelaId, "RECHAZAR_VINCULO", jugadorId),
    // Sin el nombre del menor: para esa cuenta nunca fue suyo.
    avisos: armarNotificaciones([solicitanteId], {
      tipo: "SISTEMA",
      titulo: "La escuela no confirmó tu solicitud de vínculo",
      cuerpo: "Si crees que es un error, comunícate con la escuela.",
    }),
  });
  if (!res.ok) throw new NotFoundError(YA_NO_ESTA);
  return { cuentaDesactivada: res.cuentaDesactivada };
}

export interface EsperaDeVinculoDTO {
  escuelaNombre: string;
  /** Los códigos que escribió la propia cuenta: nada más del jugador. */
  codigos: string[];
  /** Hay un vínculo que inscribió un entrenador (la familia no escribió ese código). */
  porInscripcion: boolean;
}

/** `null` si la cuenta no está esperando ninguna confirmación. */
export async function obtenerMiEsperaDeVinculo(
  ctx: AuthContext,
): Promise<EsperaDeVinculoDTO | null> {
  requireRole(ctx, ["JUGADOR"]);
  const filas = await listarEsperasDeCuenta(ctx.userId);
  if (filas.length === 0) return null;
  return {
    escuelaNombre: filas[0].escuela.nombre,
    // Solo lo que la propia cuenta pidió: el código de un jugador que inscribió un
    // entrenador no lo escribió ella y no se le muestra.
    codigos: filas.flatMap((f) =>
      f.codigoJugador && !f.vinculoInscritoPorId ? [f.codigoJugador] : [],
    ),
    porInscripcion: filas.some((f) => !!f.vinculoInscritoPorId),
  };
}

// --- Una cuenta de familia suma OTRO jugador por su código ------------------

/** Solicitudes pendientes simultáneas que admite una cuenta. */
export const TOPE_PENDIENTES_POR_CUENTA = 3;

/** Intentos con código por cuenta (por hora y por día) y por conexión (por hora). */
const INTENTOS_POR_CUENTA_HORA = 5;
const INTENTOS_POR_CUENTA_DIA = 15;
const INTENTOS_POR_IP_HORA = 15;
const CANCELACIONES_POR_CUENTA_HORA = 20;
const HORA = 60 * 60 * 1000;

/**
 * Un código desconocido, de otra escuela o de un jugador que ya tiene acudiente
 * recibe EXACTAMENTE esta respuesta: el código es un secreto enumerable y distinguir
 * los casos serviría para recorrerlos.
 */
const SOLICITUD_NO_ENVIADA =
  "No pudimos enviar la solicitud. Revisa el código del jugador con la escuela e inténtalo de nuevo.";
const YA_ES_TUYO = "Ese jugador ya está en tu cuenta o ya lo pediste.";
const SIN_CORREO_VERIFICADO =
  "Para sumar a otro hijo primero verifica tu correo: pide el código e ingrésalo en tu perfil.";
const SIN_HIJO_CONFIRMADO =
  "Sumar a otro hijo es para quien ya tiene un hijo confirmado por la escuela.";

export interface EstadoSumarHijoDTO {
  /** Es acudiente de al menos un jugador confirmado: solo así tiene sentido ofrecerlo. */
  esAcudiente: boolean;
  disponible: boolean;
  /** Por qué no está disponible, para decírselo a la familia. */
  motivo: string | null;
  /** Los códigos que esta cuenta pidió y la escuela todavía no confirma. */
  esperas: string[];
  tope: number;
}

/** Lo que cuenta una cuenta para pedir otro jugador: su estado y sus pendientes. */
async function cuentaPuedeSumar(ctx: AuthContext) {
  const [cuenta, hijos, esperas] = await Promise.all([
    obtenerUserSeguro(ctx.userId),
    listarHijos(ctx.userId),
    listarEsperasDeCuenta(ctx.userId),
  ]);
  // Acudiente de verdad: un hijo APROBADO por la escuela (ACTIVO) y con el vínculo
  // confirmado. Uno recién inscrito (PENDIENTE) no basta.
  const esAcudiente = hijos.some(
    (h) => h.estado === "ACTIVO" && acudienteConfirmado(h) === ctx.userId,
  );
  let motivo: string | null = null;
  if (!cuenta?.emailVerificado) motivo = SIN_CORREO_VERIFICADO;
  else if (!esAcudiente) motivo = SIN_HIJO_CONFIRMADO;
  else if (esperas.length >= TOPE_PENDIENTES_POR_CUENTA) {
    motivo = `Ya tienes ${TOPE_PENDIENTES_POR_CUENTA} solicitudes pendientes. Espera a que la escuela las confirme antes de pedir otra.`;
  }
  return { motivo, esAcudiente, hijos, esperas, cuentaNombre: cuenta?.nombre ?? "" };
}

export async function estadoParaSumarHijo(ctx: AuthContext): Promise<EstadoSumarHijoDTO> {
  requireRole(ctx, ["JUGADOR"]);
  const { motivo, esAcudiente, esperas } = await cuentaPuedeSumar(ctx);
  return {
    esAcudiente,
    disponible: motivo === null,
    motivo,
    // Lo que pidió la familia: un vínculo que inscribió un entrenador no se lista ni se cancela acá.
    esperas: esperas.flatMap((e) =>
      e.codigoJugador && !e.vinculoInscritoPorId ? [e.codigoJugador] : [],
    ),
    tope: TOPE_PENDIENTES_POR_CUENTA,
  };
}

/**
 * Una cuenta de familia YA verificada y con al menos un hijo confirmado pide
 * vincularse con otro jugador de su propia escuela, con su código. Queda por
 * confirmar (`lib/vinculo`): hasta que la escuela lo apruebe no ve nada de ese
 * jugador. Cada pedido guarda la declaración de acudiente con fecha y versión, deja
 * rastro y avisa a la dirección (no al entrenador, que ve los códigos).
 *
 * La escuela es la de la cuenta: nunca se pregunta ni se acepta del cliente.
 */
export async function solicitarVinculoDeOtroHijo(
  ctx: AuthContext,
  input: { codigoJugador: string },
  ip: string,
): Promise<{ mensaje: string }> {
  requireRole(ctx, ["JUGADOR"]);
  const escuelaId = requireEscuela(ctx);

  // Antes que cualquier consulta: cada intento cuenta, acierte o no.
  const limites = await Promise.all([
    rateLimit(`sumarhijo:cuenta:${ctx.userId}`, INTENTOS_POR_CUENTA_HORA, HORA),
    rateLimit(`sumarhijo:dia:${ctx.userId}`, INTENTOS_POR_CUENTA_DIA, 24 * HORA),
    rateLimit(`sumarhijo:ip:${ip}`, INTENTOS_POR_IP_HORA, HORA),
  ]);
  if (limites.some((l) => !l.ok)) {
    // Un rastro por hora basta para detectar sondeos sin llenar el historial.
    const anotar = await rateLimit(`sumarhijo:rastro:${ctx.userId}`, 1, HORA);
    if (anotar.ok) {
      await registrarAuditoria(ctx, {
        accion: "TOPE_DE_INTENTOS_VINCULO",
        entidad: "User",
        entidadId: ctx.userId,
        escuelaId,
      });
    }
    throw new ValidationError("Demasiados intentos. Inténtalo más tarde.");
  }

  const { motivo, hijos, esperas, cuentaNombre } = await cuentaPuedeSumar(ctx);
  if (motivo) throw new ValidationError(motivo);

  const codigo = input.codigoJugador;
  // Solo lo que la propia cuenta ya conoce: su código y sus pedidos.
  if (hijos.some((h) => h.codigoJugador === codigo) || esperas.some((e) => e.codigoJugador === codigo)) {
    throw new ValidationError(YA_ES_TUYO);
  }

  // Código desconocido, de otra escuela o ya con acudiente: el MISMO trabajo (misma
  // búsqueda, mismo aviso armado y misma transacción) antes de contestar lo mismo. Sin
  // jugador, el id vacío no coincide con nada y la transacción falla igual que si otro
  // se hubiera adelantado.
  const jugador = await obtenerJugadorPorCodigo(escuelaId, codigo);
  const direccion = (await listarPersonalDeJugador(escuelaId, jugador?.categoriaId ?? ""))
    .filter((u) => u.rol === "ESCUELA_ADMIN")
    .map((u) => u.id);

  const res = await solicitarVinculoDeCuentaExistente({
    escuelaId,
    jugadorId: jugador?.id ?? "",
    solicitanteId: ctx.userId,
    declaracionEn: new Date(),
    declaracionVersion: DECLARACION_ACUDIENTE_VERSION,
    tope: TOPE_PENDIENTES_POR_CUENTA,
    auditoria: {
      actorId: ctx.userId,
      actorRol: ctx.rol,
      accion: "SOLICITAR_VINCULO",
      entidad: "Jugador",
      entidadId: jugador?.id ?? "",
      escuelaId,
      motivo: "cuenta existente suma otro hijo",
    },
    avisos: armarNotificaciones(direccion, {
      tipo: "SISTEMA",
      titulo: "Vínculo por confirmar",
      cuerpo: `${cuentaNombre} ya tiene cuenta y pide sumar como acudiente a ${jugador ? `${jugador.nombre} ${jugador.apellido}` : ""}. Confírmalo o recházalo en Jugadores; para confirmar, su correo ya está verificado.`,
      url: "/escuela/jugadores",
      prioridad: "alta",
    }),
  });
  if (!res.ok) throw new ValidationError(SOLICITUD_NO_ENVIADA);

  return {
    mensaje:
      "Solicitud enviada. Hasta que la escuela confirme el vínculo no verás nada de ese jugador; te avisaremos cuando lo haga.",
  };
}

/**
 * La familia retira un pedido suyo que la escuela todavía no confirmó. Libera el cupo,
 * borra la declaración que hizo y deja rastro. Solo funciona sobre lo que sigue pendiente
 * y es de esa cuenta: no revela nada de ningún otro jugador.
 */
export async function cancelarSolicitudDeOtroHijo(
  ctx: AuthContext,
  input: { codigoJugador: string },
): Promise<{ mensaje: string }> {
  requireRole(ctx, ["JUGADOR"]);
  const escuelaId = requireEscuela(ctx);
  // Como pedir, retirar también escribe y deja rastro: tope por cuenta.
  const limite = await rateLimit(`cancelarhijo:cuenta:${ctx.userId}`, CANCELACIONES_POR_CUENTA_HORA, HORA);
  if (!limite.ok) throw new ValidationError("Demasiados intentos. Inténtalo más tarde.");
  const { esAcudiente } = await cuentaPuedeSumar(ctx);
  if (!esAcudiente) throw new ValidationError(SIN_HIJO_CONFIRMADO);
  const res = await cancelarSolicitudPropia({
    escuelaId,
    codigoJugador: input.codigoJugador,
    solicitanteId: ctx.userId,
    auditoria: {
      actorId: ctx.userId,
      actorRol: ctx.rol,
      accion: "CANCELAR_VINCULO",
      entidad: "Jugador",
      entidadId: "",
      escuelaId,
      motivo: "la familia retiró su propia solicitud",
    },
  });
  if (!res.ok) throw new ValidationError("Esa solicitud ya no está pendiente.");
  return { mensaje: `Cancelaste tu solicitud del código ${input.codigoJugador}.` };
}
