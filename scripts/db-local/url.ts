/**
 * De qué base leen y escriben las pruebas (e2e y `qa:entorno`).
 *
 * La base de `.env` puede ser la MISMA que usa producción, así que las pruebas
 * solo aceptan una base de ESTE equipo y nunca la toman de `DATABASE_URL` /
 * `DIRECT_URL`: sale del cluster local (`npm run db:local:iniciar`) o, en otra
 * máquina o en CI, de `E2E_DATABASE_URL`, que también debe ser local.
 *
 * Sin dependencias: lo importan la configuración de Playwright y los scripts.
 */

const HOSTS_LOCALES = new Set(["127.0.0.1", "localhost", "[::1]"]);

export function esBaseLocal(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const u = new URL(url);
    return (
      (u.protocol === "postgresql:" || u.protocol === "postgres:") &&
      HOSTS_LOCALES.has(u.hostname) &&
      // `pg` y Prisma permiten reemplazar el host por parámetro.
      !u.searchParams.has("host") &&
      !u.searchParams.has("hostaddr")
    );
  } catch {
    return false;
  }
}

/** Lanza sin repetir la URL: lleva la contraseña. */
export function exigirBaseLocal(url: string | undefined): string {
  if (esBaseLocal(url)) return url!;
  let host = "ilegible";
  try {
    const u = new URL(url ?? "");
    host = u.searchParams.get("host") ?? u.searchParams.get("hostaddr") ?? u.hostname;
  } catch {
    // Se informa como ilegible.
  }
  throw new Error(
    `Las pruebas solo corren contra una base local; esta apunta a "${host}". No se tocó nada.`,
  );
}

export function resolverUrlDePruebas(
  env: Record<string, string | undefined>,
  urlDelCluster: () => string | null,
): string {
  const url = env.E2E_DATABASE_URL?.trim() || urlDelCluster();
  if (!url) {
    throw new Error(
      "No hay base local de pruebas. Créala y arráncala con `npm run db:local:iniciar`.",
    );
  }
  return exigirBaseLocal(url);
}

/** La misma base, apuntada a un schema aislado (nunca `public`). */
export function urlConSchema(url: string, schema: string): string {
  if (!schema || schema === "public") throw new Error("Las pruebas no usan `public`.");
  const u = new URL(url);
  u.searchParams.set("schema", schema);
  return u.toString();
}
