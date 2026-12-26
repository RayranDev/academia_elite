import { DIA_MS } from "@/lib/evaluacion";

/**
 * Los primeros pasos de una escuela nueva (PURO): de la cuenta vacía a la primera
 * familia que ve una carta. Los usan la guía del inicio de la escuela y la medición
 * del súper admin, para que ambos hablen de lo mismo.
 */

/** En el orden en que se necesitan: cada uno se apoya en el anterior. */
export const PASOS = [
  "CATEGORIA",
  "ENTRENADOR",
  "JUGADORES",
  "LISTA",
  "EVALUACION",
  "FAMILIA",
] as const;
export type Paso = (typeof PASOS)[number];
export type PasosHechos = Record<Paso, boolean>;

/** La meta: que la escuela vea el valor en su primera semana. */
export const DIAS_META = 7;

/** Ventana de la medición: las escuelas nuevas, no la historia completa. */
export const DIAS_MEDIDOS = 90;

/** Desde cuándo se registra la primera carta vista. Antes no hay cómo medir el final. */
export const SE_MIDE_DESDE = new Date("2026-12-25T00:00:00Z");

/** El próximo paso sin hacer; null si ya están todos. */
export function siguientePaso(hechos: PasosHechos): Paso | null {
  return PASOS.find((p) => !hechos[p]) ?? null;
}

export interface Recorrido {
  creadaEn: Date;
  hechos: PasosHechos;
  /** Cuándo ocurrió cada paso, si se sabe (la categoría no guarda fecha). */
  fechas: (Date | null)[];
}

export interface ResumenRecorridos {
  total: number;
  enMeta: number;
  despues: number;
  /** Sin terminar, pero todavía dentro de los siete días. */
  enCurso: number;
  /** Sin terminar y con los siete días cumplidos. */
  trabadas: number;
  /** Cuántas escuelas sin terminar tienen cada paso como el próximo. */
  pendientes: Record<Paso, number>;
}

export function resumirRecorridos(
  recorridos: Recorrido[],
  ahora: number = Date.now(),
): ResumenRecorridos {
  const resumen: ResumenRecorridos = {
    total: recorridos.length,
    enMeta: 0,
    despues: 0,
    enCurso: 0,
    trabadas: 0,
    pendientes: { CATEGORIA: 0, ENTRENADOR: 0, JUGADORES: 0, LISTA: 0, EVALUACION: 0, FAMILIA: 0 },
  };
  for (const { creadaEn, hechos, fechas } of recorridos) {
    const limite = creadaEn.getTime() + DIAS_META * DIA_MS;
    const falta = siguientePaso(hechos);
    if (falta) {
      resumen.pendientes[falta]++;
      if (ahora <= limite) resumen.enCurso++;
      else resumen.trabadas++;
      continue;
    }
    const ultimo = Math.max(...fechas.map((f) => f?.getTime() ?? 0));
    if (ultimo <= limite) resumen.enMeta++;
    else resumen.despues++;
  }
  return resumen;
}
