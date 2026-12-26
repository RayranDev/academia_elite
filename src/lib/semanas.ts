import { DIA_MS } from "@/lib/evaluacion";
import { diaEscuelaDe, rangoDelDiaEscuela } from "@/lib/fecha-calendario";

/** Semanas de los gráficos de inicio (PURO): la mitad reciente se compara con la anterior. */
export const SEMANAS_ACTIVIDAD = 8;

export interface SemanaActividad {
  /** Primer día de la semana, `YYYY-MM-DD`. */
  desde: string;
  total: number;
}

/** Desde cuándo hacen falta datos para llenar las semanas del gráfico. */
export function inicioDeActividad(ahora: Date = new Date()): Date {
  return new Date(finDeHoy(ahora) - SEMANAS_ACTIVIDAD * 7 * DIA_MS);
}

function finDeHoy(ahora: Date): number {
  return rangoDelDiaEscuela(ahora).hasta.getTime() + 1;
}

/**
 * Suma cantidades en semanas de siete días completos que terminan hoy. No son semanas
 * de lunes a domingo: la que está en curso siempre parecería una caída.
 */
export function sumarPorSemana(
  hechos: { fecha: Date; cantidad: number }[],
  ahora: Date = new Date(),
): SemanaActividad[] {
  const inicio = inicioDeActividad(ahora).getTime();
  const semanas = Array.from({ length: SEMANAS_ACTIVIDAD }, (_, i) => ({
    desde: diaEscuelaDe(new Date(inicio + i * 7 * DIA_MS)),
    total: 0,
  }));
  for (const { fecha, cantidad } of hechos) {
    const semana = semanas[Math.floor((fecha.getTime() - inicio) / (7 * DIA_MS))];
    if (semana) semana.total += cantidad;
  }
  return semanas;
}

/** Cuántos instantes caen en cada semana. */
export function semanasDeActividad(fechas: Date[], ahora: Date = new Date()): SemanaActividad[] {
  return sumarPorSemana(fechas.map((fecha) => ({ fecha, cantidad: 1 })), ahora);
}

/** Total de la mitad reciente y de la anterior. */
export function compararMitades(semanas: SemanaActividad[]): { reciente: number; anterior: number } {
  const mitad = semanas.length / 2;
  const sumar = (s: SemanaActividad[]) => s.reduce((total, x) => total + x.total, 0);
  return { reciente: sumar(semanas.slice(mitad)), anterior: sumar(semanas.slice(0, mitad)) };
}
