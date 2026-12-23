/**
 * Localía y marcador del equipo propio (PURO). Vive en un solo lugar porque si
 * cada pantalla lo lee a su manera, el mismo partido sale ganado en una y perdido
 * en otra.
 */

/** Un partido sin el dato cuenta como local, igual que al sumar los goles en vivo. */
export function juegaDeLocal(esLocal: boolean | null | undefined): boolean {
  return esLocal !== false;
}

export interface ResultadoPartido {
  esLocal: boolean | null;
  resultadoLocal: number | null;
  resultadoVisitante: number | null;
}

/** Marcador con el equipo propio primero ("2 - 1"); `null` si falta alguno de los dos. */
export function marcadorPropio(partido: {
  esLocal: boolean | null;
  resultadoLocal: number;
  resultadoVisitante: number;
}): string;
export function marcadorPropio(partido: ResultadoPartido): string | null;
export function marcadorPropio(partido: ResultadoPartido): string | null {
  const { esLocal, resultadoLocal, resultadoVisitante } = partido;
  if (resultadoLocal === null || resultadoVisitante === null) return null;
  return juegaDeLocal(esLocal)
    ? `${resultadoLocal} - ${resultadoVisitante}`
    : `${resultadoVisitante} - ${resultadoLocal}`;
}
