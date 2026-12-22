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
      padre: { select: { emailVerificado: true } },
    },
  });
}

/** Lo que la propia cuenta pidió y todavía no le confirman: solo lo que ella escribió. */
export function listarEsperasDeCuenta(userId: string) {
  // tenant-global: lookup por propiedad del usuario (su propia solicitud).
  return db.jugador.findMany({
    where: { padreUserId: userId, ...PENDIENTE },
    select: { codigoJugador: true, escuela: { select: { nombre: true } } },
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
      data: { vinculoPorConfirmarDesde: null },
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
      data: { padreUserId: null, vinculoPorConfirmarDesde: null },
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
