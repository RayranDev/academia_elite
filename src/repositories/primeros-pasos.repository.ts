import { db } from "@/lib/db";

// Lecturas de los primeros pasos de una escuela (Capa 4, solo lectura).

/** Un jugador que llegó a jugar en la escuela; una solicitud sin aprobar no cuenta. */
const JUGADOR_CARGADO = { in: ["ACTIVO", "INACTIVO"] };

export async function hayListaPasada(escuelaId: string): Promise<boolean> {
  return !!(await db.asistencia.findFirst({ where: { escuelaId }, select: { id: true } }));
}

/** Qué hay cargado en la escuela, sin contar: alcanza con saber si hay al menos uno. */
export async function hayDatosBasicos(escuelaId: string) {
  const [categoria, entrenador, jugador, evaluacion] = await Promise.all([
    db.categoria.findFirst({ where: { escuelaId }, select: { id: true } }),
    db.entrenador.findFirst({ where: { escuelaId }, select: { id: true } }),
    db.jugador.findFirst({
      where: { escuelaId, estado: JUGADOR_CARGADO },
      select: { id: true },
    }),
    db.evaluacion.findFirst({ where: { escuelaId, anulada: false }, select: { id: true } }),
  ]);
  return {
    categoria: !!categoria,
    entrenador: !!entrenador,
    jugador: !!jugador,
    evaluacion: !!evaluacion,
  };
}

/** Escuelas activas creadas desde esa fecha. */
// tenant-global: medición de plataforma del SUPER_ADMIN (VER_AUDITORIA), sin datos de jugadores.
export function escuelasCreadasDesde(desde: Date) {
  return db.escuela.findMany({
    where: { activa: true, createdAt: { gte: desde } },
    select: { id: true, createdAt: true, primeraCartaVistaEn: true },
  });
}

/** Primera fecha de cada paso, por escuela: solo fechas, ningún dato de personas. */
export async function primerasFechasPorEscuela(escuelaIds: string[]) {
  const escuelaId = { in: escuelaIds };
  const [categorias, entrenadores, jugadores, listas, evaluaciones] = await Promise.all([
    db.categoria.groupBy({ by: ["escuelaId"], where: { escuelaId } }),
    db.user.groupBy({
      by: ["escuelaId"],
      where: { escuelaId, rol: "DT" },
      _min: { createdAt: true },
    }),
    db.jugador.groupBy({
      by: ["escuelaId"],
      where: { escuelaId, estado: JUGADOR_CARGADO },
      _min: { createdAt: true },
    }),
    db.asistencia.groupBy({ by: ["escuelaId"], where: { escuelaId }, _min: { marcadoAt: true } }),
    db.evaluacion.groupBy({
      by: ["escuelaId"],
      where: { escuelaId, anulada: false },
      _min: { fecha: true },
    }),
  ]);
  return {
    categorias: new Set(categorias.map((f) => f.escuelaId)),
    entrenadores: new Map(entrenadores.map((f) => [f.escuelaId, f._min.createdAt])),
    jugadores: new Map(jugadores.map((f) => [f.escuelaId, f._min.createdAt])),
    listas: new Map(listas.map((f) => [f.escuelaId, f._min.marcadoAt])),
    evaluaciones: new Map(evaluaciones.map((f) => [f.escuelaId, f._min.fecha])),
  };
}
