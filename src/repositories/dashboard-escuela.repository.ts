import { db } from "@/lib/db";
import { statsVigentes } from "@/repositories/jugador.repository";

// Repositorio de lectura para el dashboard del ESCUELA_ADMIN (Capa 4).
// Solo operaciones de lectura; sin lógica de negocio.

/** Conteo de jugadores por estado en la escuela. */
export async function contarJugadoresPorEstado(
  escuelaId: string,
): Promise<{ activos: number; pendientes: number; inactivos: number }> {
  const [activos, pendientes, inactivos] = await Promise.all([
    db.jugador.count({ where: { escuelaId, estado: "ACTIVO" } }),
    db.jugador.count({ where: { escuelaId, estado: "PENDIENTE" } }),
    db.jugador.count({ where: { escuelaId, estado: "INACTIVO" } }),
  ]);
  return { activos, pendientes, inactivos };
}

/**
 * Jugadores activos de la escuela con su última evaluación (stats).
 * Equivalente a listarPlantilla pero sin filtro de categorías del DT:
 * el ESCUELA_ADMIN ve toda la escuela.
 */
export function listarPlantillaEscuela(escuelaId: string) {
  return db.jugador.findMany({
    where: { escuelaId, estado: "ACTIVO" },
    include: {
      categoria: { select: { id: true, nombre: true } },
      // Misma definición de "carta vigente" que usa la plantilla del DT: por
      // fecha de evaluación y sin anuladas. Antes tenía su propia copia con el
      // criterio viejo, así que el promedio de OVR, la distribución de niveles
      // y el conteo de vencidas del dashboard incluían evaluaciones anuladas.
      stats: statsVigentes,
    },
    orderBy: [{ apellido: "asc" }, { nombre: "asc" }],
  });
}

/**
 * Marcas de asistencia desde una fecha, sumadas por evento: cuándo fue y cuántos
 * vinieron. El porcentaje lo calcula el servicio.
 */
export async function asistenciaPorEvento(
  escuelaId: string,
  desde: Date,
): Promise<{ inicio: Date; presentes: number; total: number }[]> {
  const [marcas, eventos] = await Promise.all([
    db.asistencia.groupBy({
      by: ["eventoId", "presente"],
      where: { escuelaId, evento: { inicio: { gte: desde } } },
      _count: { _all: true },
    }),
    db.evento.findMany({
      where: { escuelaId, inicio: { gte: desde }, asistencias: { some: {} } },
      select: { id: true, inicio: true },
    }),
  ]);
  return eventos.map((e) => {
    const suyas = marcas.filter((m) => m.eventoId === e.id);
    const sumar = (filas: typeof marcas) => filas.reduce((n, m) => n + m._count._all, 0);
    return {
      inicio: e.inicio,
      presentes: sumar(suyas.filter((m) => m.presente)),
      total: sumar(suyas),
    };
  });
}
