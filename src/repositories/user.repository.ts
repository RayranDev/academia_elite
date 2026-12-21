import { db } from "@/lib/db";
import { huellaDePassword } from "@/lib/auth/huella-password";

// Repositorio de usuarios (Capa 4). Nunca expone passwordHash hacia arriba.

const SELECT_SEGURO = {
  id: true,
  email: true,
  nombre: true,
  telefono: true,
  rol: true,
  escuelaId: true,
  activo: true,
  emailVerificado: true,
  bloqueado: true,
  bloqueoTipo: true,
  bloqueoMensaje: true,
  bloqueadoEn: true,
  createdAt: true,
} as const;

/**
 * Un usuario con TODO lo que su propio titular puede ver de sí mismo, incluida
 * su identificación fiscal.
 *
 * Esos tres campos NO viven en `SELECT_SEGURO` a propósito: ese select también
 * alimenta el listado de usuarios del Súper Admin, y ninguna pantalla de ese
 * panel los muestra. Traerlos ahí sería leer documento y dirección de cientos
 * de acudientes para descartarlos en el mapper — minimizar el dato que se lee
 * es parte del habeas data, no una optimización.
 */
export function obtenerUserSeguro(id: string) {
  return db.user.findUnique({
    where: { id },
    select: {
      ...SELECT_SEGURO,
      tipoDocumento: true,
      numeroDocumento: true,
      direccion: true,
    },
  });
}

/** Usuarios para el panel del Súper Admin, con filtros opcionales. */
export function listarUsersAdmin(filtros: {
  rol?: string;
  escuelaId?: string;
  search?: string;
  skip?: number;
  take?: number;
}) {
  const searchFilter = filtros.search?.trim()
    ? {
        OR: [
          { nombre: { contains: filtros.search.trim() } },
          { email: { contains: filtros.search.trim() } },
        ],
      }
    : {};

  // tenant-global: panel del SUPER_ADMIN; lista usuarios de TODAS las escuelas a
  // propósito. El filtro por escuela es opcional ("__sin__" = sin escuela). La
  // barrera de rol vive en el servicio, no acá.
  return db.user.findMany({
    where: {
      ...(filtros.rol ? { rol: filtros.rol } : {}),
      ...(filtros.escuelaId === "__sin__"
        ? { escuelaId: null }
        : filtros.escuelaId
        ? { escuelaId: filtros.escuelaId }
        : {}),
      ...searchFilter,
    },
    select: { ...SELECT_SEGURO, escuela: { select: { nombre: true } } },
    skip: filtros.skip,
    take: filtros.take,
    orderBy: [{ rol: "asc" }, { nombre: "asc" }],
  });
}

export function contarUsersAdmin(filtros: {
  rol?: string;
  escuelaId?: string;
  search?: string;
}) {
  const searchFilter = filtros.search?.trim()
    ? {
        OR: [
          { nombre: { contains: filtros.search.trim() } },
          { email: { contains: filtros.search.trim() } },
        ],
      }
    : {};

  // tenant-global: contraparte de `listarUsersAdmin` para la paginación del panel
  // del SUPER_ADMIN; mismo alcance cross-tenant deliberado.
  return db.user.count({
    where: {
      ...(filtros.rol ? { rol: filtros.rol } : {}),
      ...(filtros.escuelaId === "__sin__"
        ? { escuelaId: null }
        : filtros.escuelaId
        ? { escuelaId: filtros.escuelaId }
        : {}),
      ...searchFilter,
    },
  });
}

export function actualizarUserDatos(
  id: string,
  data: {
    nombre?: string;
    email?: string;
    activo?: boolean;
    telefono?: string | null;
    tipoDocumento?: string | null;
    numeroDocumento?: string | null;
    direccion?: string | null;
    // Solo para ANULAR la verificación (el tipo impide marcarla desde acá):
    // marcarla exige el código enviado al buzón.
    emailVerificado?: false;
    emailVerificadoEn?: null;
  },
) {
  return db.user.update({ where: { id }, data, select: { id: true } });
}

/**
 * Prueba de aceptación de la Política de Tratamiento de Datos de un usuario
 * (fecha y versión). Select mínimo a propósito: el gate del panel lo lee en
 * cada carga del layout de la familia.
 */
export function obtenerAceptacionPolitica(id: string) {
  return db.user.findUnique({
    where: { id },
    select: { terminosAceptadosEn: true, terminosVersion: true },
  });
}

/**
 * Sella la aceptación de la Política SOLO si todavía no existe
 * (`terminosAceptadosEn: null` en el `where`). Es un compare-and-set atómico:
 * dos envíos concurrentes (doble clic, dos pestañas) no pueden sobrescribirse
 * la fecha/versión, y el llamador sabe si él fue quien selló (`count === 1`).
 */
export function sellarAceptacionPolitica(
  id: string,
  data: { terminosAceptadosEn: Date; terminosVersion: string },
) {
  return db.user.updateMany({
    where: { id, terminosAceptadosEn: null },
    data,
  });
}

/** Aplica (o levanta) el bloqueo de acceso a un conjunto de usuarios. */
export function actualizarBloqueoUsers(
  ids: string[],
  data: {
    bloqueado: boolean;
    bloqueoTipo: string | null;
    bloqueoMensaje: string | null;
    bloqueadoEn: Date | null;
  },
) {
  return db.user.updateMany({ where: { id: { in: ids } }, data });
}

export function actualizarPasswordUser(id: string, passwordHash: string) {
  return db.user.update({
    where: { id },
    data: { passwordHash },
    select: { id: true },
  });
}

/**
 * Contraseña de una cuenta de FAMILIA puesta por el personal: quien la
 * restableció ve la temporal y puede entrar como el acudiente, así que la prueba
 * de que el buzón es suyo deja de valer hasta que lo verifique de nuevo.
 */
export function restablecerPasswordDeFamilia(id: string, passwordHash: string) {
  return db.user.update({
    where: { id },
    data: { passwordHash, emailVerificado: false, emailVerificadoEn: null },
    select: { id: true },
  });
}

export function obtenerPasswordHash(id: string) {
  return db.user.findUnique({
    where: { id },
    select: { id: true, passwordHash: true },
  });
}

/**
 * Credenciales para el provider de login (`src/auth.ts`). Es la ÚNICA función del
 * repositorio que devuelve `passwordHash`, y existe para que la capa de auth no
 * arme queries Prisma por su cuenta (regla de capas §4). No usar fuera del flujo
 * de autenticación: el resto de la app se sirve con `obtenerUserSeguro`.
 */
// tenant-global: lookup por clave única (email) durante el login; en ese momento
// todavía no hay sesión ni tenant con el cual acotar.
export function buscarCredencialesPorEmail(email: string) {
  return db.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      nombre: true,
      rol: true,
      escuelaId: true,
      activo: true,
      passwordHash: true,
      escuela: { select: { activa: true } },
    },
  });
}

/**
 * Lo que hace falta para decidir si una sesión (JWT) sigue siendo válida: si el
 * usuario existe y está activo, si su escuela sigue activa (quien no tiene escuela,
 * como el SUPER_ADMIN, cuenta como activa), su bloqueo, su rol y la huella de su
 * contraseña actual. Devuelve la HUELLA, nunca el hash: `passwordHash` no sale de acá.
 * `null` si el usuario ya no existe. Lo usa `getAuthContext` y los guards de
 * página (`src/lib/auth/session.ts`), una vez por request.
 */
export async function obtenerEstadoDeSesion(id: string) {
  const user = await db.user.findUnique({
    where: { id },
    select: {
      activo: true,
      bloqueado: true,
      rol: true,
      passwordHash: true,
      escuela: { select: { activa: true } },
    },
  });
  if (!user) return null;
  return {
    activo: user.activo,
    escuelaActiva: user.escuela?.activa ?? true,
    bloqueado: user.bloqueado,
    rol: user.rol,
    huellaPassword: huellaDePassword(user.passwordHash),
  };
}

// tenant-global: lookup por clave única (email) para flujos de correo
// (recuperación, set-password, OTP). No expone passwordHash.
export function buscarUserPorEmail(email: string) {
  return db.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      nombre: true,
      rol: true,
      escuelaId: true,
      activo: true,
      emailVerificado: true,
    },
  });
}

/**
 * Aplica el nuevo email tras confirmarlo por código. El email queda verificado
 * en el acto: el usuario probó que tiene acceso a ese buzón (recibió el código).
 */
export function actualizarEmailUser(id: string, email: string) {
  return db.user.update({
    where: { id },
    data: { email, emailVerificado: true, emailVerificadoEn: new Date() },
    select: { id: true },
  });
}

export function marcarEmailVerificado(id: string) {
  return db.user.update({
    where: { id },
    data: { emailVerificado: true, emailVerificadoEn: new Date() },
    select: { id: true },
  });
}

// tenant-global: el SUPER_ADMIN es de plataforma, no de una escuela.
/** IDs de todos los SUPER_ADMIN (para avisos internos de plataforma, ej. leads). */
export function listarIdsSuperAdmin() {
  return db.user.findMany({
    where: { rol: "SUPER_ADMIN" },
    select: { id: true },
  });
}

/** Nombres de un conjunto de usuarios por id (para resolver autores/responsables). */
// tenant-global: la usan los leads (plataforma, sin escuela) y los mensajes; los ids
// salen de registros que el servicio ya autorizó y solo devuelve el nombre.
export function nombresDeUsuarios(ids: string[]) {
  if (ids.length === 0) {
    return Promise.resolve([] as { id: string; nombre: string }[]);
  }
  return db.user.findMany({
    where: { id: { in: ids } },
    select: { id: true, nombre: true },
  });
}

/**
 * Cuenta de FAMILIA (rol JUGADOR) de una escuela por su email. Sirve para no
 * duplicar al padre cuando llega otro hijo suyo (hermanos): se vincula en vez
 * de crear una cuenta nueva. Acotado por tenant: un email de OTRA escuela no
 * se encuentra acá (el servicio lo rechaza aparte sin revelar a quién pertenece).
 */
export function buscarFamiliaDeEscuela(escuelaId: string, email: string) {
  return db.user.findFirst({
    where: { escuelaId, email, rol: "JUGADOR" },
    select: { id: true, nombre: true },
  });
}
