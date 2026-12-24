import { z } from "zod";
import type { ResultadoStats } from "@/lib/stats-engine";
import { PRUEBAS_FISICAS } from "@/lib/stats-engine";

// Qué se guarda de cada evaluación además de los puntos: las reglas con que se
// calculó la carta y los bonus que incluye. Puro: lo usan el repositorio, las
// semillas y el informe.

const rango = z.object({ min: z.number(), max: z.number(), inverso: z.boolean() });

const esquemaReglas = z.object({
  posicion: z.enum(["POR", "DEF", "MED", "DEL"]),
  rangos: z.object({
    sprint30mSeg: rango,
    saltoVerticalCm: rango,
    agilidadIllinoisSeg: rango,
    resistenciaYoyoNivel: rango,
  }),
  pesoMenEnOvr: z.number(),
  topeBonus: z.number(),
  umbrales: z.object({ plata: z.number(), oro: z.number(), heroe: z.number() }),
});

const esquemaBonus = z.array(
  z.object({
    stat: z.enum(["RIT", "TIR", "PAS", "REG", "DEF", "FIS", "MEN"]),
    valor: z.number(),
    sumado: z.number(),
    logro: z.string().optional(),
  }),
);

export type ReglasGuardadas = z.infer<typeof esquemaReglas>;
export type BonusGuardado = z.infer<typeof esquemaBonus>;

/** Las columnas de `StatsCalculados` que salen del motor, listas para guardar. */
export function columnasStats(r: ResultadoStats) {
  const reglas: ReglasGuardadas = r.reglas;
  const bonusDetalle: BonusGuardado = r.bonusDetalle;
  return {
    rit: r.rit,
    tir: r.tir,
    pas: r.pas,
    reg: r.reg,
    def: r.def,
    fis: r.fis,
    men: r.men,
    ovr: r.ovr,
    nivel: r.nivel,
    bonusAplicado: r.bonusAplicado,
    versionFormula: r.versionFormula,
    reglas,
    bonusDetalle,
  };
}

/** `null` en las evaluaciones anteriores al registro: no se sabe, no se supone. */
export function leerReglas(valor: unknown): ReglasGuardadas | null {
  return esquemaReglas.safeParse(valor).data ?? null;
}

export function leerBonus(valor: unknown): BonusGuardado | null {
  return esquemaBonus.safeParse(valor).data ?? null;
}

interface StatsConReglas {
  versionFormula: string;
  reglas: unknown;
}

/**
 * Qué cambió en el cálculo entre dos evaluaciones, en palabras. Si hay algo, los
 * puntos de una y otra no se comparan uno a uno. Los cortes de nivel no cuentan:
 * cambian el color de la carta, no sus números. Vacío también cuando falta el
 * registro de alguna de las dos.
 */
export function cambiosDeReglas(antes: StatsConReglas, ahora: StatsConReglas): string[] {
  const a = leerReglas(antes.reglas);
  const b = leerReglas(ahora.reglas);
  if (!a || !b) return [];
  const cambios: string[] = [];
  const otraTabla = PRUEBAS_FISICAS.some((p) => {
    const x = a.rangos[p];
    const y = b.rangos[p];
    return x.min !== y.min || x.max !== y.max || x.inverso !== y.inverso;
  });
  if (otraTabla) cambios.push("la tabla de las pruebas físicas");
  if (a.posicion !== b.posicion) cambios.push("la posición");
  if (a.pesoMenEnOvr !== b.pesoMenEnOvr) cambios.push("el peso de la mentalidad");
  if (antes.versionFormula !== ahora.versionFormula) cambios.push("la fórmula");
  return cambios;
}

/** "a", "a y b", "a, b y c". */
export function enumerar(partes: string[]): string {
  if (partes.length < 2) return partes.join("");
  return `${partes.slice(0, -1).join(", ")} y ${partes.at(-1)}`;
}

/**
 * "+2 en PAS y +1 en MEN", sumando por atributo solo lo que de verdad subió (con
 * el atributo en 99 un bonus se gasta sin sumar). Sin detalle guardado queda el
 * total. `null` si los logros no movieron la carta.
 */
export function textoBonus(detalle: BonusGuardado | null, total: number): string | null {
  if (!detalle) return total > 0 ? `+${total}` : null;
  const porStat = new Map<string, number>();
  for (const b of detalle) porStat.set(b.stat, (porStat.get(b.stat) ?? 0) + b.sumado);
  const partes = [...porStat].filter(([, n]) => n > 0).map(([stat, n]) => `+${n} en ${stat}`);
  return partes.length > 0 ? enumerar(partes) : null;
}
