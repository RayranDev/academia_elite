// Sin esto el build podría dejarla fija y contestaría el CDN en lugar del servidor.
export const dynamic = "force-dynamic";

/**
 * Dice que el servidor responde, y nada más: lo pregunta `hayConexion()` antes de un
 * refresco automático. Sin sesión a propósito: no lee la base ni devuelve datos.
 */
export function HEAD() {
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
