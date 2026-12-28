import { marcadorPropio } from "@/lib/eventos/localia";
import type { AuthContext } from "@/lib/auth/context";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { categoriasDelDt } from "@/services/dt-scope";
import { listarPlantilla } from "@/repositories/jugador.repository";
import { notificar } from "@/services/notificacion.service";
import {
  obtenerEvento,
  cargarResultado as cargarResultadoRepo,
  registrarEstadisticas,
} from "@/repositories/evento.repository";
import { crearAnuncio } from "@/repositories/anuncio.repository";
import type { EstadisticaInput } from "@/lib/validators/evento";
import { idsUsuariosDePadres, exigirNoCancelado } from "@/services/evento-comunes";

// Resultado y estadísticas de un partido, con su noticia a las familias.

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
