import { execSync } from "node:child_process";
import { Client } from "pg";
import { exigirBaseLocal, urlConSchema } from "../../scripts/db-local/url";

/**
 * Prepara una base AISLADA para los E2E antes de cada corrida.
 *
 * Por qué: la suite corría contra el mismo schema `public` que se usa a mano.
 * Eso la hacía mentir de dos formas — los datos sembrados podían quedar
 * modificados por el uso manual, y cada corrida acumulaba eventos que
 * desestabilizaban a los specs siguientes. Un gate que falla al azar no es un
 * gate.
 *
 * Cómo: los E2E viven en el schema `e2e` de una base de ESTE equipo
 * (`scripts/db-local`, o `E2E_DATABASE_URL`). La configuración de Playwright ya
 * dejó esa URL en el entorno; acá se vuelve a comprobar antes de borrar nada.
 *
 * OJO: `?schema=` en la URL lo lee la CLI de Prisma (migrate) pero NO el
 * adapter de `pg`. La app y el seed lo respetan vía `opcionesPgDesdeUrl`
 * (`src/lib/db-schema.ts`); sin eso escribían en `public` y borraban los datos
 * reales en cada corrida, con el schema `e2e` vacío.
 *
 * SEGURIDAD: el reset se hace con `DROP SCHEMA "e2e"` explícito y NUNCA con
 * `prisma migrate reset`, que apunta al schema por defecto.
 */
const SCHEMA = "e2e";

export default async function globalSetup(): Promise<void> {
  const url = urlConSchema(exigirBaseLocal(process.env.DATABASE_URL), SCHEMA);
  const directa = urlConSchema(exigirBaseLocal(process.env.DIRECT_URL), SCHEMA);

  // 1) Recrear SOLO el schema de pruebas. Explícito: no puede tocar `public`.
  const client = new Client({ connectionString: directa });
  await client.connect();
  try {
    await client.query(`DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE`);
    await client.query(`CREATE SCHEMA "${SCHEMA}"`);
  } finally {
    await client.end();
  }

  // 2) Migrar y sembrar dentro de ese schema.
  const env = { ...process.env, DATABASE_URL: url, DIRECT_URL: directa };
  execSync("npx prisma migrate deploy", { env, stdio: "inherit" });
  execSync("npx prisma db seed", { env, stdio: "inherit" });
}
