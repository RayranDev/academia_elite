import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { huellaDePassword } from "@/lib/auth/huella-password";
import { esperaConfirmacion } from "@/lib/vinculo";
import { datosDeAuditoria, type CrearAuditInput } from "@/repositories/audit.repository";
import { gastarCodigo, type CodigoValidado } from "@/repositories/token-auth.repository";

// Repositorio de usuarios (Capa 4). El hash de la contraseña solo sale por las tres
// consultas que lo comparan en el servidor (`obtenerPasswordHash`,
// `buscarCredencialesPorEmail` y `buscarCuentaPorCorreo`); ningún DTO lo lleva.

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

/** Cuenta que edita la plataforma: sin documento ni dirección, que no necesita. */
export function obtenerCuentaAdmin(id: string) {
  // tenant-global: panel del SUPER_ADMIN; la barrera de rol vive en el servicio.
  return db.user.findUnique({ where: { id }, select: SELECT_SEGURO });
}

interface FiltrosCuentasAdmin {
  rol?: string;
  /** "__sin__" = cuentas sin escuela. */
  escuelaId?: string;
  busqueda?: string;
}

/** Un solo armado para el listado y su conteo: si difieren, la paginación miente. */
function filtroCuentasAdmin(filtros: FiltrosCuentasAdmin): Prisma.UserWhereInput {
  const busqueda = filtros.busqueda?.trim();
  const contiene = { contains: busqueda, mode: "insensitive" as const };
  return {
    ...(filtros.rol ? { rol: filtros.rol } : {}),
    ...(filtros.escuelaId
      ? { escuelaId: filtros.escuelaId === "__sin__" ? null : filtros.escuelaId }
      : {}),
    ...(busqueda ? { OR: [{ nombre: contiene }, { email: contiene }] } : {}),
  };
}

/** Usuarios para el panel del Súper Admin, con filtros opcionales. */
export function listarCuentasAdmin(
  filtros: FiltrosCuentasAdmin & { skip?: number; take?: number },
) {
  // tenant-global: panel del SUPER_ADMIN; lista usuarios de TODAS las escuelas a
  // propósito. La barrera de rol vive en el servicio, no acá.
  return db.user.findMany({
    where: filtroCuentasAdmin(filtros),
    select: { ...SELECT_SEGURO, escuela: { select: { nombre: true } } },
    skip: filtros.skip,
    take: filtros.take,
    orderBy: [{ rol: "asc" }, { nombre: "asc" }],
  });
}

export function contarCuentasAdmin(filtros: FiltrosCuentasAdmin) {
  // tenant-global: contraparte de `listarCuentasAdmin` para la paginación del panel
  // del SUPER_ADMIN; mismo alcance cross-tenant deliberado.
  return db.user.count({ where: filtroCuentasAdmin(filtros) });
}

/**
 * Datos de una cuenta. Mandar `email` solo cuando cambia: los códigos enviados al
 * buzón anterior dejan de valer en la misma transacción.
 */
export async function actualizarUserDatos(
  id: string,
  data: {
    nombre?: string;
    email?: string;
    activo?: boolean;
    /** Solo al reactivar una cuenta: un hash que nadie conoce (ver el servicio). */
    passwordHash?: string;
    telefono?: string | null;
    tipoDocumento?: string | null;
    numeroDocumento?: string | null;
    direccion?: string | null;
    // Solo para ANULAR la verificación (el tipo impide marcarla desde acá):
    // marcarla exige el código enviado al buzón.
    emailVerificado?: false;
    emailVerificadoEn?: null;
  },
): Promise<void> {
  const escribir = db.user.update({
    where: { id },
    // Una decisión de la plataforma sobre el acceso (`activo` en la escritura)
    // reemplaza a la del rechazo: la cuenta ya no puede volver sola. Quien llama
    // solo manda `activo` cuando cambia.
    data: data.activo === undefined ? data : { ...data, desactivadaPorRechazoEn: null },
    select: { id: true },
  });
  if (data.email === undefined) {
    await escribir;
    return;
  }
  await db.$transaction([
    db.tokenAuth.updateMany({
      where: { userId: id, usadoEn: null },
      data: { usadoEn: new Date() },
    }),
    escribir,
  ]);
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

/**
 * Aplica (o levanta) el bloqueo de acceso a un conjunto de usuarios.
 */
// tenant-global: los ids no salen del pedido, sino de las cuentas vinculadas a un
// jugador que el servicio ya leyó y comprobó con `assertTenant`.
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

/** Contraseña elegida por el propio usuario (cambio en «Mi cuenta» o recuperación). */
export function actualizarPasswordUser(id: string, passwordHash: string) {
  return db.user.update({
    where: { id },
    data: { passwordHash, debeCambiarClave: false },
    select: { id: true },
  });
}

/** Contraseña temporal puesta por el personal: la ve alguien más, hay que cambiarla. */
export function ponerPasswordTemporal(id: string, passwordHash: string) {
  return db.user.update({
    where: { id },
    data: { passwordHash, debeCambiarClave: true },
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
    data: reinicioDeFamilia(passwordHash),
    select: { id: true },
  });
}

/** Lo que deja en una cuenta de familia una temporal entregada al personal. */
export function reinicioDeFamilia(passwordHash: string) {
  return {
    passwordHash,
    debeCambiarClave: true,
    emailVerificado: false,
    emailVerificadoEn: null,
  };
}

export function obtenerPasswordHash(id: string) {
  return db.user.findUnique({
    where: { id },
    select: { id: true, passwordHash: true },
  });
}

/**
 * Credenciales para el provider de login (`src/auth.ts`); existe para que la capa de
 * auth no arme queries Prisma por su cuenta (regla de capas §4). Devuelve
 * `passwordHash`: no usar fuera del flujo de autenticación, el resto de la app se
 * sirve con `obtenerUserSeguro`.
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
      desactivadaPorRechazoEn: true,
      passwordHash: true,
      escuela: { select: { activa: true } },
    },
  });
}

/** Lo que el registro necesita para saber si un correo se puede reusar. */
// tenant-global: lookup por clave única (email); el registro aún no tiene sesión.
export function buscarCuentaPorCorreo(email: string) {
  return db.user.findUnique({
    where: { email },
    select: {
      id: true,
      rol: true,
      escuelaId: true,
      activo: true,
      desactivadaPorRechazoEn: true,
      passwordHash: true,
    },
  });
}

/**
 * Lo que hace falta para decidir si una sesión (JWT) sigue siendo válida: si el
 * usuario existe y está activo, si su escuela sigue activa (quien no tiene escuela,
 * como el SUPER_ADMIN, cuenta como activa), su bloqueo, su rol, la huella de su
 * contraseña actual y si todo lo que la une a un jugador está por confirmar. Devuelve la HUELLA, nunca el hash: `passwordHash` no sale de acá.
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
      escuelaId: true,
      passwordHash: true,
      debeCambiarClave: true,
      escuela: { select: { activa: true } },
      jugadorCuenta: { select: { id: true } },
      jugadores: {
        where: { estado: { not: "ELIMINADO" } },
        select: { vinculoPorConfirmarDesde: true },
      },
    },
  });
  if (!user) return null;
  const vinculos = user.jugadores ?? [];
  return {
    activo: user.activo,
    escuelaActiva: user.escuela?.activa ?? true,
    bloqueado: user.bloqueado,
    rol: user.rol,
    escuelaId: user.escuelaId,
    huellaPassword: huellaDePassword(user.passwordHash),
    debeCambiarClave: user.debeCambiarClave,
    // Con un hijo ya confirmado (o siendo la cuenta propia de un jugador) la
    // app sigue abierta; el pendiente simplemente no aparece.
    vinculoEnEspera:
      user.rol === "JUGADOR" &&
      !user.jugadorCuenta &&
      vinculos.length > 0 &&
      vinculos.every(esperaConfirmacion),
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
      desactivadaPorRechazoEn: true,
      emailVerificado: true,
    },
  });
}

/**
 * Aplica el correo nuevo gastando su código, todo o nada; `false` si otro pedido ya
 * lo gastó. Queda verificado: el usuario probó que tiene acceso a ese buzón.
 *
 * Invalida además los códigos que hayan salido hacia el buzón anterior: con uno de
 * esos se podría fijar la clave de la cuenta ya con el correo nuevo.
 */
export function cambiarEmailConCodigo(
  codigo: CodigoValidado,
  email: string,
): Promise<boolean> {
  return db.$transaction(async (tx) => {
    if (!(await gastarCodigo(tx, codigo))) return false;
    const ahora = new Date();
    await tx.tokenAuth.updateMany({
      where: { userId: codigo.userId, usadoEn: null },
      data: { usadoEn: ahora },
    });
    await tx.user.update({
      where: { id: codigo.userId },
      data: { email, emailVerificado: true, emailVerificadoEn: ahora },
      select: { id: true },
    });
    return true;
  });
}

/**
 * Fijar la contraseña con el código del correo (recuperación o alta): el gasto del
 * código (de todos, si la cuenta estaba desactivada por un rechazo), la contraseña
 * nueva, la verificación del correo y la auditoría son una sola transacción.
 * `false` si otro pedido ya gastó el código: no se escribe nada.
 */
export function aplicarPasswordConCodigo(input: {
  codigo: CodigoValidado;
  passwordHash: string;
  invalidarTodosLosCodigos: boolean;
  auditoria: CrearAuditInput;
}): Promise<boolean> {
  const { userId } = input.codigo;
  return db.$transaction(async (tx) => {
    if (!(await gastarCodigo(tx, input.codigo))) return false;
    const ahora = new Date();
    await tx.user.update({
      where: { id: userId },
      data: {
        passwordHash: input.passwordHash,
        debeCambiarClave: false,
        emailVerificado: true,
        emailVerificadoEn: ahora,
      },
      select: { id: true },
    });
    if (input.invalidarTodosLosCodigos) {
      await tx.tokenAuth.updateMany({
        where: { userId, usadoEn: null },
        data: { usadoEn: ahora },
      });
    }
    await tx.auditLog.create({ data: datosDeAuditoria(input.auditoria) });
    return true;
  });
}

/**
 * Verifica el correo gastando su código, todo o nada; `false` si otro pedido ya lo
 * gastó. Una cuenta de familia manda además `passwordHash`: cambiarlo cierra todas
 * las sesiones y anula la contraseña anterior (la de quien la haya puesto antes).
 */
export function verificarEmailConCodigo(
  codigo: CodigoValidado,
  passwordHash?: string,
): Promise<boolean> {
  return db.$transaction(async (tx) => {
    if (!(await gastarCodigo(tx, codigo))) return false;
    await tx.user.update({
      where: { id: codigo.userId },
      data: {
        ...(passwordHash ? { passwordHash, debeCambiarClave: false } : {}),
        emailVerificado: true,
        emailVerificadoEn: new Date(),
      },
      select: { id: true },
    });
    return true;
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

/** Nombres de usuarios de UNA escuela por id (para rotular quién hizo algo). */
export function nombresDeUsuariosDeEscuela(escuelaId: string, ids: string[]) {
  if (ids.length === 0) return Promise.resolve([] as { id: string; nombre: string }[]);
  return db.user.findMany({
    where: { escuelaId, id: { in: ids } },
    select: { id: true, nombre: true },
  });
}

/** Dirección de la escuela y entrenadores de la categoría, solo cuentas activas. */
export function listarPersonalDeJugador(escuelaId: string, categoriaId: string) {
  return db.user.findMany({
    where: {
      escuelaId,
      activo: true,
      OR: [
        { rol: "ESCUELA_ADMIN" },
        { rol: "DT", entrenador: { categorias: { some: { categoriaId } } } },
      ],
    },
    select: { id: true, rol: true },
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
    select: { id: true, nombre: true, activo: true },
  });
}
