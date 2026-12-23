/**
 * Lectura de parámetros de la URL (PURO). Los escribe cualquiera a mano, así que
 * nada de lo que llega se da por válido.
 */

type Parametro = string | string[] | undefined;

/** Tope de página: evita un `skip` que la base no pueda representar. */
export const PAGINA_MAXIMA = 100_000;

/** Tamaños de página que ofrece el selector de los listados. */
export const TAMANOS_PAGINA = ["10", "50", "100"] as const;

/** Entero entre 1 y `maximo`; si no es un número, `porDefecto`. */
export function enteroPositivo(
  valor: Parametro,
  porDefecto = 1,
  maximo = PAGINA_MAXIMA,
): number {
  const n = Number.parseInt(String(valor ?? ""), 10);
  if (Number.isNaN(n)) return porDefecto;
  return Math.min(maximo, Math.max(1, n));
}

/** El valor, si es una de las opciones conocidas; si no, `undefined` (sin filtro). */
export function opcionValida<T extends string>(
  valor: Parametro,
  opciones: readonly T[],
): T | undefined {
  return opciones.find((o) => o === valor);
}
