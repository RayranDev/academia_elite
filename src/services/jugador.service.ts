import { cache } from "react";
import type { AuthContext } from "@/lib/auth/context";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { esJugadorDelDt } from "@/lib/auth/guards";
import { categoriasDelDt, requireDtScope } from "@/services/dt-scope";
import { registrarAuditoria } from "@/services/audit.service";
import { categoriasDeEntrenador } from "@/repositories/entrenador.repository";
import {
  listarPlantilla,
  listarSolicitudes,
  obtenerJugador,
  resolverSolicitudJugador,
} from "@/repositories/jugador.repository";
import { obtenerEscuela } from "@/repositories/escuela.repository";
import { listarEvaluacionesJugador } from "@/repositories/evaluacion.repository";
import { cuotasImpagasDeJugadores } from "@/repositories/membresia.repository";
import { obtenerParametroGlobal } from "@/repositories/parametro.repository";
import { cartaConBonusMen, PESO_MEN_DEFECTO } from "@/lib/stats-engine";
import { aPlayerCardData } from "@/lib/mappers/player-card";
import { parseAvatarConfig } from "@/lib/avatar/config";
import { aGenero } from "@/lib/mappers/genero";
import { aPieHabil } from "@/lib/mappers/pie-habil";
import { aHistoriaCarta, type HistoriaCartaItemDTO } from "@/lib/mappers/historia-carta";
import { evaluacionVencida } from "@/lib/evaluacion";
import { saludAutorizada } from "@/lib/salud-autorizacion";
import { estadoCuenta, type CuotaParaDeuda } from "@/lib/cobranza";
import type { PlayerCardData, Posicion, Genero, PieHabil } from "@/types";
import type { EvolucionPunto } from "@/services/hub-jugador.service";

/**
 * Solo SI hay deuda, nunca la cifra: es la frontera de acceso que el DT tiene a
 * cobranza (decisión de producto — ver DECISIONES.md). `enMora` no depende del
 * monto (una cuota vencida sin monto ya cuenta como mora), así que no hace
 * falta convertir el `Decimal` de Prisma para esto.
 */
async function estaEnMora(escuelaId: string, jugadorId: string): Promise<boolean> {
  const impagas = await cuotasImpagasDeJugadores(escuelaId, [jugadorId]);
  const cuotas: CuotaParaDeuda[] = impagas.map((c) => ({
    periodo: c.periodo,
    conceptoId: c.conceptoId,
    estado: c.estado,
    monto: null,
    descuento: null,
  }));
  return estadoCuenta(cuotas, new Date()).enMora;
}

export interface PlantillaItemDTO {
  id: string;
  nombre: string;
  apellido: string;
  posicion: Posicion;
  categoriaId: string;
  categoriaNombre: string;
  card: PlayerCardData | null; // null si aún no tiene evaluación
  ultimaEvaluacion: string | null;
  vencida: boolean;
  tieneFoto: boolean;
  consentimiento: boolean;
}

/**
 * URL de la foto para la carta, SOLO si el responsable dio consentimiento (la
 * API `/api/archivos/foto` igual reautoriza al staff con consentimiento). Sin
 * consentimiento devuelve null → la carta usa el avatar. `?v=` es cache-buster.
 */
export function fotoCartaUrl(j: {
  id: string;
  fotoUrl: string | null;
  consentimientoFoto: boolean;
}): string | null {
  return j.consentimientoFoto && j.fotoUrl
    ? `/api/archivos/foto/${j.id}?v=${encodeURIComponent(j.fotoUrl)}`
    : null;
}

export interface SolicitudDTO {
  id: string;
  nombre: string;
  apellido: string;
  categoriaNombre: string;
  padreNombre: string | null;
  padreEmail: string | null;
  fechaNacimiento: string;
}

/** Categorías (id + nombre) del DT, para formularios de alta/código. */
export async function listarCategoriasDelDt(
  ctx: AuthContext,
): Promise<{ id: string; nombre: string }[]> {
  const { entrenadorId } = requireDtScope(ctx);
  return categoriasDeEntrenador(entrenadorId);
}

/** Jugadores activos del DT (id, nombre, categoría) para convocatorias. */
export async function listarActivosDt(
  ctx: AuthContext,
): Promise<{ id: string; nombre: string; apellido: string; categoriaId: string }[]> {
  const { escuelaId, categoriaIds } = await categoriasDelDt(ctx);
  const jugadores = await listarPlantilla(escuelaId, categoriaIds);
  return jugadores.map((j) => ({
    id: j.id,
    nombre: j.nombre,
    apellido: j.apellido,
    categoriaId: j.categoriaId,
  }));
}

export async function listarPlantillaDt(
  ctx: AuthContext,
): Promise<PlantillaItemDTO[]> {
  const { escuelaId, categoriaIds } = await categoriasDelDt(ctx);
  const [jugadores, escuela] = await Promise.all([
    listarPlantilla(escuelaId, categoriaIds),
    obtenerEscuela(escuelaId),
  ]);
  const frecuencia = escuela?.frecuenciaEvaluacionDias ?? 30;
  const ahora = Date.now();

  return jugadores.map((j) => {
    const stats = j.stats[0] ?? null;
    // La fecha que importa es CUÁNDO SE EVALUÓ, no cuándo se insertó la fila:
    // si no, una evaluación cargada tarde se muestra "al día" acá y "vencida"
    // en el Excel de la escuela, describiendo al mismo jugador.
    const vencida =
      !stats || evaluacionVencida(stats.evaluacion.fecha, frecuencia, ahora);
    return {
      id: j.id,
      nombre: j.nombre,
      apellido: j.apellido,
      posicion: j.posicion as Posicion,
      categoriaId: j.categoriaId,
      categoriaNombre: j.categoria.nombre,
      // Foto real si hay consentimiento; si no, avatar (fotoCartaUrl → null).
      card: stats ? aPlayerCardData(j, stats, fotoCartaUrl(j)) : null,
      ultimaEvaluacion: stats ? stats.evaluacion.fecha.toISOString() : null,
      vencida,
      tieneFoto: !!j.fotoUrl,
      consentimiento: j.consentimientoFoto,
    };
  });
}

/** `cache()`: el menú cuenta las pendientes y «Hoy» las lista; una lectura por render. */
export const listarSolicitudesDt = cache(async (
  ctx: AuthContext,
): Promise<SolicitudDTO[]> => {
  const { escuelaId, categoriaIds } = await categoriasDelDt(ctx);
  const rows = await listarSolicitudes(escuelaId, categoriaIds);
  return rows.map((j) => ({
    id: j.id,
    nombre: j.nombre,
    apellido: j.apellido,
    categoriaNombre: j.categoria.nombre,
    padreNombre: j.padre?.nombre ?? null,
    padreEmail: j.padre?.email ?? null,
    fechaNacimiento: j.fechaNacimiento.toISOString(),
  }));
});

/**
 * Aprueba o rechaza una solicitud de alta. El DT solo puede resolver solicitudes
 * PENDIENTES de sus categorías: inactivar, reactivar o restaurar a un jugador ya
 * resuelto es gestión de la escuela (con motivo y auditoría, ver
 * `gestion-jugadores.service`). El cambio es compare-and-set sobre PENDIENTE, así
 * dos requests concurrentes no pueden pisarse.
 */
async function cambiarEstadoSolicitud(
  ctx: AuthContext,
  jugadorId: string,
  estado: "ACTIVO" | "INACTIVO",
): Promise<void> {
  const { escuelaId, categoriaIds } = await categoriasDelDt(ctx);
  const jugador = await obtenerJugador(escuelaId, jugadorId);
  if (!jugador || !categoriaIds.includes(jugador.categoriaId)) {
    throw new NotFoundError("Jugador no encontrado.");
  }
  if (jugador.estado !== "PENDIENTE") {
    throw new ValidationError("Esta solicitud ya no está pendiente.");
  }
  const res = await resolverSolicitudJugador(escuelaId, jugador.id, estado);
  if (res.count === 0) {
    throw new ValidationError("Esta solicitud ya no está pendiente.");
  }
  await registrarAuditoria(ctx, {
    accion: estado === "ACTIVO" ? "APROBAR_SOLICITUD" : "RECHAZAR_SOLICITUD",
    entidad: "Jugador",
    entidadId: jugador.id,
    escuelaId,
  });
}

export function aprobarSolicitud(ctx: AuthContext, jugadorId: string) {
  return cambiarEstadoSolicitud(ctx, jugadorId, "ACTIVO");
}

export function rechazarSolicitud(ctx: AuthContext, jugadorId: string) {
  return cambiarEstadoSolicitud(ctx, jugadorId, "INACTIVO");
}

export interface DetalleJugadorDTO {
  id: string;
  nombre: string;
  apellido: string;
  posicion: Posicion;
  dorsal: number | null;
  /** Alimenta el avatar de la carta que se dibuja al terminar de evaluar. */
  genero: Genero | null;
  pieHabil: PieHabil | null;
  /** Retrato para esa misma carta: también sirve en la primera evaluación. */
  retrato: Pick<PlayerCardData, "fotoUrl" | "avatarConfig">;
  categoriaNombre: string;
  estado: string;
  card: PlayerCardData | null;
  /**
   * Lo que la familia ve en su carta cuando no coincide con `card`: ahí se suma
   * el bonus de MEN por asistir. null si ambos ven lo mismo.
   */
  cartaFamilia: { ovr: number; men: number; bonusMen: number } | null;
  historial: { fecha: string; ovr: number; nivel: string }[];
  /** Evolución de stats para el gráfico (una evaluación real por punto). */
  evolucion: EvolucionPunto[];
  /** Historia de la carta: una mini-carta con el snapshot de cada evaluación. */
  historiaCarta: HistoriaCartaItemDTO[];
  /** Solo si hay cuotas vencidas; nunca el monto (frontera de acceso del DT a cobranza). */
  enMora: boolean;
  /**
   * Subconjunto de la ficha médica que el DT necesita en cancha: contacto de
   * emergencia y alergias/apto médico, nunca documento ni EPS (frontera de
   * acceso del DT — HABEAS-DATA.md). Alergias y apto médico son datos de
   * salud: solo viajan si la familia los autorizó. El contacto de
   * emergencia no es dato de salud, así que no depende de ese consentimiento.
   */
  fichaEmergencia: {
    contactoEmergenciaNombre: string | null;
    contactoEmergenciaTelefono: string | null;
    contactoEmergenciaParentesco: string | null;
    autorizaTraslado: boolean;
    alergias: string | null;
    aptoMedicoVence: string | null;
  };
}

export async function obtenerDetalleJugadorDt(
  ctx: AuthContext,
  jugadorId: string,
): Promise<DetalleJugadorDTO> {
  const { escuelaId, categoriaIds } = await categoriasDelDt(ctx);
  const jugador = await obtenerJugador(escuelaId, jugadorId);
  if (!esJugadorDelDt(jugador, categoriaIds)) {
    throw new NotFoundError("Jugador no encontrado.");
  }
  const [evaluaciones, enMora, paramMen] = await Promise.all([
    listarEvaluacionesJugador(escuelaId, jugadorId),
    estaEnMora(escuelaId, jugadorId),
    obtenerParametroGlobal("PESO_MEN_EN_OVR"),
  ]);
  const stats = jugador.stats[0] ?? null;
  const familia =
    stats &&
    cartaConBonusMen(
      stats,
      jugador.posicion as Posicion,
      paramMen?.valor ?? PESO_MEN_DEFECTO,
      jugador.menBonus,
    );
  const conStats = evaluaciones.filter((e) => e.statsCalculados);
  const evolucion: EvolucionPunto[] = conStats.map((e) => {
    const s = e.statsCalculados!;
    return {
      fecha: e.fecha.toISOString(),
      ovr: s.ovr,
      rit: s.rit,
      tir: s.tir,
      pas: s.pas,
      reg: s.reg,
      def: s.def,
      fis: s.fis,
      men: s.men,
    };
  });

  return {
    id: jugador.id,
    nombre: jugador.nombre,
    apellido: jugador.apellido,
    posicion: jugador.posicion as Posicion,
    dorsal: jugador.dorsal,
    genero: aGenero(jugador.genero),
    pieHabil: aPieHabil(jugador.pieHabil),
    retrato: {
      fotoUrl: fotoCartaUrl(jugador),
      avatarConfig: parseAvatarConfig(jugador.avatarConfig),
    },
    categoriaNombre: jugador.categoria.nombre,
    estado: jugador.estado,
    card: stats ? aPlayerCardData(jugador, stats, fotoCartaUrl(jugador)) : null,
    cartaFamilia:
      stats && familia && (familia.men !== stats.men || familia.ovr !== stats.ovr)
        ? { ...familia, bonusMen: familia.men - stats.men }
        : null,
    historial: conStats.map((e) => ({
      fecha: e.fecha.toISOString(),
      ovr: e.statsCalculados!.ovr,
      nivel: e.statsCalculados!.nivel,
    })),
    evolucion,
    historiaCarta: aHistoriaCarta(evaluaciones, jugador, fotoCartaUrl(jugador)),
    enMora,
    fichaEmergencia: {
      contactoEmergenciaNombre: jugador.contactoEmergenciaNombre,
      contactoEmergenciaTelefono: jugador.contactoEmergenciaTelefono,
      contactoEmergenciaParentesco: jugador.contactoEmergenciaParentesco,
      autorizaTraslado: jugador.autorizaTraslado,
      alergias: saludAutorizada(jugador) ? jugador.alergias : null,
      aptoMedicoVence: saludAutorizada(jugador)
        ? (jugador.aptoMedicoVence?.toISOString() ?? null)
        : null,
    },
  };
}
