import type { AuthContext } from "@/lib/auth/context";
import { requireRole, requireEscuela, assertTenant } from "@/lib/auth/guards";
import { categoriasDelDt } from "@/services/dt-scope";
import { listarHijos } from "@/repositories/jugador.repository";
import {
  listarEventosCategorias,
  proximosEventosCategorias,
  listarEventosPaginado,
  type FiltrosListadoEventos,
} from "@/repositories/evento.repository";
import { estadoDeEvento } from "@/lib/eventos/estado";
import { periodoDe } from "@/lib/partido/periodos";
import { faseSesionHoy, type FaseSesionHoy } from "@/lib/eventos/hoy";
import { rangoDelDiaEscuela } from "@/lib/fecha-calendario";
import type { TipoEvento, EstadoEvento } from "@/types";

// Lecturas de agenda para el DT y la familia: calendario, hoy, próximos y listados.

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

/** Un evento de los próximos días, para la agenda del home "Hoy". */
export interface ProximoEventoDtDTO {
  id: string;
  tipo: TipoEvento;
  titulo: string;
  inicio: string;
  categoriaNombre: string;
  rival: string | null;
  esLocal: boolean | null;
  convocados: number;
}

const EVENTOS_EN_AGENDA = 4;

/** Los próximos eventos no cancelados a partir de mañana (día de la escuela). */
export async function listarProximosEventosDt(ctx: AuthContext): Promise<ProximoEventoDtDTO[]> {
  const { escuelaId, categoriaIds } = await categoriasDelDt(ctx);
  if (categoriaIds.length === 0) return [];
  const { hasta } = rangoDelDiaEscuela();
  const desdeManana = new Date(hasta.getTime() + 1);
  const eventos = await proximosEventosCategorias(
    escuelaId,
    categoriaIds,
    desdeManana,
    EVENTOS_EN_AGENDA,
  );
  return eventos.map((e) => ({
    id: e.id,
    tipo: e.tipo as TipoEvento,
    titulo: e.titulo,
    inicio: e.inicio.toISOString(),
    categoriaNombre: e.categoria.nombre,
    rival: e.rival,
    esLocal: e.esLocal,
    convocados: e._count.convocados,
  }));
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
