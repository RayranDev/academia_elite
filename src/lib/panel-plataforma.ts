import { DIA_MS } from "@/lib/evaluacion";
import { diaEscuelaDe, rangoDelDiaEscuela } from "@/lib/fecha-calendario";
import type { EstadoLead } from "@/types";

/**
 * Lo que decide el inicio del súper admin (PURO): qué espera una acción suya y si las
 * escuelas están usando la plataforma.
 */

/** Semanas del gráfico: la mitad reciente se compara con la anterior. */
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
 * Agrupa instantes en semanas de siete días completos que terminan hoy. No son semanas
 * de lunes a domingo: la que está en curso siempre parecería una caída.
 */
export function semanasDeActividad(fechas: Date[], ahora: Date = new Date()): SemanaActividad[] {
  const inicio = inicioDeActividad(ahora).getTime();
  const semanas = Array.from({ length: SEMANAS_ACTIVIDAD }, (_, i) => ({
    desde: diaEscuelaDe(new Date(inicio + i * 7 * DIA_MS)),
    total: 0,
  }));
  for (const fecha of fechas) {
    const semana = semanas[Math.floor((fecha.getTime() - inicio) / (7 * DIA_MS))];
    if (semana) semana.total++;
  }
  return semanas;
}

/** Total de la mitad reciente y de la anterior. */
export function compararMitades(semanas: SemanaActividad[]): { reciente: number; anterior: number } {
  const mitad = semanas.length / 2;
  const sumar = (s: SemanaActividad[]) => s.reduce((total, x) => total + x.total, 0);
  return { reciente: sumar(semanas.slice(mitad)), anterior: sumar(semanas.slice(0, mitad)) };
}

export type Asunto = "LEAD_NUEVO" | "LEAD_PAGO" | "LEAD_RECONTACTAR" | "ESCUELA_TRABADA";

/** Lo que espera una acción del súper admin, de lo más a lo menos urgente. Sin ceros. */
export function asuntosPorAtender(
  leads: Partial<Record<EstadoLead, number>>,
  escuelasTrabadas: number,
): { asunto: Asunto; cantidad: number }[] {
  const todos: { asunto: Asunto; cantidad: number }[] = [
    { asunto: "LEAD_NUEVO", cantidad: leads.NUEVO ?? 0 },
    { asunto: "LEAD_PAGO", cantidad: leads.PENDIENTE_PAGO ?? 0 },
    { asunto: "LEAD_RECONTACTAR", cantidad: leads.RECONTACTAR ?? 0 },
    { asunto: "ESCUELA_TRABADA", cantidad: escuelasTrabadas },
  ];
  return todos.filter((a) => a.cantidad > 0);
}
