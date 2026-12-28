import type { AuthContext } from "@/lib/auth/context";
import { EventoCanceladoError, NotFoundError, ValidationError } from "@/lib/errors";
import { esJugadorDelDt } from "@/lib/auth/guards";
import { categoriasDelDt } from "@/services/dt-scope";
import {
  obtenerEvento,
  upsertAsistencia,
  obtenerAsistencia,
  marcarSesionIniciada,
  reprogramarEventoAAhora,
  cerrarSesionEvento,
  crearConvocadoSiFalta,
  ajustarGolVivo,
  fijarTarjetas,
  avanzarPeriodoEvento,
  ajustarPenal,
  eventosPorIds,
} from "@/repositories/evento.repository";
import {
  esPeriodo,
  periodoDe,
  puedeAvanzar,
  enJuego,
  aceptaGoles,
  type Periodo,
} from "@/lib/partido/periodos";
import {
  obtenerJugador,
  listarPlantilla,
} from "@/repositories/jugador.repository";
import {
  crearObservacion as crearObservacionRepo,
  listarObservacionesDeJugador,
} from "@/repositories/observacion.repository";
import { publicarResultadoYNotificar } from "@/services/evento-resultados.service";
import { exigirParticipantesDelEvento } from "@/services/participantes-evento";
import { juegaDeLocal } from "@/lib/eventos/localia";
import type { Confirmacion, TipoEvento } from "@/types";

/**
 * Modo Sesión (PLAN-UX-DT PR-1): el DT corre el evento como flujo guiado
 * (lista → vivo → cierre). Todo se guarda por toque, así que salir del modo
 * nunca pierde datos. Capa 3: autoriza y decide; el acceso a datos es del repo.
 */

export type EstadoAsistencia = "PRESENTE" | "AUSENTE" | "JUSTIFICADO";

/** Estado de 3 posiciones de la UI → columnas de Asistencia (ver schema). */
function mapearEstado(estado: EstadoAsistencia): {
  presente: boolean;
  justificado: boolean;
} {
  switch (estado) {
    case "PRESENTE":
      return { presente: true, justificado: false };
    case "AUSENTE":
      return { presente: false, justificado: false };
    case "JUSTIFICADO":
      return { presente: false, justificado: true };
  }
}

/**
 * Verifica que el evento exista y pertenezca a una categoría del DT. Se reusa en
 * TODAS las funciones: es la barrera de autorización del modo.
 */
async function eventoDelDt(ctx: AuthContext, eventoId: string) {
  const { escuelaId, categoriaIds, entrenadorId } = await categoriasDelDt(ctx);
  const evento = await obtenerEvento(escuelaId, eventoId);
  if (!evento || !categoriaIds.includes(evento.categoriaId)) {
    throw new NotFoundError("Evento no encontrado.");
  }
  // Un evento cancelado no se corre: ni se abre el modo ni se guarda nada en él.
  if (evento.cancelado) throw new EventoCanceladoError();
  return {
    evento: { ...evento, tipo: evento.tipo as TipoEvento },
    escuelaId,
    entrenadorId,
    categoriaIds,
  };
}

function exigirPartido(tipo: TipoEvento): void {
  if (tipo !== "PARTIDO") {
    throw new ValidationError("Esta acción solo aplica a partidos.");
  }
}

/** Estadística individual del partido (la que alimenta el gol en vivo). */
export interface EstadisticaSesionDTO {
  goles: number;
  asistencias: number;
  amarillas: number;
  roja: boolean;
  azul: boolean;
}

export interface ConvocadoSesionDTO {
  jugadorId: string;
  nombre: string;
  apellido: string;
  confirmacion: Confirmacion;
  /** null = todavía sin marcar por el DT. */
  estado: EstadoAsistencia | null;
  llegoTarde: boolean;
  salioAntes: boolean;
  agregadoEnCancha: boolean;
  estadistica: EstadisticaSesionDTO;
}

export interface SesionDTO {
  eventoId: string;
  tipo: TipoEvento;
  titulo: string;
  categoriaNombre: string;
  /** Fecha/hora programada del evento (ISO): el cliente la compara con "hoy"
   *  en su zona local para ofrecer reprogramar si arranca otro día. */
  inicio: string;
  sesionIniciadaAt: string | null;
  sesionCerradaAt: string | null;
  notaSesion: string | null;
  // Solo PARTIDO: el marcador en vivo y de qué lado juega el equipo propio.
  rival: string | null;
  esLocal: boolean | null;
  resultadoLocal: number | null;
  resultadoVisitante: number | null;
  /** Partido v2: momento del partido y reloj del período en curso. */
  periodo: Periodo;
  periodoIniciadoAt: string | null;
  penalesLocal: number | null;
  penalesVisitante: number | null;
  convocados: ConvocadoSesionDTO[];
  /** Jugadores de la categoría sin convocar, para sumarlos en cancha. */
  disponibles: { id: string; nombre: string; apellido: string }[];
}

const SIN_ESTADISTICA: EstadisticaSesionDTO = {
  goles: 0,
  asistencias: 0,
  amarillas: 0,
  roja: false,
  azul: false,
};

/** Estado de la asistencia guardada → estado de 3 posiciones de la UI. */
function estadoDe(a: {
  presente: boolean;
  justificado: boolean;
}): EstadoAsistencia {
  if (a.presente) return "PRESENTE";
  return a.justificado ? "JUSTIFICADO" : "AUSENTE";
}

/** Todo lo que el Modo Sesión necesita para arrancar (PLAN-UX-DT PR-3 §3.2). */
export async function obtenerSesionDt(
  ctx: AuthContext,
  eventoId: string,
): Promise<SesionDTO> {
  const { evento, escuelaId } = await eventoDelDt(ctx, eventoId);
  const plantilla = await listarPlantilla(escuelaId, [evento.categoriaId]);

  const asistencias = new Map(evento.asistencias.map((a) => [a.jugadorId, a]));
  const estadisticas = new Map(evento.estadisticas.map((s) => [s.jugadorId, s]));
  const convocadosIds = new Set(evento.convocados.map((c) => c.jugadorId));

  /**
   * A quién se le pasa lista:
   *  - Con convocatoria (PARTIDO manual o ENTRENAMIENTO automática): a los
   *    convocados. Ambos alta la crean hoy (ver crearEventoDt).
   *  - Sin convocados: a TODA la categoría. Cubre eventos creados antes de
   *    que ENTRENAMIENTO convocara automático, y el caso borde de un PARTIDO
   *    dado de alta sin convocar a nadie (si no, la lista saldría VACÍA y el
   *    DT no podría trabajar).
   */
  const usarConvocatoria = evento.convocados.length > 0;
  const base = usarConvocatoria
    ? evento.convocados.map((c) => ({
        jugadorId: c.jugadorId,
        nombre: c.jugador.nombre,
        apellido: c.jugador.apellido,
        confirmacion: c.confirmacion as Confirmacion,
      }))
    : plantilla.map((j) => ({
        jugadorId: j.id,
        nombre: j.nombre,
        apellido: j.apellido,
        // Sin convocatoria no hay confirmación de la familia que pre-llenar.
        confirmacion: "PENDIENTE" as const,
      }));

  return {
    eventoId: evento.id,
    tipo: evento.tipo,
    titulo: evento.titulo,
    categoriaNombre: evento.categoria.nombre,
    inicio: evento.inicio.toISOString(),
    sesionIniciadaAt: evento.sesionIniciadaAt?.toISOString() ?? null,
    sesionCerradaAt: evento.sesionCerradaAt?.toISOString() ?? null,
    notaSesion: evento.notaSesion,
    rival: evento.rival,
    esLocal: evento.esLocal,
    resultadoLocal: evento.resultadoLocal,
    resultadoVisitante: evento.resultadoVisitante,
    periodo: periodoDe(evento.periodo),
    periodoIniciadoAt: evento.periodoIniciadoAt?.toISOString() ?? null,
    penalesLocal: evento.penalesLocal,
    penalesVisitante: evento.penalesVisitante,
    convocados: base.map((c) => {
      const a = asistencias.get(c.jugadorId);
      const s = estadisticas.get(c.jugadorId);
      return {
        ...c,
        estado: a ? estadoDe(a) : null,
        llegoTarde: a?.llegoTarde ?? false,
        salioAntes: a?.salioAntes ?? false,
        agregadoEnCancha: a?.agregadoEnCancha ?? false,
        estadistica: s
          ? {
              goles: s.goles,
              asistencias: s.asistencias,
              amarillas: s.amarillas,
              roja: s.roja,
              azul: s.azul,
            }
          : SIN_ESTADISTICA,
      };
    }),
    // Solo tiene sentido sumar en cancha cuando hubo convocatoria previa. Si el
    // partido cayó al plantel completo, ya están todos en la lista.
    disponibles: usarConvocatoria
      ? plantilla
          .filter((j) => !convocadosIds.has(j.id))
          .map((j) => ({ id: j.id, nombre: j.nombre, apellido: j.apellido }))
      : [],
  };
}

/** Desde esta antigüedad, una marca se considera demorada (venía sin señal). */
const MARCA_DEMORADA_MS = 60_000;

export interface MarcaVigente {
  estado: EstadoAsistencia;
  llegoTarde: boolean;
  salioAntes: boolean;
}

/**
 * Marca la asistencia de UN jugador (un toque = una escritura). Si el evento ya
 * estaba cerrado, la marca se registra como CORRECCIÓN (queda quién y cuándo).
 *
 * Una marca demorada no pisa lo que se haya registrado después de tocarla: en
 * ese caso no se escribe y se devuelve lo vigente. La demora viaja como
 * antigüedad, no como hora, para no depender del reloj del teléfono.
 */
export async function marcarAsistenciaUnitaria(
  ctx: AuthContext,
  input: {
    eventoId: string;
    jugadorId: string;
    estado: EstadoAsistencia;
    llegoTarde?: boolean;
    salioAntes?: boolean;
    antiguedadMs?: number;
  },
): Promise<MarcaVigente | null> {
  const { evento, escuelaId } = await eventoDelDt(ctx, input.eventoId);
  await exigirParticipantesDelEvento(escuelaId, evento, [input.jugadorId]);

  const antiguedad = input.antiguedadMs ?? 0;
  const marcadaEn = new Date(Date.now() - antiguedad);
  if (antiguedad >= MARCA_DEMORADA_MS) {
    const actual = await obtenerAsistencia(escuelaId, evento.id, input.jugadorId);
    const ultima = Math.max(
      actual?.marcadoAt?.getTime() ?? 0,
      actual?.corregidoAt?.getTime() ?? 0,
    );
    if (actual && ultima > marcadaEn.getTime()) {
      return {
        estado: actual.presente
          ? "PRESENTE"
          : actual.justificado
            ? "JUSTIFICADO"
            : "AUSENTE",
        llegoTarde: actual.llegoTarde,
        salioAntes: actual.salioAntes,
      };
    }
  }

  await upsertAsistencia(escuelaId, evento.id, input.jugadorId, {
    ...mapearEstado(input.estado),
    llegoTarde: input.llegoTarde ?? false,
    salioAntes: input.salioAntes ?? false,
    esCorreccion: !!evento.sesionCerradaAt,
    corregidoPorId: ctx.userId,
    marcadaEn,
  });
  return null;
}

/** Arranca el cronómetro. Re-entrar al modo NO lo resetea. */
export async function iniciarSesion(
  ctx: AuthContext,
  eventoId: string,
): Promise<void> {
  const { evento, escuelaId } = await eventoDelDt(ctx, eventoId);
  await marcarSesionIniciada(escuelaId, evento.id);
}

/**
 * Reprograma el evento al momento actual (preservando su duración original) y
 * arranca el cronómetro. Usado cuando el DT confirma, ante el aviso de fecha
 * distinta a la programada, que quiere ajustar el evento al momento real de
 * ejecución en vez de dejarlo con la fecha vieja.
 */
export async function reprogramarEIniciarSesion(
  ctx: AuthContext,
  eventoId: string,
): Promise<void> {
  const { evento, escuelaId } = await eventoDelDt(ctx, eventoId);
  const duracionMs = evento.fin.getTime() - evento.inicio.getTime();
  await reprogramarEventoAAhora(escuelaId, evento.id, duracionMs);
  await marcarSesionIniciada(escuelaId, evento.id);
}

/**
 * Cierra la sesión. Si es PARTIDO y hay resultado cargado en vivo, ACÁ (y solo
 * acá) sale la noticia del club y la notificación a las familias: una sola vez,
 * por más goles que se hayan registrado en caliente.
 */
export async function cerrarSesion(
  ctx: AuthContext,
  input: { eventoId: string; notaSesion?: string },
): Promise<void> {
  const { evento, escuelaId } = await eventoDelDt(ctx, input.eventoId);
  // Un doble toque o un reintento con mala señal no vuelve a avisar: solo
  // difunde la llamada que de verdad cerró. Las demás responden igual con éxito.
  const { count } = await cerrarSesionEvento(escuelaId, evento.id, input.notaSesion ?? null);

  // Cerrar la sesión de un partido lo da por terminado también en la línea de
  // períodos, aunque el DT no haya tocado "Finalizar" (el cierre manda).
  if (evento.tipo === "PARTIDO" && periodoDe(evento.periodo) !== "FINALIZADO") {
    await avanzarPeriodoEvento(escuelaId, evento.id, {
      periodo: "FINALIZADO",
      periodoIniciadoAt: null,
    });
  }

  const hayResultado =
    evento.resultadoLocal !== null || evento.resultadoVisitante !== null;
  if (count > 0 && evento.tipo === "PARTIDO" && hayResultado) {
    await publicarResultadoYNotificar(
      escuelaId,
      evento,
      evento.resultadoLocal ?? 0,
      evento.resultadoVisitante ?? 0,
    );
  }
}

/**
 * Suma un jugador a la convocatoria durante la sesión (llegó sin estar citado) y
 * lo deja presente. Solo jugadores de la MISMA categoría del evento.
 */
export async function agregarConvocadoEnCancha(
  ctx: AuthContext,
  input: { eventoId: string; jugadorId: string },
): Promise<void> {
  const { evento, escuelaId } = await eventoDelDt(ctx, input.eventoId);
  const jugador = await obtenerJugador(escuelaId, input.jugadorId);
  if (!jugador || jugador.categoriaId !== evento.categoriaId) {
    throw new ValidationError("El jugador no pertenece a la categoría del evento.");
  }
  // Mismo criterio de plantel que el resto del modo: solo jugadores ACTIVOS (un
  // pendiente o inactivo no se suma a la convocatoria aunque sea de la categoría).
  if (jugador.estado !== "ACTIVO") {
    throw new ValidationError("El jugador no está activo.");
  }

  await crearConvocadoSiFalta(evento.id, jugador.id);
  await upsertAsistencia(escuelaId, evento.id, jugador.id, {
    presente: true,
    justificado: false,
    agregadoEnCancha: true,
    esCorreccion: !!evento.sesionCerradaAt,
    corregidoPorId: ctx.userId,
  });
}

/** Observación del DT sobre un jugador de sus categorías. */
export async function crearObservacion(
  ctx: AuthContext,
  input: {
    jugadorId: string;
    eventoId?: string;
    texto: string;
    visiblePadre: boolean;
  },
): Promise<void> {
  const { escuelaId, categoriaIds, entrenadorId } = await categoriasDelDt(ctx);
  const jugador = await obtenerJugador(escuelaId, input.jugadorId);
  if (!esJugadorDelDt(jugador, categoriaIds)) {
    throw new NotFoundError("Jugador no encontrado.");
  }
  // El `eventoId` viene del cliente y se guarda tal cual: debe ser un evento de la
  // escuela y de una categoría del DT, igual que en el resto del modo.
  if (input.eventoId) {
    const evento = await obtenerEvento(escuelaId, input.eventoId);
    if (!evento || !categoriaIds.includes(evento.categoriaId)) {
      throw new NotFoundError("Evento no encontrado.");
    }
  }
  await crearObservacionRepo(escuelaId, {
    jugadorId: jugador.id,
    entrenadorId,
    eventoId: input.eventoId ?? null,
    texto: input.texto,
    visiblePadre: input.visiblePadre,
  });
}

/** Una observación del DT sobre un jugador, para releer su historial. */
export interface ObservacionDtDTO {
  texto: string;
  /** Si el DT la marcó visible para la familia (la ven en el detalle del evento). */
  visiblePadre: boolean;
  fecha: string;
  /** Evento del que salió (null si fue una observación suelta, sin evento). */
  eventoTitulo: string | null;
  eventoTipo: TipoEvento | null;
}

/**
 * Historial de observaciones que el DT escribió sobre un jugador (visibles o no
 * para la familia), de más nueva a más vieja. El título del evento se resuelve
 * en un lookup batcheado: `ObservacionJugador.eventoId` no tiene relación Prisma.
 */
export async function listarObservacionesJugadorDt(
  ctx: AuthContext,
  jugadorId: string,
): Promise<ObservacionDtDTO[]> {
  const { escuelaId, categoriaIds } = await categoriasDelDt(ctx);
  const jugador = await obtenerJugador(escuelaId, jugadorId);
  if (!esJugadorDelDt(jugador, categoriaIds)) {
    throw new NotFoundError("Jugador no encontrado.");
  }
  const observaciones = await listarObservacionesDeJugador(escuelaId, jugadorId);
  const ids = [
    ...new Set(observaciones.map((o) => o.eventoId).filter((v): v is string => !!v)),
  ];
  const eventos = await eventosPorIds(escuelaId, ids);
  const porId = new Map(eventos.map((e) => [e.id, e]));
  return observaciones.map((o) => {
    const ev = o.eventoId ? porId.get(o.eventoId) : undefined;
    return {
      texto: o.texto,
      visiblePadre: o.visiblePadre,
      fecha: o.createdAt.toISOString(),
      eventoTitulo: ev?.titulo ?? null,
      eventoTipo: (ev?.tipo as TipoEvento) ?? null,
    };
  });
}

/**
 * Registra (delta 1) o deshace (delta -1) un gol en vivo. Mueve el marcador y,
 * si es gol propio con anotador, su estadística individual. NO notifica: la
 * difusión a familias ocurre solo en `cerrarSesion`.
 */
export async function registrarGolVivo(
  ctx: AuthContext,
  input: {
    eventoId: string;
    anotadorId?: string;
    asistenteId?: string;
    esRival: boolean;
    delta: 1 | -1;
  },
): Promise<{ local: number; visitante: number }> {
  const { evento, escuelaId } = await eventoDelDt(ctx, input.eventoId);
  exigirPartido(evento.tipo);
  // Si el DT está usando los períodos, no se cargan goles en un descanso, en
  // penales ni con el partido terminado. Si NUNCA los usó (NO_INICIADO), se deja
  // pasar: el flujo simple de siempre tiene que seguir funcionando igual.
  const periodo = periodoDe(evento.periodo);
  if (periodo !== "NO_INICIADO" && !aceptaGoles(periodo)) {
    throw new ValidationError(
      "El partido no está en juego: no se pueden cargar goles ahora.",
    );
  }
  await exigirParticipantesDelEvento(escuelaId, evento, [
    input.anotadorId,
    input.asistenteId,
  ]);
  const marcador = await ajustarGolVivo({
    escuelaId,
    eventoId: evento.id,
    esLocal: juegaDeLocal(evento.esLocal),
    esRival: input.esRival,
    delta: input.delta,
    anotadorId: input.anotadorId,
    asistenteId: input.asistenteId,
  });
  if (!marcador) throw new NotFoundError("Evento no encontrado.");
  return marcador;
}

/**
 * Avanza el partido al siguiente período. El destino se valida contra la máquina
 * pura: desde el 2do tiempo se puede finalizar, ir a alargue o ir a penales, pero
 * NO saltar de cualquier lado a cualquier lado — un toque errado en cancha no
 * puede mandar el partido a penales.
 *
 * El cronómetro se reinicia por período: arranca al entrar a un tiempo jugado y
 * se apaga en descansos y penales, donde el reloj no corre.
 */
export async function avanzarPeriodoPartido(
  ctx: AuthContext,
  input: { eventoId: string; destino: string },
): Promise<{ periodo: Periodo; periodoIniciadoAt: string | null }> {
  const { evento, escuelaId } = await eventoDelDt(ctx, input.eventoId);
  exigirPartido(evento.tipo);

  const actual = periodoDe(evento.periodo);
  if (!esPeriodo(input.destino)) {
    throw new ValidationError("Período inválido.");
  }
  const destino: Periodo = input.destino;
  if (!puedeAvanzar(actual, destino)) {
    throw new ValidationError(
      "Ese no es un paso válido desde el momento actual del partido.",
    );
  }

  const iniciadoAt = enJuego(destino) ? new Date() : null;
  await avanzarPeriodoEvento(escuelaId, evento.id, {
    periodo: destino,
    periodoIniciadoAt: iniciadoAt,
  });
  return { periodo: destino, periodoIniciadoAt: iniciadoAt?.toISOString() ?? null };
}

/**
 * Registra (delta 1) o deshace (delta -1) un penal de la definición. Marcador
 * aparte del de juego: los penales definen quién pasa, pero el resultado del
 * partido sigue siendo el del tiempo jugado.
 */
export async function registrarPenalVivo(
  ctx: AuthContext,
  input: { eventoId: string; esRival: boolean; delta: 1 | -1 },
): Promise<{ local: number; visitante: number }> {
  const { evento, escuelaId } = await eventoDelDt(ctx, input.eventoId);
  exigirPartido(evento.tipo);
  if (periodoDe(evento.periodo) !== "PENALES") {
    throw new ValidationError("El partido no está en definición por penales.");
  }
  const marcador = await ajustarPenal({
    escuelaId,
    eventoId: evento.id,
    esLocal: juegaDeLocal(evento.esLocal),
    esRival: input.esRival,
    delta: input.delta,
  });
  if (!marcador) throw new NotFoundError("Evento no encontrado.");
  return marcador;
}

/**
 * Fija las tarjetas de un jugador en el partido. El estado es absoluto (cuántas
 * amarillas, si hay roja) para que el DT pueda AGREGAR o QUITAR en vivo. Regla
 * de fútbol: dos amarillas equivalen a una roja, así que a partir de 2 amarillas
 * la roja queda implícita.
 */
export async function fijarTarjetasJugador(
  ctx: AuthContext,
  input: {
    eventoId: string;
    jugadorId: string;
    amarillas: number;
    roja: boolean;
  },
): Promise<void> {
  const { evento, escuelaId } = await eventoDelDt(ctx, input.eventoId);
  exigirPartido(evento.tipo);
  await exigirParticipantesDelEvento(escuelaId, evento, [input.jugadorId]);
  const amarillas = Math.min(Math.max(0, Math.trunc(input.amarillas)), 2);
  const roja = input.roja || amarillas >= 2; // 2 amarillas = roja
  await fijarTarjetas(escuelaId, evento.id, input.jugadorId, { amarillas, roja });
}
