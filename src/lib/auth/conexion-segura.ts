import { headers } from "next/headers";

/**
 * ¿La conexión del request es HTTPS? Decide el atributo `Secure` de las cookies
 * propias de la app. Solo mira el request y el entorno: nunca una URL configurada a
 * mano, que si queda mal puesta apagaría `Secure` en producción sin que nadie lo note.
 *
 * - Detrás de un proxy (Vercel, ngrok) manda `x-forwarded-proto`.
 * - Sin ese header, en producción se asume HTTPS salvo en localhost (para poder
 *   probar el build de producción en la máquina local).
 */
export function esConexionSegura(
  cabecera: (nombre: string) => string | null,
  entorno: string | undefined,
): boolean {
  const proto = cabecera("x-forwarded-proto");
  if (proto) return proto.split(",")[0].trim().toLowerCase() === "https";
  if (entorno !== "production") return false;
  const host = (cabecera("x-forwarded-host") ?? cabecera("host") ?? "").toLowerCase();
  return !(host.startsWith("localhost") || host.startsWith("127.0.0.1") || host.startsWith("[::1]"));
}

export async function conexionSegura(): Promise<boolean> {
  const h = await headers();
  return esConexionSegura((n) => h.get(n), process.env.NODE_ENV);
}
