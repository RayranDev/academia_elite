import { ValidationError } from "@/lib/errors";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { huellaDePassword } from "@/lib/auth/huella-password";
import { firmarPruebaDeClave, pruebaDeClaveValida } from "@/lib/auth/prueba-de-clave";
import { rateLimit } from "@/lib/rate-limit";
import { DECLARACION_ACUDIENTE_VERSION, TERMINOS_VERSION } from "@/lib/legal";
import { obtenerCodigoPorValor } from "@/repositories/codigo.repository";
import {
  emailExisteGlobal,
  buscarEscuelaPorSlugOCodigoRef,
} from "@/repositories/escuela.repository";
import { obtenerJugadorPorCodigo } from "@/repositories/jugador.repository";
import {
  buscarCuentaPorCorreo,
  listarPersonalDeJugador,
} from "@/repositories/user.repository";
import { armarNotificaciones } from "@/services/notificacion.service";
import {
  crearPadreYJugadorConCodigo,
  vincularPadreAJugador,
} from "@/repositories/registro.repository";
import type { RegistroInput, VincularHijoInput } from "@/lib/validators/registro";

/** Constancia de lo que aceptó y declaró quien crea la cuenta, con fecha y versión. */
function constanciasDeRegistro() {
  const ahora = new Date();
  return {
    terminosAceptadosEn: ahora,
    terminosVersion: TERMINOS_VERSION,
    declaracionAcudienteEn: ahora,
    declaracionAcudienteVersion: DECLARACION_ACUDIENTE_VERSION,
  };
}

const EMAIL_EN_USO = "Ya existe una cuenta con ese email.";

/** Igual para todos los casos de la vinculación: no dice en qué estado está la cuenta. */
const EMAIL_EN_USO_AL_VINCULAR = `${EMAIL_EN_USO} Si es tuya y la escuela no confirmó tu solicitud, recupera tu contraseña y vuelve a intentarlo desde este navegador.`;

/** Claves que se pueden probar por hora contra una cuenta rechazada, entre todos. */
const TOPE_REINTENTOS = 10;

/**
 * El correo ya tiene cuenta: solo se reusa si quedó desactivada ÚNICAMENTE por
 * un vínculo rechazado en esta escuela y quien pide sabe su contraseña. Todo lo
 * demás recibe la misma respuesta. La contraseña se compara aunque la cuenta no
 * sirva, para que el tiempo de respuesta no las distinga.
 *
 * El tope compartido frena adivinar desde muchas conexiones. Como otros pueden
 * gastarlo, no rige para quien trae la prueba de la contraseña vigente, y
 * recuperarla (buzón) lo renueva.
 */
async function cuentaRechazadaReutilizable(
  email: string,
  password: string,
  escuelaId: string,
  prueba: string | undefined,
): Promise<{ id: string; passwordHash: string } | null> {
  const cuenta = await buscarCuentaPorCorreo(email);
  if (!cuenta) return null;
  const claveCorrecta = await verifyPassword(password, cuenta.passwordHash);
  const reutilizable =
    !cuenta.activo &&
    cuenta.desactivadaPorRechazoEn != null &&
    cuenta.rol === "JUGADOR" &&
    cuenta.escuelaId === escuelaId;
  if (!reutilizable) throw new ValidationError(EMAIL_EN_USO_AL_VINCULAR);
  if (!pruebaDeClaveValida(prueba, cuenta.id, cuenta.passwordHash)) {
    const tope = await rateLimit(
      `reintento:${cuenta.id}:${huellaDePassword(cuenta.passwordHash)}`,
      TOPE_REINTENTOS,
      60 * 60 * 1000,
    );
    if (!tope.ok) throw new ValidationError(EMAIL_EN_USO_AL_VINCULAR);
  }
  if (!claveCorrecta) throw new ValidationError(EMAIL_EN_USO_AL_VINCULAR);
  return { id: cuenta.id, passwordHash: cuenta.passwordHash };
}

/**
 * Auto-registro del padre con código de invitación (público, sin ctx).
 * Crea la cuenta del padre (rol JUGADOR, gestionada por él) y el jugador en
 * estado PENDIENTE hasta que el DT lo apruebe. La escritura atómica (con la
 * re-lectura anti-carrera) vive en el repositorio.
 */
export async function registrarConCodigo(input: RegistroInput): Promise<void> {
  const codigo = await obtenerCodigoPorValor(input.codigo);
  const ahora = Date.now();
  // El código de una escuela inactiva no vale: mismo mensaje que uno inválido.
  const valido =
    codigo &&
    codigo.escuela.activa &&
    codigo.activo &&
    codigo.usos < codigo.usosMaximos &&
    codigo.expiraEn.getTime() > ahora;
  if (!valido) {
    throw new ValidationError("Código inválido, agotado o caducado.");
  }
  if (await emailExisteGlobal(input.padreEmail)) {
    throw new ValidationError(EMAIL_EN_USO);
  }

  const resultado = await crearPadreYJugadorConCodigo({
    codigoId: codigo.id,
    escuelaId: codigo.escuelaId,
    categoriaId: codigo.categoriaId,
    padreEmail: input.padreEmail,
    padrePasswordHash: await hashPassword(input.password),
    padreNombre: input.padreNombre,
    ...constanciasDeRegistro(),
    jugadorNombre: input.jugadorNombre,
    jugadorApellido: input.jugadorApellido,
    fechaNacimiento: input.fechaNacimiento,
    posicion: input.posicion,
    genero: input.genero ?? null,
  });
  if (!resultado.ok) {
    throw new ValidationError("El código acaba de agotarse.");
  }
}

/**
 * Registro del padre vinculándose a un hijo YA existente, con el código de la
 * escuela (slug o codigoRef) y el código del jugador (público, sin ctx). Crea la
 * cuenta del padre y la vincula al perfil del hijo en una transacción: si la
 * validación falla NO queda ninguna cuenta a medias.
 *
 * Los códigos no prueban quién es: el vínculo queda por confirmar y la cuenta no
 * ve nada del jugador hasta que la dirección de la escuela lo apruebe. Quien fue
 * rechazado (p. ej. por un código mal escrito) vuelve a intentar desde acá.
 */
export async function registrarPadreYVincular(
  input: VincularHijoInput,
  prueba?: string,
): Promise<{ pruebaDeClave?: string }> {
  const escuela = await buscarEscuelaPorSlugOCodigoRef(input.codigoEscuela);
  // Inactiva responde igual que inexistente, como su landing pública.
  if (!escuela?.activa) {
    throw new ValidationError("No encontramos esa escuela. Revisa el código de escuela.");
  }
  const jugador = await obtenerJugadorPorCodigo(escuela.id, input.codigoJugador);
  if (!jugador) {
    throw new ValidationError(
      "No encontramos un jugador con ese código en esa escuela. Verifica los datos con la escuela.",
    );
  }
  if (jugador.padreUserId) {
    // Duplicidad: ya tiene un padre vinculado. No se crea ninguna cuenta.
    throw new ValidationError(
      "Ese jugador ya tiene un padre/tutor vinculado. Si crees que es un error, contacta a la escuela.",
    );
  }
  const cuentaRechazada = await cuentaRechazadaReutilizable(
    input.padreEmail,
    input.password,
    escuela.id,
    prueba,
  );

  const direccion = (await listarPersonalDeJugador(escuela.id, jugador.categoriaId))
    .filter((u) => u.rol === "ESCUELA_ADMIN")
    .map((u) => u.id);

  const padrePasswordHash = await hashPassword(input.password);
  const resultado = await vincularPadreAJugador({
    avisos: armarNotificaciones(direccion, {
      tipo: "SISTEMA",
      titulo: "Vínculo por confirmar",
      cuerpo: `${input.padreNombre} pide vincularse como acudiente de ${jugador.nombre} ${jugador.apellido}. Confírmalo o recházalo en Jugadores; para confirmar, antes tiene que verificar su correo.`,
      url: "/escuela/jugadores",
      prioridad: "alta",
    }),
    jugadorId: jugador.id,
    escuelaId: escuela.id,
    padreEmail: input.padreEmail,
    padrePasswordHash,
    padreNombre: input.padreNombre,
    ...constanciasDeRegistro(),
    cuentaRechazada,
  });
  if (!resultado.ok) {
    throw new ValidationError(
      resultado.motivo === "YA_VINCULADO"
        ? "Ese jugador ya tiene un padre/tutor vinculado."
        : EMAIL_EN_USO_AL_VINCULAR,
    );
  }
  return { pruebaDeClave: firmarPruebaDeClave(resultado.cuentaId, padrePasswordHash) };
}
