import type { AuthContext } from "@/lib/auth/context";
import { requireRole, assertTenant } from "@/lib/auth/guards";
import { NotFoundError } from "@/lib/errors";
import {
  listarHijos,
  obtenerJugadorHub,
} from "@/repositories/jugador.repository";
import { listarEvaluacionesJugador } from "@/repositories/evaluacion.repository";
import { listarInsignias } from "@/repositories/logro.repository";
import { noticiasDeJugador } from "@/repositories/anuncio.repository";
import { obtenerEscuela } from "@/repositories/escuela.repository";
import { obtenerParametroGlobal } from "@/repositories/parametro.repository";
import { contarAsistenciasJugador } from "@/repositories/evento.repository";
import {
  listarProximosEventosJugador,
  obtenerUltimoPartidoJugador,
  obtenerResumenPartidosJugador,
  type ProximoEventoDTO,
  type UltimoPartidoDTO,
  type ResumenPartidosDTO,
} from "@/services/evento-jugador.service";
import { aPlayerCardData, cartaInicialBronce } from "@/lib/mappers/player-card";
import { aHistoriaCarta, type HistoriaCartaItemDTO } from "@/lib/mappers/historia-carta";
import { obtenerFondo } from "@/repositories/fondo.repository";
import { parseAvatarConfig } from "@/lib/avatar/config";
import { cartaConBonusMen, PESO_MEN_DEFECTO } from "@/lib/stats-engine";
import { CURVA, proyeccionMen, type ProyeccionCurva } from "@/lib/curva";
import type {
  PlayerCardData,
  Posicion,
  AvatarConfig,
  EfectoCarta,
  EfectoParams,
  Genero,
} from "@/types";
import { aGenero } from "@/lib/mappers/genero";

export interface NoticiaDTO {
  id: string;
  titulo: string;
  cuerpo: string;
  fecha: string;
}

export interface HijoRef {
  id: string;
  nombre: string;
  apellido: string;
}
export interface EvolucionPunto {
  fecha: string;
  ovr: number;
  rit: number;
  tir: number;
  pas: number;
  reg: number;
  def: number;
  fis: number;
  men: number;
}
export interface InsigniaDTO {
  codigo: string;
  nombre: string;
  descripcion: string;
  icono: string;
  obtenido: boolean;
  fecha?: string;
}
export interface BonusDTO {
  nombre: string;
  stat: string;
  valor: number;
  consumido: boolean;
  fecha: string;
}
export interface ObjetivoDTO {
  id: string;
  stat: string;
  valorMeta: number;
  valorActual: number;
  progreso: number;
  fechaLimite: string;
  estado: string;
}
export interface HubDTO {
  jugadorId: string;
  nombre: string;
  apellido: string;
  posicion: Posicion;
  categoriaNombre: string;
  estado: string;
  card: PlayerCardData | null;
  /** true si la carta es la BRONCE inicial (todavía sin ninguna evaluación). */
  sinEvaluacion: boolean;
  /** Es la primera carta evaluada que ve una familia de esta escuela. */
  estrenaEscuela: boolean;
  bonusUltima: number;
  hijos: HijoRef[];
  evolucion: EvolucionPunto[];
  /** Historia de la carta: una mini-carta con el snapshot de cada evaluación. */
  historiaCarta: HistoriaCartaItemDTO[];
  /** Proyección del OVR "si mantiene el esfuerzo": stats de la última
   * evaluación + el MEN bonus actual (asistencia+rendimiento). null si
   * todavía no hay ninguna evaluación real. NUNCA toca stats físicos/
   * técnicos — ver CURVA-DE-DESARROLLO.md §2/§7. */
  proyeccionOvr: { fecha: string; ovr: number } | null;
  insignias: InsigniaDTO[];
  bonus: BonusDTO[];
  objetivos: ObjetivoDTO[];
  foto: { tieneFoto: boolean; consentimiento: boolean };
  avatarConfig: AvatarConfig | null;
  /** Alimenta el avatar por defecto del editor de perfil (no hay foto todavía). */
  genero: Genero | null;
  proximos: ProximoEventoDTO[];
  ultimoPartido: UltimoPartidoDTO | null;
  resumenPartidos: ResumenPartidosDTO;
  // Curva de desarrollo: asistencia reciente + proyección del crecimiento de MEN.
  asistenciasCurva: { entrenos: number; partidos: number; ausencias: number };
  proyeccionCurva: ProyeccionCurva;
  noticias: NoticiaDTO[];
}


export async function obtenerHub(
  ctx: AuthContext,
  jugadorId?: string,
): Promise<HubDTO> {
  requireRole(ctx, ["JUGADOR"]);
  const hijos = await listarHijos(ctx.userId);
  if (hijos.length === 0) {
    throw new NotFoundError("No hay jugadores vinculados a tu cuenta.");
  }
  const elegido = jugadorId
    ? hijos.find((h) => h.id === jugadorId)
    : hijos[0];
  if (!elegido) throw new NotFoundError("Jugador no encontrado.");
  assertTenant(ctx, elegido.escuelaId);

  const desdeCurva = new Date(Date.now() - CURVA.VENTANA_DIAS * 24 * 60 * 60 * 1000);
  const [full, evals, catalogo, proximos, ultimoPartido, resumenPartidos, noticiasRows, escuela, paramMen, asistenciasCurva] =
    await Promise.all([
      obtenerJugadorHub(elegido.escuelaId, elegido.id),
      listarEvaluacionesJugador(elegido.escuelaId, elegido.id),
      listarInsignias(elegido.escuelaId),
      listarProximosEventosJugador(elegido.escuelaId, elegido.categoriaId, elegido.id),
      obtenerUltimoPartidoJugador(elegido.escuelaId, elegido.categoriaId),
      obtenerResumenPartidosJugador(elegido.escuelaId, elegido.id),
      noticiasDeJugador(elegido.escuelaId, elegido.categoriaId),
      obtenerEscuela(elegido.escuelaId),
      obtenerParametroGlobal("PESO_MEN_EN_OVR"),
      contarAsistenciasJugador(elegido.escuelaId, elegido.id, desdeCurva),
    ]);
  if (!full) throw new NotFoundError("Jugador no encontrado.");

  const stats = full.stats[0] ?? null;
  // `?v=<archivo>`: el nombre del archivo (UUID) cambia en cada subida, así que
  // sirve de cache-buster para que el navegador muestre la foto nueva al instante.
  const fotoUrl =
    full.consentimientoFoto && full.fotoUrl
      ? `/api/archivos/foto/${full.id}?v=${encodeURIComponent(full.fotoUrl)}`
      : null;
  const escudoUrl = escuela?.logoUrl
    ? `/api/archivos/escudo/${elegido.escuelaId}`
    : undefined;
  // Curva de desarrollo: la carta del HUB refleja el MEN "en vivo" (base medido
  // + bonus por asistencia) y el OVR que resulta. Las vistas oficiales/admin
  // siguen usando el OVR medido de StatsCalculados (comparabilidad intacta).
  const statsFamilia = stats && {
    ...stats,
    ...cartaConBonusMen(
      stats,
      full.posicion as Posicion,
      paramMen?.valor ?? PESO_MEN_DEFECTO,
      full.menBonus,
    ),
  };
  // Sin evaluación aún: en vez de dejar la carta vacía, se muestra una carta
  // BRONCE inicial con datos base, para que el jugador ya vea "su" carta.
  const card = statsFamilia
    ? aPlayerCardData(full, statsFamilia, fotoUrl, escudoUrl)
    : cartaInicialBronce(full, fotoUrl, escudoUrl);
  const sinEvaluacion = !stats;
  // Fondo desbloqueado y equipado por el jugador (detrás del retrato). El marco
  // Héroe (morado) solo se activa si el fondo equipado es el especial "LEYENDA".
  if (card && elegido.fondoEquipadoId) {
    const fondo = await obtenerFondo(elegido.fondoEquipadoId);
    card.fondoEstilo = fondo?.estilo ?? null;
    card.fondoTexto = fondo?.colorTexto ?? null;
    card.fondoEfecto = (fondo?.efecto as EfectoCarta) ?? null;
    card.fondoEfectoParams = (fondo?.efectoParams as EfectoParams | null) ?? null;
    card.heroeEquipado = fondo?.codigo === "LEYENDA";
  }

  const proyeccionCurva = proyeccionMen(asistenciasCurva);
  // Línea punteada del hub (CURVA-DE-DESARROLLO.md §6): "hasta dónde llega
  // el OVR si mantiene el esfuerzo" es exactamente el OVR de su carta — los
  // stats duros de la última evaluación, sin tocar, + el MEN bonus actual.
  // null si todavía no hay evaluación real (nada que proyectar).
  const proyeccionOvr: HubDTO["proyeccionOvr"] = statsFamilia && {
    fecha: new Date().toISOString(),
    ovr: statsFamilia.ovr,
  };

  const evolucion: EvolucionPunto[] = evals
    .filter((e) => e.statsCalculados)
    .map((e) => {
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

  const valorStat = (stat: string): number => {
    if (!stats) return 0;
    const mapa: Record<string, number> = {
      RIT: stats.rit,
      TIR: stats.tir,
      PAS: stats.pas,
      REG: stats.reg,
      DEF: stats.def,
      FIS: stats.fis,
      MEN: stats.men,
      OVR: stats.ovr,
    };
    return mapa[stat] ?? 0;
  };

  const objetivos: ObjetivoDTO[] = full.objetivos.map((o) => {
    const actual = valorStat(o.stat);
    const progreso = Math.min(
      100,
      Math.max(0, Math.round((actual / o.valorMeta) * 100)),
    );
    return {
      id: o.id,
      stat: o.stat,
      valorMeta: o.valorMeta,
      valorActual: actual,
      progreso,
      fechaLimite: o.fechaLimite.toISOString(),
      estado: o.estado,
    };
  });

  const insignias: InsigniaDTO[] = catalogo.map((l) => {
    const lj = full.logros.find((x) => x.logroId === l.id);
    return {
      codigo: l.codigo,
      nombre: l.nombre,
      descripcion: l.descripcion,
      icono: l.icono,
      obtenido: !!lj,
      fecha: lj ? lj.otorgadoEn.toISOString() : undefined,
    };
  });

  const bonus: BonusDTO[] = full.logros
    .filter((lj) => lj.logro.tipo === "BONUS")
    .map((lj) => ({
      nombre: lj.logro.nombre,
      stat: lj.logro.statBonus ?? "",
      valor: lj.logro.valorBonus ?? 0,
      consumido: lj.bonusConsumido,
      fecha: lj.otorgadoEn.toISOString(),
    }));

  return {
    jugadorId: full.id,
    nombre: full.nombre,
    apellido: full.apellido,
    posicion: full.posicion as Posicion,
    categoriaNombre: full.categoria.nombre,
    estado: full.estado,
    card,
    sinEvaluacion,
    estrenaEscuela: !sinEvaluacion && !!escuela && !escuela.primeraCartaVistaEn,
    bonusUltima: stats?.bonusAplicado ?? 0,
    hijos: hijos.map((h) => ({
      id: h.id,
      nombre: h.nombre,
      apellido: h.apellido,
    })),
    evolucion,
    historiaCarta: aHistoriaCarta(evals, full, fotoUrl, escudoUrl),
    proyeccionOvr,
    insignias,
    bonus,
    objetivos,
    foto: {
      tieneFoto: !!full.fotoUrl,
      consentimiento: full.consentimientoFoto,
    },
    avatarConfig: parseAvatarConfig(full.avatarConfig),
    genero: aGenero(full.genero),
    proximos,
    ultimoPartido,
    resumenPartidos,
    asistenciasCurva,
    proyeccionCurva,
    noticias: noticiasRows.map((n) => ({
      id: n.id,
      titulo: n.titulo,
      cuerpo: n.cuerpo,
      fecha: n.createdAt.toISOString(),
    })),
  };
}
