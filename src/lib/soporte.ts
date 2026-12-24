/** Lo que dura una sesión de soporte. Pasado ese tiempo hay que abrir otra. */
export const MINUTOS_SOPORTE = 60;
const DURACION_MS = MINUTOS_SOPORTE * 60_000;

/** Una sesión iniciada antes de este instante ya venció. */
export function inicioMinimoSoporte(ahora: Date = new Date()): Date {
  return new Date(ahora.getTime() - DURACION_MS);
}

export function venceSoporte(iniciadaEn: Date): Date {
  return new Date(iniciadaEn.getTime() + DURACION_MS);
}
