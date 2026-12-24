import path from "node:path";
import { defineConfig, devices } from "@playwright/test";
import { urlDelCluster } from "./scripts/db-local/cluster";
import { resolverUrlDePruebas, urlConSchema } from "./scripts/db-local/url";

const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;

// Las pruebas van SIEMPRE a una base de este equipo (la local, o la que diga
// E2E_DATABASE_URL), nunca a la de `.env`, que puede ser la real. Se escribe en
// `process.env` para que `globalSetup`, los specs y el servidor hereden lo mismo;
// Next, Prisma y dotenv no pisan una variable que ya existe.
const urlE2E = urlConSchema(resolverUrlDePruebas(process.env, urlDelCluster), "e2e");
process.env.DATABASE_URL = urlE2E;
process.env.DIRECT_URL = urlE2E;

export default defineConfig({
  testDir: "./tests/e2e",
  // Base recreada antes de cada corrida: estado determinista, sin arrastre.
  globalSetup: "./tests/e2e/global-setup.ts",
  // Las pruebas comparten la base de E2E: se ejecutan en serie para evitar carreras.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [["list"]],
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
  ],
  // Se ejecuta contra un build de producción (rutas precompiladas): mucho más
  // rápido y estable que el dev server (que compila on-demand).
  webServer: {
    // Las migraciones van antes del build: hay rutas (`sitemap.xml`) que consultan
    // la base al prerenderizar, y una base recién creada no tiene tablas.
    command: `npx prisma migrate deploy && npm run build && npm run start:e2e`,
    url: BASE_URL,
    // NO se reutiliza un server previo: `globalSetup` recrea el schema `e2e`, y
    // un proceso que quedó vivo mantiene conexiones a tablas ya dropeadas. El
    // server debe arrancar SIEMPRE después del reset.
    reuseExistingServer: false,
    // En CI se muestra la salida del build: sin ella, un build roto solo dice que el
    // servidor no arrancó.
    stdout: process.env.CI ? "pipe" : "ignore",
    timeout: 240_000,
    env: {
      // El E2E no debe enviar correos reales: sin RESEND_API_KEY, Resend cae a
      // modo consola. Evita inundar la casilla de EMAIL_DEV_TO en cada corrida
      // y quita la latencia de red variable que desestabilizaba los flujos.
      RESEND_API_KEY: "",
      // Sin Upstash, `rateLimit` cae al contador en memoria, que muere con el
      // proceso. Es OBLIGATORIO acá: el rate limit de Upstash es distribuido y
      // PERSISTENTE, así que sobrevive al reinicio del server y al reset del
      // schema. Compartido entre corridas, agotaba el límite de altas por IP y
      // el registro del spec 02 empezaba a fallar sin motivo aparente.
      UPSTASH_REDIS_REST_URL: "",
      UPSTASH_REDIS_REST_TOKEN: "",
      DATABASE_URL: urlE2E,
      DIRECT_URL: urlE2E,
      // Ni el bucket real: los archivos van al disco local.
      SUPABASE_URL: "",
      SUPABASE_SERVICE_ROLE_KEY: "",
      SUPABASE_SECRET_KEY: "",
      ALMACENAMIENTO_LOCAL_DIR: path.resolve("scratch", "e2e-uploads"),
    },
  },
});
