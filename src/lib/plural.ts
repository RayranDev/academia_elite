/**
 * Concordancia de número en textos con cantidades: «1 partido», «2 partidos».
 * El cero va en plural, como en español.
 */
export function plural(cantidad: number, singular: string, varios: string): string {
  return cantidad === 1 ? singular : varios;
}

/** La cantidad con su sustantivo ya concordado. */
export function contar(cantidad: number, singular: string, varios: string): string {
  return `${cantidad} ${plural(cantidad, singular, varios)}`;
}
