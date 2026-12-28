import {
  resumenEstadisticasJugador,
  ultimasEstadisticasJugador,
  proximosEventosDeCategoria,
  ultimoPartidoDeCategoria,
} from "@/repositories/evento.repository";
import type { TipoEvento, Confirmacion } from "@/types";

// Lo que el inicio del jugador muestra sobre sus partidos y lo que viene.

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
