import type {
  BonusSumado,
  MedidasEvaluacion,
  OpcionesComputo,
  ResultadoStats,
} from "./types";
import { VERSION_FORMULA } from "./types";
import { RANGOS_POR_GRUPO } from "./ranges";
import { normalizaFisica, normalizaNota, TECHO, PISO_TECNICA } from "./normalize";
import {
  derivaStatsPorPosicion,
  PESOS_POSICION,
  type MedidasNormalizadas,
} from "./weights";
import { nivelPorOvr, UMBRALES_DEFECTO } from "./levels";
import type { StatCarta, Posicion } from "@/types";

export const PESO_MEN_DEFECTO = 0.1;
const TOPE_BONUS_DEFECTO = 3;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
function entero(v: number): number {
  return clamp(Math.round(v), PISO_TECNICA, TECHO);
}

/**
 * Recalcula el OVR a partir de los 6 stats ya calculados + un MEN distinto, sin
 * re-evaluar las medidas. Útil para reflejar el MEN "en vivo" (base + bonus de
 * la curva de desarrollo) en la carta del jugador. Función PURA.
 */
export function ovrConMen(
  stats: { rit: number; tir: number; pas: number; reg: number; def: number; fis: number },
  posicion: Posicion,
  pesoMen: number,
  men: number,
): number {
  const w = PESOS_POSICION[posicion];
  const sumaPos =
    stats.rit * w.rit +
    stats.tir * w.tir +
    stats.pas * w.pas +
    stats.reg * w.reg +
    stats.def * w.def +
    stats.fis * w.fis;
  return entero((1 - pesoMen) * sumaPos + pesoMen * men);
}

/**
 * MEN y OVR que ve la familia: lo medido en la última evaluación más el bonus
 * por asistir. El DT ve lo medido. Función PURA.
 */
export function cartaConBonusMen(
  stats: Parameters<typeof ovrConMen>[0] & { men: number },
  posicion: Posicion,
  pesoMen: number,
  menBonus: number,
): { men: number; ovr: number } {
  const men = Math.min(TECHO, stats.men + Math.round(menBonus));
  return { men, ovr: ovrConMen(stats, posicion, pesoMen, men) };
}

/**
 * Calcula los stats de carta a partir de medidas crudas. Función PURA:
 * mismas entradas → mismas salidas, sin Prisma ni efectos. (Motor v1.1.)
 */
export function computeStats(
  medidas: MedidasEvaluacion,
  opts: OpcionesComputo,
): ResultadoStats {
  const rangos = opts.rangos ?? (opts.grupoEdad ? RANGOS_POR_GRUPO[opts.grupoEdad] : undefined);
  if (!rangos) throw new Error("computeStats: falta `rangos` o `grupoEdad`.");
  const pesoMen = opts.pesoMenEnOvr ?? PESO_MEN_DEFECTO;
  const tope = opts.topeBonus ?? TOPE_BONUS_DEFECTO;
  const umbrales = opts.umbrales ?? UMBRALES_DEFECTO;

  // 1) Normalización
  const norm: MedidasNormalizadas = {
    vel: normalizaFisica(medidas.sprint30mSeg, rangos.sprint30mSeg),
    pot: normalizaFisica(medidas.saltoVerticalCm, rangos.saltoVerticalCm),
    agi: normalizaFisica(medidas.agilidadIllinoisSeg, rangos.agilidadIllinoisSeg),
    res: normalizaFisica(medidas.resistenciaYoyoNivel, rangos.resistenciaYoyoNivel),
    ctrl: normalizaNota(medidas.controlBalon),
    pasT: normalizaNota(medidas.pase),
    tirT: normalizaNota(medidas.tiro),
    regT: normalizaNota(medidas.regate),
  };

  // 2) Stats base derivados (enteros 1-99). El portero usa su propia derivación:
  // las cuatro notas técnicas son otras cosas para él (ver `medidas-tecnicas.ts`).
  const base = derivaStatsPorPosicion(norm, opts.posicion);
  const stats: Record<Lowercase<StatCarta>, number> = {
    rit: entero(base.rit),
    tir: entero(base.tir),
    pas: entero(base.pas),
    reg: entero(base.reg),
    def: entero(base.def),
    fis: entero(base.fis),
  };

  // 3) MEN = promedio de las 4 dimensiones de mentalidad
  let men = entero(
    (normalizaNota(medidas.actitud) +
      normalizaNota(medidas.concentracion) +
      normalizaNota(medidas.trabajoEquipo) +
      normalizaNota(medidas.resiliencia)) /
      4,
  );

  // 4) Bonus de logros (tope acumulado). Se aplica antes del OVR.
  let bonusAplicado = 0;
  const bonusDetalle: BonusSumado[] = [];
  for (const b of opts.bonus ?? []) {
    if (bonusAplicado >= tope) break;
    const disponible = tope - bonusAplicado;
    const aplicar = Math.min(b.valor, disponible);
    if (aplicar <= 0) continue;
    let sumado: number;
    if (b.stat === "MEN") {
      const antes = men;
      men = clamp(men + aplicar, PISO_TECNICA, TECHO);
      sumado = men - antes;
    } else {
      const k = b.stat.toLowerCase() as Lowercase<StatCarta>;
      const antes = stats[k];
      stats[k] = clamp(antes + aplicar, PISO_TECNICA, TECHO);
      sumado = stats[k] - antes;
    }
    bonusAplicado += aplicar;
    bonusDetalle.push({ ...b, valor: aplicar, sumado });
  }

  // 5) OVR = (1 - pesoMen) × (suma ponderada por posición) + pesoMen × MEN
  const w = PESOS_POSICION[opts.posicion];
  const sumaPos =
    stats.rit * w.rit +
    stats.tir * w.tir +
    stats.pas * w.pas +
    stats.reg * w.reg +
    stats.def * w.def +
    stats.fis * w.fis;
  const ovr = entero((1 - pesoMen) * sumaPos + pesoMen * men);

  return {
    ...stats,
    men,
    ovr,
    nivel: nivelPorOvr(ovr, umbrales),
    bonusAplicado,
    bonusDetalle,
    versionFormula: VERSION_FORMULA,
    reglas: {
      posicion: opts.posicion,
      rangos,
      pesoMenEnOvr: pesoMen,
      topeBonus: tope,
      umbrales,
    },
  };
}
