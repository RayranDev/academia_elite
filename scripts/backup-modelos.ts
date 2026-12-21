/**
 * Qué respalda `backup-db.ts` y cómo lo lee. La lista sale del cliente generado
 * por Prisma, así que un modelo nuevo entra solo; `tests/unit/backup-db.test.ts`
 * la compara contra `schema.prisma`.
 *
 * Las filas se leen con SQL, no con el cliente Prisma: el respaldo se corre
 * ANTES de publicar, cuando el código ya conoce columnas y tablas que la base
 * todavía no tiene, y ahí el cliente falla (`ColumnNotFound`).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { Prisma } from "../src/generated/prisma/client";

export const MODELOS: string[] = Object.values(Prisma.ModelName);

type Consultar = (sql: string, parametros?: unknown[]) => Promise<{ rows: unknown[] }>;

/** `filas`: el JSON de cada fila tal como lo da la base; `null` si la tabla no existe aún. */
export async function leerTablas(consultar: Consultar, schema: string, modelos: string[]) {
  const { rows } = await consultar(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = $1",
    [schema],
  );
  const existentes = new Set((rows as { table_name: string }[]).map((r) => r.table_name));
  if (!modelos.some((m) => existentes.has(m))) {
    // Un respaldo vacío no puede terminar como si estuviera completo.
    throw new Error(`No se encontró ninguna tabla en el schema "${schema}": revisa la conexión.`);
  }

  const tablas: { modelo: string; filas: string[] | null }[] = [];
  for (const modelo of modelos) {
    if (!existentes.has(modelo)) {
      tablas.push({ modelo, filas: null });
      continue;
    }
    const r = await consultar(`SELECT row_to_json(t)::text AS fila FROM "${schema}"."${modelo}" t`);
    tablas.push({ modelo, filas: (r.rows as { fila: string }[]).map((f) => f.fila) });
  }
  return tablas;
}

type Tabla = { modelo: string; filas: string[] | null };

/** Las columnas tal como vienen en las filas (`row_to_json` las incluye todas). */
const columnasDe = (filas: string[]) =>
  filas.length > 0 ? Object.keys(JSON.parse(filas[0]) as object) : [];

/** Un JSON por tabla y un `_manifest.json` con lo que quedó adentro. */
export function escribirRespaldo(
  dir: string,
  tablas: Tabla[],
  datos: { motivo: string; schema: string },
) {
  mkdirSync(dir, { recursive: true });
  const resumen: { modelo: string; filas: number; bytes: number; columnas: string[] }[] = [];
  const tablasSinCrear: string[] = [];

  for (const { modelo, filas } of tablas) {
    if (!filas) {
      tablasSinCrear.push(modelo);
      continue;
    }
    const json = `[\n${filas.join(",\n")}\n]\n`;
    writeFileSync(path.join(dir, `${modelo}.json`), json, "utf8");
    resumen.push({
      modelo,
      filas: filas.length,
      bytes: Buffer.byteLength(json),
      columnas: columnasDe(filas),
    });
  }

  const manifest = {
    fecha: new Date().toISOString(),
    ...datos,
    totalFilas: resumen.reduce((total, t) => total + t.filas, 0),
    tablas: resumen,
    tablasSinCrear,
  };
  writeFileSync(path.join(dir, "_manifest.json"), JSON.stringify(manifest, null, 2), "utf8");
  return manifest;
}

/**
 * Sentencia para devolver filas respaldadas a una tabla. Nombra SOLO las columnas
 * del respaldo: las que se agregaron después toman su valor por defecto (con
 * `SELECT *` llegarían como NULL y fallan las obligatorias). Las tablas se
 * restauran de la referenciada a la que referencia (Escuela antes que User).
 */
export function sqlDeRestauracion(schema: string, modelo: string, filas: string[]): string {
  const columnas = columnasDe(filas);
  const nombres = [schema, modelo, ...columnas];
  if (columnas.length === 0 || !nombres.every((n) => /^\w+$/.test(n))) {
    throw new Error(`No se puede restaurar ${modelo}: sin filas o con nombres no válidos.`);
  }
  const lista = columnas.map((c) => `"${c}"`).join(", ");
  const tabla = `"${schema}"."${modelo}"`;
  return `INSERT INTO ${tabla} (${lista}) SELECT ${lista} FROM json_populate_recordset(NULL::${tabla}, $1::json)`;
}
