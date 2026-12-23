import { db } from "@/lib/db";
import type { MedidasEvaluacion, ResultadoStats } from "@/lib/stats-engine";

// Repositorio de evaluaciones (Capa 4). Las evaluaciones son INMUTABLES.

/** Evaluaciones (no anuladas) de un jugador, con su snapshot de stats. */
export function listarEvaluacionesJugador(escuelaId: string, jugadorId: string) {
  return db.evaluacion.findMany({
    where: { escuelaId, jugadorId, anulada: false },
    include: { statsCalculados: true },
    orderBy: { fecha: "asc" },
  });
}

/** Logros BONUS aún no consumidos de un jugador (para aplicarlos en la próxima eval). */
export function bonusPendientes(escuelaId: string, jugadorId: string) {
  return db.logroJugador.findMany({
    where: { escuelaId, jugadorId, bonusConsumido: false, logro: { tipo: "BONUS" } },
    include: {
      logro: {
        select: {
          statBonus: true,
          valorBonus: true,
          activo: true,
          escuelaId: true,
        },
      },
    },
    orderBy: { otorgadoEn: "asc" },
  });
}

/**
 * Crea la evaluación, su snapshot de stats y marca los logros consumidos: todo o
 * nada. `fecha` fija también el `createdAt` del snapshot, para que una jornada
 * retroactiva quede ordenada donde corresponde.
 */
export function crearEvaluacionConStats(
  escuelaId: string,
  datos: {
    jugadorId: string;
    entrenadorId: string;
    fecha: Date;
    medidas: MedidasEvaluacion;
    observacionesPrivadas: string | null;
    stats: ResultadoStats;
    logrosConsumidos: string[];
  },
): Promise<void> {
  const { jugadorId, entrenadorId, fecha, medidas, stats } = datos;
  return db.$transaction(async (tx) => {
    const evaluacion = await tx.evaluacion.create({
      data: {
        escuelaId,
        jugadorId,
        entrenadorId,
        fecha,
        sprint30mSeg: medidas.sprint30mSeg,
        saltoVerticalCm: medidas.saltoVerticalCm,
        agilidadIllinoisSeg: medidas.agilidadIllinoisSeg,
        resistenciaYoyoNivel: medidas.resistenciaYoyoNivel,
        controlBalon: medidas.controlBalon,
        pase: medidas.pase,
        tiro: medidas.tiro,
        regate: medidas.regate,
        actitud: medidas.actitud,
        concentracion: medidas.concentracion,
        trabajoEquipo: medidas.trabajoEquipo,
        resiliencia: medidas.resiliencia,
        observacionesPrivadas: datos.observacionesPrivadas,
      },
    });
    await tx.statsCalculados.create({
      data: {
        escuelaId,
        jugadorId,
        evaluacionId: evaluacion.id,
        rit: stats.rit,
        tir: stats.tir,
        pas: stats.pas,
        reg: stats.reg,
        def: stats.def,
        fis: stats.fis,
        men: stats.men,
        ovr: stats.ovr,
        nivel: stats.nivel,
        bonusAplicado: stats.bonusAplicado,
        versionFormula: stats.versionFormula,
        createdAt: fecha,
      },
    });
    if (datos.logrosConsumidos.length > 0) {
      await tx.logroJugador.updateMany({
        where: { id: { in: datos.logrosConsumidos }, escuelaId, jugadorId },
        data: { bonusConsumido: true },
      });
    }
  });
}

export function obtenerEvaluacion(escuelaId: string, id: string) {
  return db.evaluacion.findFirst({ where: { id, escuelaId } });
}

export function marcarEvaluacionAnulada(escuelaId: string, id: string) {
  return db.evaluacion.updateMany({
    where: { id, escuelaId },
    data: { anulada: true },
  });
}

/**
 * Últimas evaluaciones (no anuladas) hechas por un entrenador, con jugador y
 * categoría, para el perfil del DT. `desde` acota al período elegido (mes en
 * curso); sin `desde` trae todo el histórico ("toda la temporada").
 */
export function listarEvaluacionesPorEntrenador(
  escuelaId: string,
  entrenadorId: string,
  desde?: Date,
) {
  return db.evaluacion.findMany({
    where: {
      escuelaId,
      entrenadorId,
      anulada: false,
      ...(desde ? { fecha: { gte: desde } } : {}),
    },
    include: {
      jugador: {
        select: {
          nombre: true,
          apellido: true,
          categoria: { select: { nombre: true } },
        },
      },
    },
    orderBy: { fecha: "desc" },
    take: 50,
  });
}
