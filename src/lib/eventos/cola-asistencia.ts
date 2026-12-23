/** Cola de marcas de asistencia sin enviar que el Modo Sesión guarda en el equipo. */
export const claveColaAsistencia = (eventoId: string) => `sesion:${eventoId}:cola`;

export const AVISO_MARCAS_DESCARTADAS =
  "El evento fue cancelado: se descartaron las marcas de asistencia sin enviar.";

/** Borra la cola guardada de un evento y devuelve cuántas marcas tenía. */
export function descartarColaGuardada(
  storage: Pick<Storage, "getItem" | "removeItem">,
  eventoId: string,
): number {
  const clave = claveColaAsistencia(eventoId);
  const crudo = storage.getItem(clave);
  if (!crudo) return 0;
  storage.removeItem(clave);
  try {
    const marcas: unknown = JSON.parse(crudo);
    return Array.isArray(marcas) ? marcas.length : 0;
  } catch {
    return 0;
  }
}
