/**
 * Comprobación de red EN EL CLIENTE: usa `navigator` y una URL relativa.
 * Se importa solo desde Client Components.
 *
 * Va antes de un `router.refresh()` que nadie pidió: sin red, Next abandona el refresco
 * y navega con el navegador, que muestra su página de error en lugar de la pantalla que
 * el usuario tenía abierta. No se usa `experimental.useOffline` de Next: DECISIONES §131.
 */

/** Cuánto se espera la respuesta antes de dar la señal por mala. */
const ESPERA_MS = 5_000;

/**
 * Si el servidor responde ahora. Pregunta a `/api/latido` y no a un archivo estático, que
 * contestaría el CDN aunque el servidor no; ni a la página actual, que se armaría dos
 * veces y a la que Next contesta con una redirección. `navigator.onLine` solo no alcanza:
 * con señal mala sigue diciendo que sí.
 */
export async function hayConexion(): Promise<boolean> {
  if (!navigator.onLine) return false;
  try {
    const respuesta = await fetch("/api/latido", {
      method: "HEAD",
      cache: "no-store",
      signal: AbortSignal.timeout(ESPERA_MS),
    });
    return respuesta.ok;
  } catch {
    return false;
  }
}
