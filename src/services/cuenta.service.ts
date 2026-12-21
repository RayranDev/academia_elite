import type { AuthContext } from "@/lib/auth/context";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { requireRole, assertOwnPlayer } from "@/lib/auth/guards";
import {
  obtenerPasswordHash,
  actualizarPasswordUser,
  actualizarUserDatos,
  actualizarEmailUser,
  obtenerUserSeguro,
} from "@/repositories/user.repository";
import {
  listarHijos,
  actualizarIdentidadJugadorPropio,
} from "@/repositories/jugador.repository";
import { emailExisteGlobal } from "@/repositories/escuela.repository";
import { aGenero } from "@/lib/mappers/genero";
import type { Genero } from "@/types";
import {
  crearTokenAuth,
  buscarTokenVigenteDe,
  marcarTokenUsado,
  invalidarTokensDe,
  invalidarTodosLosTokensDe,
  incrementarIntentos,
} from "@/repositories/token-auth.repository";
import { registrarAuditoria } from "@/services/audit.service";
import { enviarCodigoCambioEmail } from "@/services/email.service";
import { generarOtp, hashToken } from "@/lib/tokens";
import {
  hashPassword,
  verifyPassword,
  isCommonPassword,
} from "@/lib/auth/password";

// Ventana de validez y tope de intentos del código de cambio de email. Mismos
// valores que el OTP de login: 10 min, 5 intentos antes de invalidarlo.
const TTL_CAMBIO_EMAIL = 10 * 60 * 1000;
const MAX_INTENTOS_CAMBIO_EMAIL = 5;

// El hash incluye el userId para que el tokenHash (@unique) no colisione entre
// usuarios que reciban el mismo código de 6 dígitos.
function hashCodigoEmail(userId: string, codigo: string): string {
  return hashToken(`${userId}:${codigo}`);
}

/**
 * El cambio de correo propio prueba el buzón nuevo, no que quien lo pide sea el
 * titular. Por eso una cuenta de familia solo puede cambiarlo cuando el actual
 * ya está verificado; los demás roles, siempre.
 */
function puedeCambiarSuEmail(user: {
  rol: string;
  emailVerificado: boolean;
}): boolean {
  return user.rol !== "JUGADOR" || user.emailVerificado;
}

/** La corrección de una dirección mal escrita solo la puede hacer el SUPER_ADMIN. */
const MENSAJE_CAMBIO_EMAIL_BLOQUEADO =
  "Para cambiar tu correo primero verifica el actual. Si está mal escrito, pide a tu escuela que solicite la corrección al equipo de Academia Élite.";

export interface EstadoBloqueoDTO {
  rol: string;
  bloqueado: boolean;
  bloqueoTipo: string | null;
  bloqueoMensaje: string | null;
}

/** Estado de bloqueo del usuario (pantalla de acceso suspendido). DTO plano. */
export async function obtenerEstadoBloqueo(
  userId: string,
): Promise<EstadoBloqueoDTO | null> {
  const user = await obtenerUserSeguro(userId);
  if (!user) return null;
  return {
    rol: user.rol,
    bloqueado: user.bloqueado,
    bloqueoTipo: user.bloqueoTipo,
    bloqueoMensaje: user.bloqueoMensaje,
  };
}

export interface MiCuentaDTO {
  nombre: string;
  email: string;
  telefono: string | null;
  emailVerificado: boolean;
  /** `false` en una familia que todavía no verificó su correo actual. */
  puedeCambiarEmail: boolean;
  /** Identificación fiscal del acudiente, opcional (ver `prisma/schema.prisma`). */
  tipoDocumento: string | null;
  numeroDocumento: string | null;
  direccion: string | null;
}

/** Datos editables de la propia cuenta ("Mi cuenta"). DTO plano. */
export async function obtenerMiCuenta(ctx: AuthContext): Promise<MiCuentaDTO> {
  const user = await obtenerUserSeguro(ctx.userId);
  if (!user) throw new ValidationError("Sesión inválida.");
  return {
    nombre: user.nombre,
    email: user.email,
    telefono: user.telefono,
    emailVerificado: user.emailVerificado,
    puedeCambiarEmail: puedeCambiarSuEmail(user),
    tipoDocumento: user.tipoDocumento,
    numeroDocumento: user.numeroDocumento,
    direccion: user.direccion,
  };
}

export interface MiJugadorDTO {
  id: string;
  nombre: string;
  apellido: string;
  parentesco: string | null;
  /** null = sin declarar (distinto de "X", que sí es una respuesta). */
  genero: Genero | null;
}

/** Jugadores (hijos/cuenta) vinculados al tutor, para editar su identidad. */
export async function obtenerMisJugadores(
  ctx: AuthContext,
): Promise<MiJugadorDTO[]> {
  requireRole(ctx, ["JUGADOR"]);
  const hijos = await listarHijos(ctx.userId);
  return hijos.map((h) => ({
    id: h.id,
    nombre: h.nombre,
    apellido: h.apellido,
    parentesco: h.parentescoAcudiente,
    genero: aGenero(h.genero),
  }));
}

/**
 * Corrige la identidad (nombre/apellido/parentesco/género) de un jugador propio
 * del tutor. Solo sobre sus jugadores (assertOwnPlayer). Los datos deportivos
 * (posición, categoría, dorsal) NO se tocan acá: los gestiona el DT. El género
 * sí entra: es identidad, y el titular tiene derecho a rectificarla
 * (HABEAS-DATA.md §8). Auditado.
 */
export async function actualizarDatosMiJugador(
  ctx: AuthContext,
  jugadorId: string,
  nombre: string,
  apellido: string,
  parentesco: string | null,
  genero: Genero | null,
): Promise<void> {
  requireRole(ctx, ["JUGADOR"]);
  const hijos = await listarHijos(ctx.userId);
  assertOwnPlayer(ctx, jugadorId, hijos.map((h) => h.id));

  const res = await actualizarIdentidadJugadorPropio(ctx.userId, jugadorId, {
    nombre,
    apellido,
    parentescoAcudiente: parentesco,
    genero,
  });
  if (res.count === 0) throw new NotFoundError("Jugador no encontrado.");
  await registrarAuditoria(ctx, {
    accion: "EDITAR_DATOS_JUGADOR",
    entidad: "Jugador",
    entidadId: jugadorId,
    escuelaId: ctx.escuelaId,
  });
}

/**
 * Cambia el nombre, teléfono e identificación fiscal propios (autoservicio
 * JUGADOR/DT). Los tres campos fiscales son opcionales: quedan `null` si el
 * usuario no los completa (ver comentario en `MiCuentaDTO`). Auditado.
 */
export async function actualizarMisDatos(
  ctx: AuthContext,
  datos: {
    nombre: string;
    telefono: string | null;
    tipoDocumento: string | null;
    numeroDocumento: string | null;
    direccion: string | null;
  },
): Promise<void> {
  await actualizarUserDatos(ctx.userId, {
    nombre: datos.nombre,
    telefono: datos.telefono,
    tipoDocumento: datos.tipoDocumento,
    numeroDocumento: datos.numeroDocumento,
    direccion: datos.direccion,
  });
  await registrarAuditoria(ctx, {
    accion: "EDITAR_MI_CUENTA",
    entidad: "User",
    entidadId: ctx.userId,
    escuelaId: ctx.escuelaId,
  });
}

/**
 * Paso 1 del cambio de email propio: valida el correo nuevo y envía un código de
 * confirmación A ESE correo (prueba de posesión). El email NO cambia todavía: el
 * actual sigue siendo el válido hasta que el usuario confirme con el código.
 */
export async function solicitarCambioEmail(
  ctx: AuthContext,
  nuevoEmail: string,
): Promise<void> {
  const user = await obtenerUserSeguro(ctx.userId);
  if (!user) throw new ValidationError("Sesión inválida.");
  if (!puedeCambiarSuEmail(user)) {
    throw new ValidationError(MENSAJE_CAMBIO_EMAIL_BLOQUEADO);
  }
  if (nuevoEmail === user.email) {
    throw new ValidationError("Ese ya es tu correo actual.");
  }
  if (await emailExisteGlobal(nuevoEmail)) {
    throw new ValidationError("Ese correo ya está en uso.");
  }

  const codigo = generarOtp();
  await invalidarTokensDe(ctx.userId, "CAMBIO_EMAIL");
  await crearTokenAuth({
    userId: ctx.userId,
    tipo: "CAMBIO_EMAIL",
    tokenHash: hashCodigoEmail(ctx.userId, codigo),
    emailNuevo: nuevoEmail,
    expiraEn: new Date(Date.now() + TTL_CAMBIO_EMAIL),
  });
  await enviarCodigoCambioEmail(nuevoEmail, codigo);
  await registrarAuditoria(ctx, {
    accion: "SOLICITAR_CAMBIO_EMAIL",
    entidad: "User",
    entidadId: ctx.userId,
    escuelaId: ctx.escuelaId,
  });
}

/**
 * Paso 2: confirma el código y aplica el email nuevo. Anti-fuerza-bruta con el
 * contador de intentos del token. Devuelve el email ya aplicado. Auditado.
 */
export async function confirmarCambioEmail(
  ctx: AuthContext,
  codigo: string,
): Promise<string> {
  // Se vuelve a mirar al confirmar: la cuenta pudo dejar de estar verificada
  // después de pedir el código.
  const user = await obtenerUserSeguro(ctx.userId);
  if (!user) throw new ValidationError("Sesión inválida.");
  if (!puedeCambiarSuEmail(user)) {
    throw new ValidationError(MENSAJE_CAMBIO_EMAIL_BLOQUEADO);
  }
  const registro = await buscarTokenVigenteDe(ctx.userId, "CAMBIO_EMAIL");
  if (!registro || !registro.emailNuevo) {
    throw new ValidationError(
      "No hay un cambio de correo pendiente o ya venció. Pide uno nuevo.",
    );
  }
  if (registro.intentos >= MAX_INTENTOS_CAMBIO_EMAIL) {
    throw new ValidationError("Demasiados intentos. Pide un código nuevo.");
  }
  if (registro.tokenHash !== hashCodigoEmail(ctx.userId, codigo)) {
    await incrementarIntentos(registro.id);
    throw new ValidationError("Código incorrecto.");
  }

  // El correo pudo ocuparse entre la solicitud y la confirmación: revalidamos.
  if (await emailExisteGlobal(registro.emailNuevo)) {
    await marcarTokenUsado(registro.id);
    throw new ValidationError("Ese correo quedó en uso. Prueba con otro.");
  }

  // Incluye este código y los que hayan salido hacia el buzón anterior: con uno
  // de esos se podría fijar la clave de la cuenta ya con el correo nuevo.
  await invalidarTodosLosTokensDe(ctx.userId);
  await actualizarEmailUser(ctx.userId, registro.emailNuevo);
  await registrarAuditoria(ctx, {
    accion: "CAMBIAR_EMAIL",
    entidad: "User",
    entidadId: ctx.userId,
    escuelaId: ctx.escuelaId,
  });
  return registro.emailNuevo;
}

/**
 * Cambio de contraseña propio ("Mi cuenta", G10). Cualquier rol. Auditado.
 *
 * Cambiar el hash invalida todas las sesiones anteriores (su huella ya no
 * coincide), incluida la del dispositivo desde el que se cambia: la action cierra
 * esa sesión y manda a iniciar sesión de nuevo.
 */
export async function cambiarMiPassword(
  ctx: AuthContext,
  actual: string,
  nueva: string,
): Promise<void> {
  const user = await obtenerPasswordHash(ctx.userId);
  if (!user) throw new ValidationError("Sesión inválida.");

  if (!(await verifyPassword(actual, user.passwordHash))) {
    throw new ValidationError("La contraseña actual no es correcta.");
  }
  if (isCommonPassword(nueva)) {
    throw new ValidationError("Esa contraseña es demasiado común.");
  }
  if (actual === nueva) {
    throw new ValidationError("La nueva contraseña debe ser distinta.");
  }

  await actualizarPasswordUser(ctx.userId, await hashPassword(nueva));
  await registrarAuditoria(ctx, {
    accion: "CAMBIAR_PASSWORD",
    entidad: "User",
    entidadId: ctx.userId,
    escuelaId: ctx.escuelaId,
  });
}
