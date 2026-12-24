import { addWeeks } from "date-fns";
import { marcadorPropio } from "@/lib/eventos/localia";
import type { AuthContext } from "@/lib/auth/context";
import { cuentasDelJugador } from "@/lib/vinculo";
import { requireRole, requireEscuela, assertTenant, assertOwnPlayer } from "@/lib/auth/guards";
import { EventoCanceladoError, NotFoundError, ValidationError } from "@/lib/errors";
import { categoriasDelDt } from "@/services/dt-scope";
import {
  idsActivosDeCategoria,
  listarHijos,
  listarPlantilla,
} from "@/repositories/jugador.repository";
import { notificar } from "@/services/notificacion.service";
import {
  crearEvento,
  convocarJugadores,
  editarConvocatoria,
  obtenerEvento,
  listarEventosCategorias,
  proximoEventoCategorias,
  actualizarConfirmacion,
  obtenerConvocatoria,
  registrarAsistencias,
  cargarResultado as cargarResultadoRepo,
  editarEvento,
  cancelarEvento,
  registrarEstadisticas,
  resumenEstadisticasJugador,
  ultimasEstadisticasJugador,
  proximosEventosDeCategoria,
  ultimoPartidoDeCategoria,
  padresDeJugadores,
  listarEventosPaginado,
  type FiltrosListadoEventos,
} from "@/repositories/evento.repository";
import { crearAnuncio } from "@/repositories/anuncio.repository";
import {
  listarObservacionesDeEvento,
  listarObservacionesVisiblesDeEvento,
} from "@/repositories/observacion.repository";
import { listarSedes, obtenerCancha } from "@/repositories/sede.repository";
import type {
  EventoInput,
  EditarConvocatoriaInput,
  EditarEventoInput,
  EstadisticaInput,
} from "@/lib/validators/evento";
import {
  avisoConvocado,
  avisoFueraDeConvocatoria,
  convocatoriaEditable,
  MENSAJE_CONVOCATORIA_CERRADA,
  type ResultadoEditarConvocatoria,
} from "@/lib/eventos/convocatoria";
import {
  estadoDeEvento,
  permiteVerEstadisticas,
  tieneDatosRegistrados,
  MENSAJE_CANCELACION_CON_DATOS,
} from "@/lib/eventos/estado";
import { periodoDe } from "@/lib/partido/periodos";
import { faseSesionHoy, type FaseSesionHoy } from "@/lib/eventos/hoy";
import {
  resumirAsistencia,
  type RegistroAsistencia,
  type ResultadoAsistencia,
} from "@/lib/eventos/asistencia";
import { diaDeISO, finDeDiaEscuela, rangoDelDiaEscuela } from "@/lib/fecha-calendario";
import type { TipoEvento, Confirmacion, EstadoEvento } from "@/types";

export interface EstadisticaJugadorDTO {
  titular: boolean;
  goles: number;
  asistencias: number;
  amarillas: number;
  roja: boolean;
  azul: boolean;
}

export interface EventoCalendarioDTO {
  id: string;
  tipo: TipoEvento;
  titulo: string;
  inicio: string;
  fin: string;
  categoriaNombre: string;
  rival: string | null;
  esLocal: boolean | null;
  resultadoLocal: number | null;
  resultadoVisitante: number | null;
  cancelado: boolean;
}

async function idsUsuariosDePadres(jugadorIds: string[]): Promise<string[]> {
  return (await padresDeJugadores(jugadorIds)).flatMap(cuentasDelJugador);
}

/**
 * La cancha viene del form: se acepta solo si es de una sede de la escuela. Sin
 * esto, quien conociera el id de una cancha ajena podía asignarla a su evento y
 * su nombre terminaba visible para las familias. Un id ajeno falla como NotFound,
 * igual que uno inexistente. Devuelve el id normalizado (`null` si no hay).
 */
async function validarCancha(
  escuelaId: string,
  canchaId: string | null | undefined,
): Promise<string | null> {
  if (!canchaId) return null;
  const cancha = await obtenerCancha(escuelaId, canchaId);
  if (!cancha) throw new NotFoundError("Cancha no encontrada.");
  return cancha.id;
}

/** Un año de semanas: sin tope, una fecha final lejana crea miles de eventos. */
const MAXIMO_REPETICIONES = 53;

/**
 * Crea un evento (o serie semanal). PARTIDO convoca a quien elija el DT;
 * ENTRENAMIENTO convoca automáticamente a todo el plantel activo. En ambos
 * casos, si hay convocados, se notifica a los padres.
 */
export async function crearEventoDt(
  ctx: AuthContext,
  input: EventoInput,
): Promise<{ creados: number }> {
  const { escuelaId, categoriaIds } = await categoriasDelDt(ctx);
  if (!categoriaIds.includes(input.categoriaId)) {
    throw new ValidationError("Esa categoría no está entre las tuyas.");
  }
  const canchaId = await validarCancha(escuelaId, input.canchaId);

  // Fechas de la serie (recurrencia semanal opcional).
  const fechas: { inicio: Date; fin: Date }[] = [];
  let inicio = input.inicio;
  let fin = input.fin;
  if (input.repetirSemanal && input.repetirHasta) {
    // El último día es de almanaque (medianoche UTC): entra completo, hasta que
    // termina en la escuela.
    const hasta = finDeDiaEscuela(diaDeISO(input.repetirHasta.toISOString()));
    while (inicio <= hasta) {
      if (fechas.length === MAXIMO_REPETICIONES) {
        throw new ValidationError(
          `La repetición no puede superar ${MAXIMO_REPETICIONES} semanas. Elige una fecha final más cercana.`,
        );
      }
      fechas.push({ inicio, fin });
      inicio = addWeeks(inicio, 1);
      fin = addWeeks(fin, 1);
    }
    if (fechas.length === 0) {
      throw new ValidationError("La fecha final de la repetición no puede ser anterior al evento.");
    }
  } else {
    fechas.push({ inicio, fin });
  }

  // PARTIDO: convocatoria manual (la elige el DT en el form). ENTRENAMIENTO:
  // convocatoria automática a todo el plantel activo de la categoría -no
  // tenía sentido pedirle al DT que tildara jugador por jugador algo que va
  // a convocar siempre igual. EVALUACION/OTRO quedan sin convocatoria.
  //
  // En PARTIDO se INTERSECTA input.convocados con el plantel real de la
  // categoría: el categoriaId ya está validado, pero los ids de convocados
  // vienen del form y no hay que confiarlos (un request armado a mano podría
  // convocar a un jugador de OTRA escuela y filtrarle una notificación / su
  // nombre en el detalle del evento).
  let convocados: string[] = [];
  if (input.tipo === "PARTIDO" || input.tipo === "ENTRENAMIENTO") {
    const plantel = await listarPlantilla(escuelaId, [input.categoriaId]);
    const idsPlantel = plantel.map((j) => j.id);
    convocados =
      input.tipo === "PARTIDO"
        ? idsPlantel.filter((id) => (input.convocados ?? []).includes(id))
        : idsPlantel;
  }

  for (const f of fechas) {
    const evento = await crearEvento(escuelaId, {
      categoriaId: input.categoriaId,
      tipo: input.tipo,
      titulo: input.titulo,
      canchaId,
      rival: input.rival || null,
      esLocal: input.esLocal ?? null,
      inicio: f.inicio,
      fin: f.fin,
      notas: input.notas || null,
    });
    if (convocados.length > 0) {
      await convocarJugadores(evento.id, convocados);
    }
  }

  if (convocados.length > 0) {
    const padres = await idsUsuariosDePadres(convocados);
    await notificar(padres, {
      tipo: "CONVOCATORIA",
      titulo: "Nueva convocatoria",
      cuerpo: `Tu hijo/a está en la convocatoria de "${input.titulo}".`,
      url: "/jugador/calendario",
      prioridad: "alta",
    });
  }

  return { creados: fechas.length };
}

/** Canchas de la escuela del DT (para asignar al crear/editar eventos). */
export async function listarCanchasDt(
  ctx: AuthContext,
): Promise<{ id: string; nombre: string }[]> {
  const { escuelaId } = await categoriasDelDt(ctx);
  const sedes = await listarSedes(escuelaId);
  return sedes.flatMap((s) =>
    s.canchas.map((c) => ({ id: c.id, nombre: `${s.nombre} · ${c.nombre}` })),
  );
}

export async function listarCalendarioDt(
  ctx: AuthContext,
  desde: Date,
  hasta: Date,
): Promise<EventoCalendarioDTO[]> {
  const { escuelaId, categoriaIds } = await categoriasDelDt(ctx);
  const rows = await listarEventosCategorias(escuelaId, categoriaIds, desde, hasta);
  return rows.map((e) => ({
    id: e.id,
    tipo: e.tipo as TipoEvento,
    titulo: e.titulo,
    inicio: e.inicio.toISOString(),
    fin: e.fin.toISOString(),
    categoriaNombre: e.categoria.nombre,
    rival: e.rival,
    esLocal: e.esLocal,
    resultadoLocal: e.resultadoLocal,
    resultadoVisitante: e.resultadoVisitante,
    cancelado: e.cancelado,
  }));
}

/** Evento de hoy en el home del DT: lo justo para decidir qué hacer con él. */
export interface EventoHoyDTO {
  id: string;
  tipo: TipoEvento;
  titulo: string;
  inicio: string;
  categoriaNombre: string;
  rival: string | null;
  esLocal: boolean | null;
  cancelado: boolean;
  /** Fase de la sesión (Modo Sesión): decide la acción principal de la tarjeta. */
  fase: FaseSesionHoy;
  sesionIniciadaAt: string | null;
  sesionCerradaAt: string | null;
  convocados: number;
}

/**
 * Eventos de HOY de las categorías del DT, ordenados por hora. Alimenta la
 * sección 1 del home "Hoy" (PLAN-UX-DT PR-2 · B1): es lo primero que el DT
 * necesita al abrir la app, no la plantilla.
 *
 * "Hoy" es el día de la ESCUELA (America/Bogota), no el del proceso: en el
 * servidor (UTC) `setHours(0,0,0,0)` corría el rango cinco horas y los
 * entrenamientos de la tarde-noche desaparecían del home.
 */
export async function obtenerEventosDeHoyDt(ctx: AuthContext): Promise<EventoHoyDTO[]> {
  const { escuelaId, categoriaIds } = await categoriasDelDt(ctx);
  const { desde, hasta } = rangoDelDiaEscuela();

  const rows = await listarEventosCategorias(escuelaId, categoriaIds, desde, hasta);
  return rows.map((e) => {
    const sesionIniciadaAt = e.sesionIniciadaAt?.toISOString() ?? null;
    const sesionCerradaAt = e.sesionCerradaAt?.toISOString() ?? null;
    return {
      id: e.id,
      tipo: e.tipo as TipoEvento,
      titulo: e.titulo,
      inicio: e.inicio.toISOString(),
      categoriaNombre: e.categoria.nombre,
      rival: e.rival,
      esLocal: e.esLocal,
      cancelado: e.cancelado,
      fase: faseSesionHoy({
        cancelado: e.cancelado,
        sesionIniciadaAt,
        sesionCerradaAt,
      }),
      sesionIniciadaAt,
      sesionCerradaAt,
      convocados: e._count?.convocados ?? 0,
    };
  });
}

/** Próximo evento (desde mañana) para el estado vacío del home "Hoy". */
export interface ProximoEventoDtDTO {
  id: string;
  tipo: TipoEvento;
  titulo: string;
  inicio: string;
  categoriaNombre: string;
  rival: string | null;
  esLocal: boolean | null;
}

/**
 * Primer evento no cancelado a partir de mañana (día de la escuela), o null. Se
 * usa cuando hoy no hay nada por hacer: en vez de una pantalla muerta, el DT ve
 * qué viene y puede saltar directo a ello.
 */
export async function obtenerProximoEventoDt(
  ctx: AuthContext,
): Promise<ProximoEventoDtDTO | null> {
  const { escuelaId, categoriaIds } = await categoriasDelDt(ctx);
  if (categoriaIds.length === 0) return null;
  const { hasta } = rangoDelDiaEscuela();
  const desdeManana = new Date(hasta.getTime() + 1);
  const e = await proximoEventoCategorias(escuelaId, categoriaIds, desdeManana);
  if (!e) return null;
  return {
    id: e.id,
    tipo: e.tipo as TipoEvento,
    titulo: e.titulo,
    inicio: e.inicio.toISOString(),
    categoriaNombre: e.categoria.nombre,
    rival: e.rival,
    esLocal: e.esLocal,
  };
}

/**
 * Hijos de la familia cuyo contenido se pide: todos, o solo el elegido en el
 * selector del panel. Un id que no es de la cuenta no coincide con ninguno: la
 * respuesta es la misma que la de una cuenta sin hijos.
 */
async function hijosDeLaConsulta(ctx: AuthContext, jugadorId?: string) {
  // Solo hijos de la escuela de la sesión: un dato inconsistente no rompe la página.
  const escuelaId = requireEscuela(ctx);
  const hijos = (await listarHijos(ctx.userId)).filter((h) => h.escuelaId === escuelaId);
  return jugadorId ? hijos.filter((h) => h.id === jugadorId) : hijos;
}

/**
 * Calendario para la familia: eventos de la categoría del hijo elegido (o de
 * todos sus hijos si no se elige) en el rango dado. Solo el responsable (rol
 * JUGADOR) ve los eventos de su escuela.
 */
export async function listarCalendarioJugador(
  ctx: AuthContext,
  desde: Date,
  hasta: Date,
  jugadorId?: string,
): Promise<EventoCalendarioDTO[]> {
  requireRole(ctx, ["JUGADOR"]);
  const hijos = await hijosDeLaConsulta(ctx, jugadorId);
  if (hijos.length === 0) return [];

  // Todos los hijos comparten la escuela de la familia (el primero la fija);
  // se unen las categorías de los hijos de esa misma escuela.
  const escuelaId = hijos[0].escuelaId;
  assertTenant(ctx, escuelaId);
  const categoriaIds = Array.from(
    new Set(
      hijos.filter((h) => h.escuelaId === escuelaId).map((h) => h.categoriaId),
    ),
  );

  const rows = await listarEventosCategorias(escuelaId, categoriaIds, desde, hasta);
  return rows.map((e) => ({
    id: e.id,
    tipo: e.tipo as TipoEvento,
    titulo: e.titulo,
    inicio: e.inicio.toISOString(),
    fin: e.fin.toISOString(),
    categoriaNombre: e.categoria.nombre,
    rival: e.rival,
    esLocal: e.esLocal,
    resultadoLocal: e.resultadoLocal,
    resultadoVisitante: e.resultadoVisitante,
    cancelado: e.cancelado,
  }));
}

// --- Listado general de eventos (paginado, con filtros) ---

export interface EventoListadoDTO {
  id: string;
  tipo: TipoEvento;
  titulo: string;
  inicio: string;
  fin: string;
  categoriaNombre: string;
  rival: string | null;
  esLocal: boolean | null;
  resultadoLocal: number | null;
  resultadoVisitante: number | null;
  cancelado: boolean;
  estado: EstadoEvento;
}

export interface FiltrosListadoEventosInput {
  tipo?: TipoEvento;
  estado?: EstadoEvento;
  desde?: Date;
  hasta?: Date;
  pagina?: number;
  porPagina?: number;
}

export interface ListadoEventosDTO {
  registros: EventoListadoDTO[];
  total: number;
  totalPaginas: number;
  pagina: number;
}

function aEventoListadoDTO(e: {
  id: string;
  tipo: string;
  titulo: string;
  inicio: Date;
  fin: Date;
  categoria: { nombre: string };
  rival: string | null;
  esLocal: boolean | null;
  resultadoLocal: number | null;
  resultadoVisitante: number | null;
  cancelado: boolean;
  periodo: string;
  sesionCerradaAt: Date | null;
}): EventoListadoDTO {
  return {
    id: e.id,
    tipo: e.tipo as TipoEvento,
    titulo: e.titulo,
    inicio: e.inicio.toISOString(),
    fin: e.fin.toISOString(),
    categoriaNombre: e.categoria.nombre,
    rival: e.rival,
    esLocal: e.esLocal,
    resultadoLocal: e.resultadoLocal,
    resultadoVisitante: e.resultadoVisitante,
    cancelado: e.cancelado,
    estado: estadoDeEvento({
      tipo: e.tipo as TipoEvento,
      cancelado: e.cancelado,
      periodo: periodoDe(e.periodo),
      sesionCerradaAt: e.sesionCerradaAt,
      inicio: e.inicio,
      fin: e.fin,
    }),
  };
}

/** Página de eventos ya acotada a las categorías que puede ver quien la pide. */
async function paginaDeEventos(
  escuelaId: string,
  categoriaIds: string[],
  { tipo, estado, desde, hasta, ...paginado }: FiltrosListadoEventosInput,
): Promise<ListadoEventosDTO> {
  const pagina = Math.max(1, paginado.pagina ?? 1);
  const porPagina = Math.min(Math.max(1, paginado.porPagina ?? 10), 100);
  const filtros: FiltrosListadoEventos = {
    tipo,
    estado,
    desde,
    hasta,
    skip: (pagina - 1) * porPagina,
    take: porPagina,
  };
  const [rows, total] = await listarEventosPaginado(escuelaId, categoriaIds, filtros);
  return {
    registros: rows.map(aEventoListadoDTO),
    total,
    totalPaginas: Math.max(1, Math.ceil(total / porPagina)),
    pagina,
  };
}

/** Listado paginado de eventos de las categorías del DT (todos los tipos/estados). */
export async function listarEventosDt(
  ctx: AuthContext,
  filtros: FiltrosListadoEventosInput = {},
): Promise<ListadoEventosDTO> {
  const { escuelaId, categoriaIds } = await categoriasDelDt(ctx);
  return paginaDeEventos(escuelaId, categoriaIds, filtros);
}

/** Listado paginado de eventos de la categoría del hijo elegido (o de todos sus hijos). */
export async function listarEventosJugador(
  ctx: AuthContext,
  filtros: FiltrosListadoEventosInput = {},
  jugadorId?: string,
): Promise<ListadoEventosDTO> {
  requireRole(ctx, ["JUGADOR"]);
  const hijos = await hijosDeLaConsulta(ctx, jugadorId);
  if (hijos.length === 0) {
    return { registros: [], total: 0, totalPaginas: 1, pagina: 1 };
  }
  const escuelaId = hijos[0].escuelaId;
  assertTenant(ctx, escuelaId);
  const categoriaIds = Array.from(
    new Set(hijos.filter((h) => h.escuelaId === escuelaId).map((h) => h.categoriaId)),
  );
  return paginaDeEventos(escuelaId, categoriaIds, filtros);
}

export interface EventoDetalleDTO {
  id: string;
  tipo: TipoEvento;
  titulo: string;
  inicio: string;
  fin: string;
  categoriaId: string;
  categoriaNombre: string;
  canchaId: string | null;
  canchaNombre: string | null;
  rival: string | null;
  esLocal: boolean | null;
  notas: string | null;
  cancelado: boolean;
  /** Estado unificado (ver estadoDeEvento en src/lib/eventos/estado.ts). */
  estado: EstadoEvento;
  /** Con resultado, estadísticas o lista cargada ya no se puede cancelar. */
  conDatos: boolean;
  /** Si ya se cerró, el Modo Sesión no se reabre (se corrige desde el detalle). */
  sesionIniciadaAt: string | null;
  sesionCerradaAt: string | null;
  resultadoLocal: number | null;
  resultadoVisitante: number | null;
  /** Nota general que el DT dejó al cerrar la sesión (null si no dejó ninguna). */
  notaSesion: string | null;
  /** Asistencia marcada en el evento (incluye a quienes se sumaron en cancha). */
  resumenAsistencia: { presentes: number; justificados: number; ausentes: number };
  /** Observaciones tomadas durante el evento, de la más reciente a la más antigua. */
  observaciones: {
    id: string;
    jugadorNombre: string;
    texto: string;
    visiblePadre: boolean;
    creadaAt: string;
  }[];
  convocados: {
    jugadorId: string;
    nombre: string;
    apellido: string;
    confirmacion: Confirmacion;
    presente: boolean | null;
    /** Con asistencia o estadística guardada ya no se puede quitar. */
    conRegistro: boolean;
    estadistica: EstadisticaJugadorDTO | null;
  }[];
  /** Si todavía se pueden sumar o quitar convocados (ver `convocatoriaEditable`). */
  convocatoriaEditable: boolean;
  /** Plantel activo de la categoría sin convocar; vacío si ya no se puede editar. */
  convocables: { jugadorId: string; nombre: string; apellido: string }[];
}

export async function obtenerDetalleEventoDt(
  ctx: AuthContext,
  eventoId: string,
): Promise<EventoDetalleDTO> {
  const { escuelaId, categoriaIds } = await categoriasDelDt(ctx);
  const e = await obtenerEvento(escuelaId, eventoId);
  if (!e || !categoriaIds.includes(e.categoriaId)) {
    throw new NotFoundError("Evento no encontrado.");
  }
  const presencia = new Map(e.asistencias.map((a) => [a.jugadorId, a.presente]));
  const stats = new Map(e.estadisticas.map((s) => [s.jugadorId, s]));
  const estado = estadoDeEvento({
    tipo: e.tipo as TipoEvento,
    cancelado: e.cancelado,
    periodo: periodoDe(e.periodo),
    sesionCerradaAt: e.sesionCerradaAt,
    inicio: e.inicio,
    fin: e.fin,
  });
  // Antes de que arranque el partido no se muestran estadísticas, aunque el DT
  // ya haya cargado una fila por error: la convocatoria/lista sí es visible
  // siempre, solo las stats individuales quedan gateadas por estado.
  const verStats = permiteVerEstadisticas(estado);
  const editable = convocatoriaEditable({
    tipo: e.tipo as TipoEvento,
    cancelado: e.cancelado,
    periodo: periodoDe(e.periodo),
    sesionIniciadaAt: e.sesionIniciadaAt,
    sesionCerradaAt: e.sesionCerradaAt,
    inicio: e.inicio,
  });
  const [observaciones, plantel] = await Promise.all([
    listarObservacionesDeEvento(escuelaId, e.id),
    editable ? listarPlantilla(escuelaId, [e.categoriaId]) : [],
  ]);
  const idsConvocados = new Set(e.convocados.map((c) => c.jugadorId));
  return {
    id: e.id,
    tipo: e.tipo as TipoEvento,
    titulo: e.titulo,
    inicio: e.inicio.toISOString(),
    fin: e.fin.toISOString(),
    categoriaId: e.categoriaId,
    categoriaNombre: e.categoria.nombre,
    canchaId: e.canchaId,
    canchaNombre: e.cancha?.nombre ?? null,
    rival: e.rival,
    esLocal: e.esLocal,
    notas: e.notas,
    cancelado: e.cancelado,
    estado,
    conDatos: tieneDatosRegistrados(e),
    sesionIniciadaAt: e.sesionIniciadaAt?.toISOString() ?? null,
    sesionCerradaAt: e.sesionCerradaAt?.toISOString() ?? null,
    resultadoLocal: e.resultadoLocal,
    resultadoVisitante: e.resultadoVisitante,
    notaSesion: e.notaSesion,
    // Se cuenta sobre las asistencias marcadas, no sobre la convocatoria: en
    // cancha se suman jugadores que nunca fueron convocados.
    resumenAsistencia: {
      presentes: e.asistencias.filter((a) => a.presente).length,
      justificados: e.asistencias.filter((a) => !a.presente && a.justificado).length,
      ausentes: e.asistencias.filter((a) => !a.presente && !a.justificado).length,
    },
    observaciones: observaciones.map((o) => ({
      id: o.id,
      jugadorNombre: `${o.jugador.nombre} ${o.jugador.apellido}`,
      texto: o.texto,
      visiblePadre: o.visiblePadre,
      creadaAt: o.createdAt.toISOString(),
    })),
    convocados: e.convocados.map((c) => {
      const s = verStats ? stats.get(c.jugadorId) : undefined;
      return {
        jugadorId: c.jugadorId,
        nombre: c.jugador.nombre,
        apellido: c.jugador.apellido,
        confirmacion: c.confirmacion as Confirmacion,
        presente: presencia.get(c.jugadorId) ?? null,
        conRegistro: presencia.has(c.jugadorId) || stats.has(c.jugadorId),
        estadistica: s
          ? {
              titular: s.titular,
              goles: s.goles,
              asistencias: s.asistencias,
              amarillas: s.amarillas,
              roja: s.roja,
              azul: s.azul,
            }
          : null,
      };
    }),
    convocatoriaEditable: editable,
    convocables: plantel
      .filter((j) => !idsConvocados.has(j.id))
      .map((j) => ({ jugadorId: j.id, nombre: j.nombre, apellido: j.apellido })),
  };
}

function exigirNoCancelado(e: { cancelado: boolean }): void {
  if (e.cancelado) throw new EventoCanceladoError();
}

/** El padre confirma o rechaza una convocatoria de su hijo. */
export async function confirmarConvocatoria(
  ctx: AuthContext,
  eventoId: string,
  jugadorId: string,
  confirmacion: Confirmacion,
): Promise<void> {
  requireRole(ctx, ["JUGADOR"]);
  const hijos = await listarHijos(ctx.userId);
  if (hijos.length === 0) throw new NotFoundError("Jugador no encontrado.");
  assertTenant(ctx, hijos[0].escuelaId);
  assertOwnPlayer(
    ctx,
    jugadorId,
    hijos.map((h) => h.id),
  );
  const conv = await obtenerConvocatoria(eventoId, jugadorId);
  if (!conv) throw new NotFoundError("Convocatoria no encontrada.");
  // La pantalla abierta antes de la cancelación todavía ofrece los botones.
  const evento = await obtenerEvento(hijos[0].escuelaId, eventoId);
  if (!evento) throw new NotFoundError("Convocatoria no encontrada.");
  exigirNoCancelado(evento);
  await actualizarConfirmacion(eventoId, jugadorId, confirmacion);
}

export async function pasarListaDt(
  ctx: AuthContext,
  eventoId: string,
  registros: RegistroAsistencia[],
): Promise<ResultadoAsistencia> {
  const { escuelaId, categoriaIds } = await categoriasDelDt(ctx);
  const e = await obtenerEvento(escuelaId, eventoId);
  if (!e || !categoriaIds.includes(e.categoriaId)) {
    throw new NotFoundError("Evento no encontrado.");
  }
  exigirNoCancelado(e);
  // Solo se acepta lista de jugadores del plantel de la categoría del evento:
  // sin esto, un form armado a mano podía crear una Asistencia para un jugador
  // ajeno bajo esta escuela (mismo criterio que cargarEstadisticasDt).
  const plantel = await listarPlantilla(escuelaId, [e.categoriaId]);
  const validos = new Set(plantel.map((j) => j.id));
  const registrosValidos = registros.filter((r) => validos.has(r.jugadorId));
  // Antes esto salía en silencio y la pantalla parecía haber guardado: ahora el
  // DT se entera de que no se guardó nada y por qué.
  if (registrosValidos.length === 0) {
    throw new ValidationError(
      "No hay jugadores del plantel para guardar la asistencia.",
    );
  }
  await registrarAsistencias(escuelaId, eventoId, registrosValidos);
  return resumirAsistencia(registros, registrosValidos);
}

/** Datos del evento que necesita el pipeline de difusión del resultado. */
export interface EventoParaDifusion {
  titulo: string;
  categoriaId: string;
  rival: string | null;
  esLocal: boolean | null;
  convocados: { jugadorId: string }[];
}

/**
 * Publica la noticia del club y notifica a las familias con el resultado final.
 *
 * Vive extraído a propósito: lo usan `cargarResultadoDt` y el CIERRE de una
 * sesión de partido (`sesion.service`). La notificación masiva sale UNA sola
 * vez, al cierre — nunca por cada gol registrado en caliente.
 *
 * Interna entre servicios: no comprueba permisos. Quien la llama ya aplicó los
 * guards y pasa la escuela de su sesión; no exponerla en una action.
 */
export async function publicarResultadoYNotificar(
  escuelaId: string,
  evento: EventoParaDifusion,
  local: number,
  visitante: number,
): Promise<void> {
  const marcador = marcadorPropio({
    esLocal: evento.esLocal,
    resultadoLocal: local,
    resultadoVisitante: visitante,
  });
  await crearAnuncio(escuelaId, {
    categoriaId: evento.categoriaId,
    autorRol: "DT",
    titulo: `Resultado: ${evento.titulo}`,
    cuerpo: `Terminó ${evento.titulo} con un ${marcador}${evento.rival ? ` ante ${evento.rival}` : ""}.`,
    visibleJugador: true,
  });

  const jugadorIds = evento.convocados.map((c) => c.jugadorId);
  const padres = await idsUsuariosDePadres(jugadorIds);
  await notificar(padres, {
    tipo: "SISTEMA",
    titulo: "Resultado del partido",
    cuerpo: `${evento.titulo}: ${marcador}`,
    url: "/jugador/calendario",
  });
}

/** Carga el resultado de un partido y genera la noticia del club + notificación. */
export async function cargarResultadoDt(
  ctx: AuthContext,
  eventoId: string,
  local: number,
  visitante: number,
): Promise<void> {
  const { escuelaId, categoriaIds } = await categoriasDelDt(ctx);
  const e = await obtenerEvento(escuelaId, eventoId);
  if (!e || !categoriaIds.includes(e.categoriaId)) {
    throw new NotFoundError("Evento no encontrado.");
  }
  if (e.tipo !== "PARTIDO") {
    throw new ValidationError("Solo los partidos tienen resultado.");
  }
  // Publicaría la noticia y avisaría a las familias de un partido que no se jugó.
  exigirNoCancelado(e);
  await cargarResultadoRepo(escuelaId, eventoId, local, visitante);
  await publicarResultadoYNotificar(escuelaId, e, local, visitante);
}

/** Carga/actualiza la estadística individual de los convocados a un partido. */
export async function cargarEstadisticasDt(
  ctx: AuthContext,
  eventoId: string,
  registros: (EstadisticaInput & { jugadorId: string })[],
): Promise<void> {
  const { escuelaId, categoriaIds } = await categoriasDelDt(ctx);
  const e = await obtenerEvento(escuelaId, eventoId);
  if (!e || !categoriaIds.includes(e.categoriaId)) {
    throw new NotFoundError("Evento no encontrado.");
  }
  if (e.tipo !== "PARTIDO") {
    throw new ValidationError("Solo los partidos tienen estadística individual.");
  }
  exigirNoCancelado(e);
  // Solo se aceptan estadísticas de quienes participan: los convocados o, en un
  // partido sin convocatoria (Modo Sesión), el plantel de la categoría.
  const sinConvocatoria = e.convocados.length === 0;
  const participantes = new Set(
    sinConvocatoria
      ? (await listarPlantilla(escuelaId, [e.categoriaId])).map((j) => j.id)
      : e.convocados.map((c) => c.jugadorId),
  );
  let validos = registros.filter((r) => participantes.has(r.jugadorId));
  // Antes esto salía en silencio y la pantalla decía que se había guardado.
  if (validos.length === 0) {
    throw new ValidationError("No hay jugadores del partido para guardar la estadística.");
  }
  // Sin convocatoria no se sabe quién jugó: una línea vacía no suma un partido,
  // salvo que corrija una ya guardada.
  if (sinConvocatoria) {
    const conFila = new Set(e.estadisticas.map((s) => s.jugadorId));
    validos = validos.filter(
      (r) =>
        conFila.has(r.jugadorId) ||
        r.titular ||
        r.roja ||
        r.azul ||
        r.goles + r.asistencias + r.amarillas > 0,
    );
    if (validos.length === 0) return;
  }
  await registrarEstadisticas(escuelaId, eventoId, validos);
}

/** Edita los datos de un evento (no cambia la categoría ni los convocados). */
export async function editarEventoDt(
  ctx: AuthContext,
  eventoId: string,
  input: EditarEventoInput,
): Promise<void> {
  const { escuelaId, categoriaIds } = await categoriasDelDt(ctx);
  const e = await obtenerEvento(escuelaId, eventoId);
  if (!e || !categoriaIds.includes(e.categoriaId)) {
    throw new NotFoundError("Evento no encontrado.");
  }
  // Antes solo se ocultaba el botón en la UI; un evento ya cerrado/cancelado
  // no debe poder editarse aunque alguien fuerce la request.
  const estado = estadoDeEvento({
    tipo: e.tipo as TipoEvento,
    cancelado: e.cancelado,
    periodo: periodoDe(e.periodo),
    sesionCerradaAt: e.sesionCerradaAt,
    inicio: e.inicio,
    fin: e.fin,
  });
  if (estado === "CANCELADO" || estado === "FINALIZADO") {
    throw new ValidationError("No se puede editar un evento cancelado o finalizado.");
  }
  const canchaId = await validarCancha(escuelaId, input.canchaId);
  await editarEvento(escuelaId, eventoId, {
    titulo: input.titulo,
    canchaId,
    rival: input.rival || null,
    esLocal: input.esLocal ?? null,
    inicio: input.inicio,
    fin: input.fin,
    notas: input.notas || null,
  });
}

/**
 * Suma o quita convocados de un evento que no empezó. Quien sigue conserva su
 * respuesta; quien entra queda sin confirmar. Solo se avisa a las familias de quienes
 * cambiaron, con el nombre del jugador: una familia puede tener dos en el equipo.
 */
export async function editarConvocatoriaDt(
  ctx: AuthContext,
  input: EditarConvocatoriaInput,
): Promise<ResultadoEditarConvocatoria> {
  const { escuelaId, categoriaIds } = await categoriasDelDt(ctx);
  const e = await obtenerEvento(escuelaId, input.eventoId);
  if (!e || !categoriaIds.includes(e.categoriaId)) {
    throw new NotFoundError("Evento no encontrado.");
  }
  exigirNoCancelado(e);
  if (e.tipo !== "PARTIDO" && e.tipo !== "ENTRENAMIENTO") {
    throw new ValidationError("Este tipo de evento no lleva convocatoria.");
  }
  // Los ids vienen del form: solo entra el plantel activo de la categoría del evento
  // (si no, se podría convocar, y avisar, a un jugador de otra escuela).
  const agregar = [...new Set(input.agregar)];
  if (agregar.length > 0) {
    const activos = await idsActivosDeCategoria(escuelaId, e.categoriaId, agregar);
    if (activos.length !== agregar.length) {
      throw new ValidationError(
        "Uno de los jugadores ya no está activo en la categoría. Actualiza la página e inténtalo de nuevo.",
      );
    }
  }

  const cambio = await editarConvocatoria(escuelaId, e.id, {
    agregar,
    quitar: [...new Set(input.quitar)],
  });
  if (!cambio.ok) {
    if (cambio.motivo === "CERRADA") throw new ValidationError(MENSAJE_CONVOCATORIA_CERRADA);
    if (cambio.motivo === "VACIA") {
      throw new ValidationError(
        "Deja al menos un convocado. Si el evento no se va a hacer, cancélalo.",
      );
    }
    const nombres = e.convocados
      .filter((c) => cambio.jugadorIds.includes(c.jugadorId))
      .map((c) => `${c.jugador.nombre} ${c.jugador.apellido}`);
    throw new ValidationError(
      `No se puede quitar a ${nombres.join(", ") || "un jugador"}: ya tiene asistencia o estadística registrada.`,
    );
  }

  const agregados = new Set(cambio.agregados);
  const jugadores = await padresDeJugadores([...cambio.agregados, ...cambio.quitados]);
  const sinAviso: string[] = [];
  for (const j of jugadores) {
    const cuentas = cuentasDelJugador(j);
    if (cuentas.length === 0) {
      sinAviso.push(`${j.nombre} ${j.apellido}`);
      continue;
    }
    const entra = agregados.has(j.id);
    await notificar(cuentas, {
      tipo: "CONVOCATORIA",
      ...(entra ? avisoConvocado(j.nombre, e.titulo) : avisoFueraDeConvocatoria(j.nombre, e.titulo)),
      url: entra ? `/jugador/eventos/${e.id}` : "/jugador/calendario",
      prioridad: "alta",
    });
  }
  return {
    agregados: cambio.agregados.length,
    quitados: cambio.quitados.length,
    sinAviso,
  };
}

/** Cancela un evento y avisa a las familias de los convocados. */
export async function cancelarEventoDt(
  ctx: AuthContext,
  eventoId: string,
): Promise<void> {
  const { escuelaId, categoriaIds } = await categoriasDelDt(ctx);
  const e = await obtenerEvento(escuelaId, eventoId);
  if (!e || !categoriaIds.includes(e.categoriaId)) {
    throw new NotFoundError("Evento no encontrado.");
  }
  if (e.cancelado) {
    throw new ValidationError("El evento ya está cancelado.");
  }
  const estado = estadoDeEvento({
    tipo: e.tipo as TipoEvento,
    cancelado: e.cancelado,
    periodo: periodoDe(e.periodo),
    sesionCerradaAt: e.sesionCerradaAt,
    inicio: e.inicio,
    fin: e.fin,
  });
  if (estado === "FINALIZADO") {
    throw new ValidationError("No se puede cancelar un evento que ya finalizó.");
  }
  const { count } = await cancelarEvento(escuelaId, eventoId);
  if (count === 0) throw new ValidationError(MENSAJE_CANCELACION_CON_DATOS);
  const padres = await idsUsuariosDePadres(e.convocados.map((c) => c.jugadorId));
  if (padres.length > 0) {
    await notificar(padres, {
      tipo: "SISTEMA",
      titulo: "Evento cancelado",
      cuerpo: `Se canceló "${e.titulo}".`,
      url: "/jugador/calendario",
    });
  }
}

// --- Detalle de evento para la familia ---

export interface EventoDetalleJugadorDTO {
  id: string;
  tipo: TipoEvento;
  titulo: string;
  inicio: string;
  fin: string;
  categoriaNombre: string;
  canchaNombre: string | null;
  rival: string | null;
  esLocal: boolean | null;
  cancelado: boolean;
  estado: EstadoEvento;
  resultadoLocal: number | null;
  resultadoVisitante: number | null;
  /** El evento tiene convocados, aunque ninguno sea de esta familia. */
  hayConvocatoria: boolean;
  // Línea por cada hijo de la familia que está convocado a este evento.
  misHijos: {
    jugadorId: string;
    nombre: string;
    apellido: string;
    confirmacion: Confirmacion;
    estadistica: EstadisticaJugadorDTO | null;
    // Observaciones del DT sobre este hijo en este evento que el DT marcó
    // explícitamente como visibles para la familia.
    observaciones: { id: string; texto: string; fecha: string }[];
  }[];
}

/**
 * Detalle de un evento para la familia. Se muestran los hijos de la cuenta que son de
 * la categoría del evento; si el hijo que la familia tiene elegido en el selector es
 * uno de ellos, solo ese (el detalle sigue a la elección). Si no lo es, se muestran los
 * que corresponden, así un enlace de aviso funciona aunque el elegido sea otro.
 */
export async function obtenerDetalleEventoJugador(
  ctx: AuthContext,
  eventoId: string,
  jugadorElegidoId?: string,
): Promise<EventoDetalleJugadorDTO> {
  requireRole(ctx, ["JUGADOR"]);
  const escuelaId = requireEscuela(ctx);
  // Solo hijos de la escuela de la sesión: un dato inconsistente no abre el evento.
  const hijos = (await listarHijos(ctx.userId)).filter((h) => h.escuelaId === escuelaId);
  if (hijos.length === 0) throw new NotFoundError("Evento no encontrado.");

  const e = await obtenerEvento(escuelaId, eventoId);
  // Solo si el evento es de una categoría de alguno de sus hijos.
  const delEvento = e ? hijos.filter((h) => h.categoriaId === e.categoriaId) : [];
  if (!e || delEvento.length === 0) {
    throw new NotFoundError("Evento no encontrado.");
  }
  const elegido = delEvento.filter((h) => h.id === jugadorElegidoId);
  const aMostrar = elegido.length > 0 ? elegido : delEvento;

  const estado = estadoDeEvento({
    tipo: e.tipo as TipoEvento,
    cancelado: e.cancelado,
    periodo: periodoDe(e.periodo),
    sesionCerradaAt: e.sesionCerradaAt,
    inicio: e.inicio,
    fin: e.fin,
  });
  const verStats = permiteVerEstadisticas(estado);
  const stats = new Map(e.estadisticas.map((s) => [s.jugadorId, s]));
  const idsHijos = new Set(aMostrar.map((h) => h.id));
  const misHijos = await Promise.all(
    e.convocados
      .filter((c) => idsHijos.has(c.jugadorId))
      .map(async (c) => {
        const s = verStats ? stats.get(c.jugadorId) : undefined;
        const obs = await listarObservacionesVisiblesDeEvento(escuelaId, e.id, c.jugadorId);
        return {
          jugadorId: c.jugadorId,
          nombre: c.jugador.nombre,
          apellido: c.jugador.apellido,
          confirmacion: c.confirmacion as Confirmacion,
          estadistica: s
            ? {
                titular: s.titular,
                goles: s.goles,
                asistencias: s.asistencias,
                amarillas: s.amarillas,
                roja: s.roja,
                azul: s.azul,
              }
            : null,
          observaciones: obs.map((o) => ({
            id: o.id,
            texto: o.texto,
            fecha: o.createdAt.toISOString(),
          })),
        };
      }),
  );

  return {
    id: e.id,
    tipo: e.tipo as TipoEvento,
    titulo: e.titulo,
    inicio: e.inicio.toISOString(),
    fin: e.fin.toISOString(),
    categoriaNombre: e.categoria.nombre,
    canchaNombre: e.cancha?.nombre ?? null,
    rival: e.rival,
    esLocal: e.esLocal,
    cancelado: e.cancelado,
    estado,
    resultadoLocal: e.resultadoLocal,
    resultadoVisitante: e.resultadoVisitante,
    hayConvocatoria: e.convocados.length > 0,
    misHijos,
  };
}

// --- Resumen de partidos del jugador (hub) ---

export interface ResumenPartidosDTO {
  partidos: number;
  goles: number;
  asistencias: number;
  amarillas: number;
  rojas: number;
  ultimos: {
    titulo: string;
    rival: string | null;
    inicio: string;
    goles: number;
    asistencias: number;
  }[];
}

/**
 * Interna entre servicios: no comprueba permisos. Quien la llama ya aplicó los
 * guards y pasa la escuela de su sesión; no exponerla en una action.
 */
export async function obtenerResumenPartidosJugador(
  escuelaId: string,
  jugadorId: string,
): Promise<ResumenPartidosDTO> {
  const [totales, ultimos] = await Promise.all([
    resumenEstadisticasJugador(escuelaId, jugadorId),
    ultimasEstadisticasJugador(escuelaId, jugadorId),
  ]);
  return {
    ...totales,
    ultimos: ultimos.map((s) => ({
      titulo: s.evento.titulo,
      rival: s.evento.rival,
      inicio: s.evento.inicio.toISOString(),
      goles: s.goles,
      asistencias: s.asistencias,
    })),
  };
}

// --- Hub del jugador ---

export interface ProximoEventoDTO {
  id: string;
  tipo: TipoEvento;
  titulo: string;
  inicio: string;
  rival: string | null;
  esLocal: boolean | null;
  canchaNombre: string | null;
  convocado: boolean;
  confirmacion: Confirmacion | null;
}

/**
 * Interna entre servicios: no comprueba permisos. Quien la llama ya aplicó los
 * guards y pasa la escuela de su sesión; no exponerla en una action.
 */
export async function listarProximosEventosJugador(
  escuelaId: string,
  categoriaId: string,
  jugadorId: string,
): Promise<ProximoEventoDTO[]> {
  const rows = await proximosEventosDeCategoria(escuelaId, categoriaId, jugadorId);
  return rows.map((e) => {
    const conv = e.convocados[0];
    return {
      id: e.id,
      tipo: e.tipo as TipoEvento,
      titulo: e.titulo,
      inicio: e.inicio.toISOString(),
      rival: e.rival,
      esLocal: e.esLocal,
      canchaNombre: e.cancha?.nombre ?? null,
      convocado: !!conv,
      confirmacion: conv ? (conv.confirmacion as Confirmacion) : null,
    };
  });
}

export interface UltimoPartidoDTO {
  titulo: string;
  rival: string | null;
  esLocal: boolean | null;
  resultadoLocal: number;
  resultadoVisitante: number;
  inicio: string;
}

/**
 * Interna entre servicios: no comprueba permisos. Quien la llama ya aplicó los
 * guards y pasa la escuela de su sesión; no exponerla en una action.
 */
export async function obtenerUltimoPartidoJugador(
  escuelaId: string,
  categoriaId: string,
): Promise<UltimoPartidoDTO | null> {
  const e = await ultimoPartidoDeCategoria(escuelaId, categoriaId);
  if (!e || e.resultadoLocal === null || e.resultadoVisitante === null) {
    return null;
  }
  return {
    titulo: e.titulo,
    rival: e.rival,
    esLocal: e.esLocal,
    resultadoLocal: e.resultadoLocal,
    resultadoVisitante: e.resultadoVisitante,
    inicio: e.inicio.toISOString(),
  };
}
