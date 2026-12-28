import { db } from "@/lib/db";
import { dondeEstaVinculada } from "@/lib/vinculo";
import { datosDeAuditoria, type CrearAuditInput } from "@/repositories/audit.repository";
import type { NotificacionData } from "@/repositories/notificacion.repository";

// Vínculos de familia que esperan la confirmación de la escuela (Capa 4).

const PENDIENTE = {
  vinculoPorConfirmarDesde: { not: null },
  estado: { not: "ELIMINADO" },
} as const;

export function listarVinculosPendientes(escuelaId: string) {
  return db.jugador.findMany({
    where: { escuelaId, ...PENDIENTE },
    select: {
      id: true,
      nombre: true,
      apellido: true,
      vinculoPorConfirmarDesde: true,
      vinculoInscritoPorId: true,
      categoria: { select: { nombre: true } },
      padre: { select: { id: true, nombre: true, email: true, emailVerificado: true } },
    },
    orderBy: { vinculoPorConfirmarDesde: "asc" },
  });
}

export function contarVinculosPendientes(escuelaId: string) {
  return db.jugador.count({ where: { escuelaId, ...PENDIENTE } });
}

export function obtenerVinculoPendiente(
  escuelaId: string,
  jugadorId: string,
  solicitanteId: string,
) {
  return db.jugador.findFirst({
    where: { escuelaId, id: jugadorId, padreUserId: solicitanteId, ...PENDIENTE },
    select: {
      id: true,
      nombre: true,
      apellido: true,
      padre: { select: { nombre: true, email: true, emailVerificado: true } },
    },
  });
}

/**
 * Hijos ya confirmados de las cuentas que piden un vínculo, para que la escuela vea
 * si es una cuenta que ya existía. Acotado a la escuela; solo nombres.
 */
export async function listarHijosConfirmadosDeCuentas(
  escuelaId: string,
  userIds: string[],
): Promise<{ cuentaId: string; nombre: string }[]> {
  if (userIds.length === 0) return [];
  const filas = await db.jugador.findMany({
    where: {
      escuelaId,
      // Solo un hijo aprobado por la escuela y con el vínculo confirmado cuenta como
      // "ya es acudiente": uno recién inscrito (PENDIENTE) todavía no lo es.
      estado: "ACTIVO",
      padreUserId: { in: userIds },
      vinculoPorConfirmarDesde: null,
    },
    select: { padreUserId: true, nombre: true, apellido: true },
    orderBy: { createdAt: "asc" },
  });
  return filas.flatMap((f) =>
    f.padreUserId ? [{ cuentaId: f.padreUserId, nombre: `${f.nombre} ${f.apellido}` }] : [],
  );
}

/** Lo que la propia cuenta pidió y todavía no le confirman: solo lo que ella escribió. */
export function listarEsperasDeCuenta(userId: string) {
  // tenant-global: lookup por propiedad del usuario (su propia solicitud).
  return db.jugador.findMany({
    where: { padreUserId: userId, ...PENDIENTE },
    // `vinculoInscritoPorId` solo distingue lo que la familia pidió de lo que inscribió
    // un entrenador: de lo segundo no se le muestra el código (no lo escribió ella).
    select: {
      codigoJugador: true,
      escuela: { select: { nombre: true } },
      vinculoInscritoPorId: true,
    },
    orderBy: { vinculoPorConfirmarDesde: "asc" },
  });
}

interface Resolucion {
  escuelaId: string;
  jugadorId: string;
  solicitanteId: string;
  auditoria: CrearAuditInput;
  avisos: NotificacionData[];
}

/** Sigue pendiente y es de quien se vio en pantalla (compare-and-set). */
const pendienteDe = ({ escuelaId, jugadorId, solicitanteId }: Resolucion) => ({
  id: jugadorId,
  escuelaId,
  padreUserId: solicitanteId,
  ...PENDIENTE,
});

export function confirmarVinculoPendiente(datos: Resolucion) {
  return db.$transaction(async (tx) => {
    const res = await tx.jugador.updateMany({
      where: {
        ...pendienteDe(datos),
        escuelaId: datos.escuelaId,
        padre: { emailVerificado: true },
      },
      data: { vinculoPorConfirmarDesde: null, vinculoInscritoPorId: null },
    });
    if (res.count === 0) return { ok: false as const };
    await tx.auditLog.create({ data: datosDeAuditoria(datos.auditoria) });
    if (datos.avisos.length > 0) await tx.notificacion.createMany({ data: datos.avisos });
    return { ok: true as const };
  });
}

/**
 * Rechazar quita el vínculo. La cuenta no se borra: si no le queda ningún otro
 * jugador se desactiva, marcada para que pueda volver a intentar desde el
 * registro; si le queda, sigue activa y recibe el aviso.
 */
export function rechazarVinculoPendiente(datos: Resolucion) {
  const { escuelaId, solicitanteId } = datos;
  return db.$transaction(async (tx) => {
    const res = await tx.jugador.updateMany({
      where: { ...pendienteDe(datos), escuelaId },
      // La declaración era de ese acudiente: se va con el vínculo.
      data: {
        padreUserId: null,
        vinculoPorConfirmarDesde: null,
        vinculoInscritoPorId: null,
        declaracionAcudienteEn: null,
        declaracionAcudienteVersion: null,
      },
    });
    if (res.count === 0) return { ok: false as const };

    const otros = await tx.jugador.count({
      where: { escuelaId, estado: { not: "ELIMINADO" }, ...dondeEstaVinculada(solicitanteId) },
    });
    let cuentaDesactivada = false;
    if (otros === 0) {
      // `activo: true`: una cuenta ya desactivada por otro motivo no se marca.
      const desactivada = await tx.user.updateMany({
        where: { id: solicitanteId, escuelaId, rol: "JUGADOR", activo: true },
        data: { activo: false, desactivadaPorRechazoEn: new Date() },
      });
      cuentaDesactivada = desactivada.count > 0;
    } else if (datos.avisos.length > 0) {
      await tx.notificacion.createMany({ data: datos.avisos });
    }
    await tx.auditLog.create({
      data: datosDeAuditoria({
        ...datos.auditoria,
        motivo: cuentaDesactivada
          ? "cuenta desactivada"
          : otros === 0
            ? "cuenta que ya estaba desactivada"
            : "cuenta activa (tiene otro jugador)",
      }),
    });
    return { ok: true as const, cuentaDesactivada };
  });
}

interface SolicitudDeCuentaExistente {
  escuelaId: string;
  jugadorId: string;
  solicitanteId: string;
  declaracionEn: Date;
  declaracionVersion: string;
  /** Solicitudes pendientes simultáneas que admite una cuenta. */
  tope: number;
  auditoria: CrearAuditInput;
  avisos: NotificacionData[];
}

/**
 * Una cuenta de familia ya existente pide vincularse con otro jugador de su escuela:
 * queda por confirmar, igual que quien se vincula al registrarse. Todo en una
 * transacción y con compare-and-set: el jugador debe ser de la escuela, estar vivo y
 * no tener acudiente; la cuenta, seguir activa y con el correo verificado, y no pasar
 * del tope de pendientes. `{ ok: false }` no dice cuál de esas condiciones falló.
 */
export function solicitarVinculoDeCuentaExistente(datos: SolicitudDeCuentaExistente) {
  const { escuelaId, jugadorId, solicitanteId } = datos;
  return db.$transaction(async (tx) => {
    // Revalida la cuenta Y toma el candado de su fila: dos pedidos simultáneos de la
    // misma cuenta se ponen en fila, y el segundo cuenta los pendientes del primero.
    // Tiene que ir ANTES de contar; `data` repite el valor para no cambiar nada.
    const cuenta = await tx.user.updateMany({
      where: { id: solicitanteId, escuelaId, rol: "JUGADOR", activo: true, emailVerificado: true },
      data: { activo: true },
    });
    if (cuenta.count === 0) return { ok: false as const };
    // Debe seguir teniendo un hijo aprobado (ACTIVO) con el vínculo confirmado.
    const confirmados = await tx.jugador.count({
      where: { escuelaId, padreUserId: solicitanteId, vinculoPorConfirmarDesde: null, estado: "ACTIVO" },
    });
    if (confirmados === 0) return { ok: false as const };
    const pendientes = await tx.jugador.count({
      where: { escuelaId, padreUserId: solicitanteId, ...PENDIENTE },
    });
    if (pendientes >= datos.tope) return { ok: false as const };

    const res = await tx.jugador.updateMany({
      where: { id: jugadorId, escuelaId, padreUserId: null, estado: { not: "ELIMINADO" } },
      data: {
        padreUserId: solicitanteId,
        vinculoPorConfirmarDesde: new Date(),
        vinculoInscritoPorId: null,
        declaracionAcudienteEn: datos.declaracionEn,
        declaracionAcudienteVersion: datos.declaracionVersion,
      },
    });
    if (res.count === 0) return { ok: false as const };
    await tx.auditLog.create({ data: datosDeAuditoria(datos.auditoria) });
    if (datos.avisos.length > 0) await tx.notificacion.createMany({ data: datos.avisos });
    return { ok: true as const };
  });
}

interface Cancelacion {
  escuelaId: string;
  codigoJugador: string;
  solicitanteId: string;
  auditoria: CrearAuditInput;
}

/**
 * La propia cuenta retira una solicitud que la escuela todavía no confirmó: libera el
 * cupo y borra la declaración que hizo. Solo toca lo que sigue pendiente y es suyo, y
 * deja rastro en la misma transacción.
 */
export function cancelarSolicitudPropia(datos: Cancelacion) {
  const { escuelaId, codigoJugador, solicitanteId } = datos;
  return db.$transaction(async (tx) => {
    // El rastro lleva el id del jugador, no el código (que es un secreto).
    // Solo lo que la propia familia pidió: un vínculo que inscribió un entrenador lo
    // decide la escuela.
    const jugador = await tx.jugador.findFirst({
      where: {
        escuelaId,
        codigoJugador,
        padreUserId: solicitanteId,
        vinculoInscritoPorId: null,
        ...PENDIENTE,
      },
      select: { id: true },
    });
    if (!jugador) return { ok: false as const };
    const res = await tx.jugador.updateMany({
      where: {
        id: jugador.id,
        escuelaId,
        codigoJugador,
        padreUserId: solicitanteId,
        vinculoInscritoPorId: null,
        ...PENDIENTE,
      },
      data: {
        padreUserId: null,
        vinculoPorConfirmarDesde: null,
        vinculoInscritoPorId: null,
        declaracionAcudienteEn: null,
        declaracionAcudienteVersion: null,
      },
    });
    if (res.count === 0) return { ok: false as const };
    await tx.auditLog.create({
      data: datosDeAuditoria({ ...datos.auditoria, entidadId: jugador.id }),
    });
    return { ok: true as const };
  });
}

/**
 * Categorías de todos los jugadores de una cuenta, confirmados o no. Decide si un
 * entrenador puede reiniciarle la contraseña.
 */
export function listarCategoriasDeLaCuenta(userId: string) {
  // tenant-global: lookup por propiedad de la cuenta; cualquier jugador fuera del
  // alcance del entrenador, esté donde esté, le impide reiniciarla.
  return db.jugador.findMany({
    where: { estado: { not: "ELIMINADO" }, ...dondeEstaVinculada(userId) },
    select: { categoriaId: true },
  });
}
