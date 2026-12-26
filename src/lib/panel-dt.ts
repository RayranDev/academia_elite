import { DIA_MS } from "@/lib/evaluacion";

/** A quién le toca evaluación en el inicio del DT (PURO). */

export interface JugadorParaEvaluar {
  id: string;
  nombre: string;
  apellido: string;
  categoriaNombre: string;
  /** Días completos desde la última evaluación; null si nunca tuvo una. */
  diasDesdeEvaluacion: number | null;
}

interface Jugador {
  id: string;
  nombre: string;
  apellido: string;
  categoriaNombre: string;
  ultimaEvaluacion: string | null;
  vencida: boolean;
}

/**
 * Sin evaluar nunca no es estar atrasado: es una carta que todavía no nació. Las vencidas
 * van de la más vieja a la más reciente, y no por apellido.
 */
export function jugadoresParaEvaluar(
  plantilla: Jugador[],
  ahora: number = Date.now(),
): { sinEvaluar: JugadorParaEvaluar[]; vencidas: JugadorParaEvaluar[] } {
  const fila = ({ id, nombre, apellido, categoriaNombre, ultimaEvaluacion }: Jugador) => ({
    id,
    nombre,
    apellido,
    categoriaNombre,
    diasDesdeEvaluacion: ultimaEvaluacion
      ? Math.floor((ahora - Date.parse(ultimaEvaluacion)) / DIA_MS)
      : null,
  });
  return {
    sinEvaluar: plantilla.filter((j) => !j.ultimaEvaluacion).map(fila),
    vencidas: plantilla
      .filter((j) => j.vencida)
      .map(fila)
      .sort((a, b) => (b.diasDesdeEvaluacion ?? 0) - (a.diasDesdeEvaluacion ?? 0)),
  };
}
