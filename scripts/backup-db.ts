import "dotenv/config";
import * as os from "node:os";
import * as path from "node:path";
import { Client } from "pg";
import { opcionesPgDesdeUrl } from "../src/lib/db-schema";
import { MODELOS, escribirRespaldo, leerTablas } from "./backup-modelos";

/**
 * Backup lógico de TODA la base, para correr antes de publicar cambios con
 * migraciones. Un JSON por tabla. No es un pg_dump binario (no está instalado
 * en este entorno) pero alcanza para restaurar filas si algo sale mal.
 *
 * Para restaurar una tabla (`$1` = el contenido de su .json) hay que NOMBRAR las
 * columnas que trae el respaldo (`columnas` en `_manifest.json`):
 *   INSERT INTO "Tabla" ("a", "b")
 *   SELECT "a", "b" FROM json_populate_recordset(NULL::"Tabla", $1::json)
 * Con `SELECT *` las columnas agregadas después llegan como NULL y las
 * obligatorias fallan. `sqlDeRestauracion` (backup-modelos.ts) arma la sentencia.
 * Primero las tablas referenciadas (p. ej. Escuela antes que User).
 *
 * Ejecución manual (usa la conexión de `.env`; solo lee):
 *   npx tsx scripts/backup-db.ts
 *
 * IMPORTANTE: el resultado contiene datos de menores (PII real). Se escribe
 * FUERA del repo (carpeta temp del sistema), nunca se commitea. Borrar una
 * vez confirmado que las migraciones fueron estables.
 */

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) throw new Error("DIRECT_URL o DATABASE_URL requerida.");
// Respeta `?schema=` de la URL, como la app.
const schema = opcionesPgDesdeUrl(connectionString).schema ?? "public";

// Fuera del repo a propósito: carpeta temp del sistema, no `prisma/` ni `scripts/`.
const OUT_BASE = process.env.BACKUP_DIR ?? path.join(os.tmpdir(), "academia-elite-backup-db");

async function main() {
  const marca = new Date().toISOString().replace(/[:.]/g, "-");
  const outDir = path.join(OUT_BASE, marca);

  const db = new Client({ connectionString });
  await db.connect();
  let tablas: Awaited<ReturnType<typeof leerTablas>>;
  try {
    // Una sola foto coherente de la base, y sin posibilidad de escribir en ella.
    await db.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    tablas = await leerTablas((sql, p) => db.query(sql, p), schema, MODELOS);
    await db.query("COMMIT");
  } finally {
    await db.end();
  }

  const manifest = escribirRespaldo(outDir, tablas, {
    motivo: "Backup previo a migraciones",
    schema,
  });

  console.log(`Backup lógico -> ${outDir}\n`);
  for (const { modelo, filas } of manifest.tablas) {
    console.log(`  • ${modelo.padEnd(22)} ${String(filas).padStart(6)} filas`);
  }
  console.log(`\n✅ Backup completo: ${manifest.totalFilas} filas en ${manifest.tablas.length} tablas.`);
  if (manifest.tablasSinCrear.length) {
    console.log(`   Aún no existen en la base (migraciones pendientes): ${manifest.tablasSinCrear.join(", ")}`);
  }
  console.log(`   Manifest: ${path.join(outDir, "_manifest.json")}`);
}

main().catch((e) => {
  console.error("❌ Backup falló:", e);
  process.exit(1);
});
