/**
 * Cálculos del informe de progreso de un jugador. Puros. El jugador se compara
 * SOLO consigo mismo: no hay promedios, rankings ni compañeros.
 */

const DIA_VALIDO = /^\d{4}-\d{2}-\d{2}$/;
const DIAS_POR_DEFECTO = 90;

function esDia(valor: string | undefined): valor is string {
  if (!valor || !DIA_VALIDO.test(valor)) return false;
  const fecha = new Date(`${valor}T00:00:00.000Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().startsWith(valor);
}

/** Rango pedido, o los últimos 90 días si falta o no es válido. */
export function rangoPedido(
  desde: string | undefined,
  hasta: string | undefined,
  hoy: string,
): { desde: string; hasta: string } {
  const fin = esDia(hasta) && hasta <= hoy ? hasta : hoy;
  if (esDia(desde) && desde <= fin) return { desde, hasta: fin };
  const inicio = new Date(`${fin}T00:00:00.000Z`);
  inicio.setUTCDate(inicio.getUTCDate() - DIAS_POR_DEFECTO);
  return { desde: inicio.toISOString().slice(0, 10), hasta: fin };
}

/**
 * Qué evaluaciones comparar: el punto de partida es la última anterior al rango
 * (o la primera dentro de él) y el final, la última hasta el cierre. Recibe las
 * evaluaciones ordenadas de más vieja a más nueva.
 */
export function elegirEvaluaciones<T extends { dia: string }>(
  evaluaciones: T[],
  desde: string,
  hasta: string,
): { inicio: T | null; fin: T | null; sinEvaluacionNueva: boolean } {
  const disponibles = evaluaciones.filter((e) => e.dia <= hasta);
  const fin = disponibles.at(-1) ?? null;
  if (!fin) return { inicio: null, fin: null, sinEvaluacionNueva: false };
  // Sin evaluación dentro del período no hay nada que comparar.
  if (fin.dia < desde) return { inicio: null, fin, sinEvaluacionNueva: true };
  const previas = disponibles.slice(0, -1);
  const inicio =
    previas.filter((e) => e.dia <= desde).at(-1) ??
    previas.find((e) => e.dia >= desde) ??
    null;
  return { inicio, fin, sinEvaluacionNueva: false };
}

export interface Comparacion {
  etiqueta: string;
  antes: number | null;
  ahora: number;
  /** `ahora - antes`, redondeado a centésimas; null sin punto de partida. */
  cambio: number | null;
  /** En las pruebas por tiempo, bajar es mejorar. */
  mejoro: boolean;
}

export function comparar(
  etiqueta: string,
  antes: number | null,
  ahora: number,
  menorEsMejor = false,
): Comparacion {
  const cambio = antes === null ? null : Math.round((ahora - antes) * 100) / 100;
  return {
    etiqueta,
    antes,
    ahora,
    cambio,
    mejoro: cambio !== null && (menorEsMejor ? cambio < 0 : cambio > 0),
  };
}

/** `-0.3` → `"−0,3"`, `5` → `"+5"`, `0` → `"Igual"`. */
export function textoCambio(cambio: number | null): string {
  if (cambio === null) return "—";
  if (cambio === 0) return "Igual";
  const valor = Math.abs(cambio).toLocaleString("es-CO", { maximumFractionDigits: 2 });
  return `${cambio > 0 ? "+" : "−"}${valor}`;
}

export function textoMedida(valor: number | null): string {
  return valor === null ? "—" : valor.toLocaleString("es-CO", { maximumFractionDigits: 2 });
}
