/**
 * `npm run dev:local`: la app en este equipo contra una base propia, sin tocar
 * nunca Supabase. Arranca el cluster local, aplica las migraciones pendientes,
 * carga datos de demostración SOLO si la base está vacía y levanta `next dev`.
 * Lo que crees ahí se conserva entre una vez y otra.
 *
 * Los argumentos extra van a `next dev` (p. ej. `npm run dev:local -- -p 3001`).
 */
import { execSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { Client } from "pg";
import { DIR, crearBaseSiFalta, iniciar, urlDelCluster } from "./cluster";
import {
  BASE_DE_DESARROLLO,
  entornoDeDesarrollo,
  estaVacia,
  puertoPedido,
  urlDeDesarrollo,
} from "./dev-env";

const RAIZ = path.resolve(__dirname, "..", "..");

/** Secreto de sesión propio de esta máquina: no depende de `.env`. */
function secretoLocal(): string {
  const archivo = path.join(DIR, "secreto-sesion.txt");
  if (!existsSync(archivo)) {
    writeFileSync(archivo, randomBytes(32).toString("base64"), { mode: 0o600 });
  }
  return readFileSync(archivo, "utf8").trim();
}

async function contar(url: string) {
  const u = new URL(url);
  const schema = u.searchParams.get("schema")!;
  const cliente = new Client({ connectionString: url });
  await cliente.connect();
  try {
    const { rows } = await cliente.query<{
      usuarios: number;
      escuelas: number;
      jugadores: number;
    }>(
      `SELECT (SELECT count(*)::int FROM "${schema}"."User") AS usuarios,
              (SELECT count(*)::int FROM "${schema}"."Escuela") AS escuelas,
              (SELECT count(*)::int FROM "${schema}"."Jugador") AS jugadores`,
    );
    return rows[0];
  } finally {
    await cliente.end();
  }
}

async function main() {
  await iniciar();
  await crearBaseSiFalta(BASE_DE_DESARROLLO);
  const url = urlDeDesarrollo(urlDelCluster()!);
  const uploads = path.join(DIR, "uploads");
  mkdirSync(uploads, { recursive: true });
  const args = process.argv.slice(2);
  const puerto = puertoPedido(args);
  const env = entornoDeDesarrollo(process.env, url, {
    uploads,
    secreto: secretoLocal(),
    puerto,
  }) as NodeJS.ProcessEnv;
  const correr = (comando: string) => execSync(comando, { cwd: RAIZ, env, stdio: "inherit" });

  // El cliente generado y las tablas, al día con el schema de tu rama.
  correr("npx prisma generate");
  correr("npx prisma migrate deploy");

  if (estaVacia(await contar(url))) {
    console.log("\nBase vacía: cargando los datos de demostración (sintéticos)…");
    correr("npx prisma db seed");
  } else {
    console.log("\nLa base ya tiene datos: se conservan tal cual.");
  }

  console.log("\nApp local contra tu base local. No toca Supabase. Cuentas demo: docs/ACADEMIA-ELITE-DEMO.md.\n");
  // El puerto va siempre explícito: si está ocupado, Next falla en lugar de
  // mudarse a otro y dejar la sesión apuntando a la app que ya estaba abierta.
  const next = spawn(
    process.execPath,
    [require.resolve("next/dist/bin/next"), "dev", "-p", String(puerto), ...args],
    { cwd: RAIZ, env, stdio: "inherit" },
  );
  next.on("exit", (codigo) => process.exit(codigo ?? 0));
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
