import type { AuthContext } from "@/lib/auth/context";
import { requireRole, requireEscuela } from "@/lib/auth/guards";
import { NotFoundError } from "@/lib/errors";
import { categoriasDelDt } from "@/services/dt-scope";
import { listarHijos, listarPlantilla } from "@/repositories/jugador.repository";
import { obtenerEvento } from "@/repositories/evento.repository";
import {
  listarObservacionesDeEvento,
  listarObservacionesVisiblesDeEvento,
} from "@/repositories/observacion.repository";
import { convocatoriaEditable } from "@/lib/eventos/convocatoria";
import {
  estadoDeEvento,
  permiteVerEstadisticas,
  tieneDatosRegistrados,
} from "@/lib/eventos/estado";
import { periodoDe } from "@/lib/partido/periodos";
import type { TipoEvento, Confirmacion, EstadoEvento } from "@/types";

// El detalle de un evento, para el DT y para la familia.

export interface EstadisticaJugadorDTO {
  titular: boolean;
  goles: number;
  asistencias: number;
  amarillas: number;
  roja: boolean;
  azul: boolean;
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
