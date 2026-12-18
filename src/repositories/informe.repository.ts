import { db } from "@/lib/db";

// Lecturas del informe de progreso (Capa 4). Firma con escuelaId (multi-tenant).
// Los rangos son de instantes: [desde, hasta).

export function asistenciasEnRango(
  escuelaId: string,
  jugadorId: string,
  desde: Date,
  hasta: Date,
) {
  return db.asistencia.findMany({
    where: {
      escuelaId,
      jugadorId,
      evento: { cancelado: false, inicio: { gte: desde, lt: hasta } },
    },
    select: {
      eventoId: true,
      presente: true,
      justificado: true,
      evento: { select: { tipo: true } },
    },
  });
}

export function estadisticasEnRango(
  escuelaId: string,
  jugadorId: string,
  desde: Date,
  hasta: Date,
) {
  return db.estadisticaPartido.findMany({
    where: {
      escuelaId,
      jugadorId,
      evento: { cancelado: false, inicio: { gte: desde, lt: hasta } },
    },
    select: { eventoId: true, goles: true, asistencias: true },
  });
}

export function logrosEnRango(
  escuelaId: string,
  jugadorId: string,
  desde: Date,
  hasta: Date,
) {
  return db.logroJugador.findMany({
    where: { escuelaId, jugadorId, otorgadoEn: { gte: desde, lt: hasta } },
    select: { otorgadoEn: true, logro: { select: { nombre: true } } },
    orderBy: { otorgadoEn: "asc" },
  });
}

export function objetivosDelJugador(escuelaId: string, jugadorId: string) {
  return db.objetivoJugador.findMany({
    where: { escuelaId, jugadorId },
    orderBy: { fechaLimite: "asc" },
  });
}

/** Solo lo que el DT marcó visible para la familia. */
export function comentariosVisiblesEnRango(
  escuelaId: string,
  jugadorId: string,
  desde: Date,
  hasta: Date,
) {
  return db.observacionJugador.findMany({
    where: { escuelaId, jugadorId, visiblePadre: true, createdAt: { gte: desde, lt: hasta } },
    select: { texto: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });
}
