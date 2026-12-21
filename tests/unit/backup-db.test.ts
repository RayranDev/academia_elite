import { describe, it, expect } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  MODELOS,
  escribirRespaldo,
  leerTablas,
  sqlDeRestauracion,
} from "../../scripts/backup-modelos";

/** Guardián: un modelo que no entra en el respaldo es un dato que se pierde. */
const leer = (ruta: string) => readFileSync(path.join(process.cwd(), ruta), "utf8");
const delSchema = [...leer("prisma/schema.prisma").matchAll(/^model (\w+)/gm)].map((m) => m[1]);

/** Una base de mentira con las tablas y filas que se le indiquen. */
function baseCon(tablas: Record<string, string[]>) {
  const consultas: string[] = [];
  return {
    consultas,
    consultar: async (sql: string) => {
      consultas.push(sql);
      if (sql.includes("information_schema")) {
        return { rows: Object.keys(tablas).map((t) => ({ table_name: t })) };
      }
      const tabla = sql.match(/FROM "\w+"\."(\w+)"/)![1];
      return { rows: tablas[tabla].map((fila) => ({ fila })) };
    },
  };
}

describe("respaldo de la base", () => {
  it("cubre todos los modelos del schema, sin excepción", () => {
    expect(delSchema.length).toBeGreaterThan(40);
    expect([...MODELOS].sort()).toEqual([...delSchema].sort());
  });

  it("el script recorre esa lista y no otra escrita a mano", () => {
    const script = leer("scripts/backup-db.ts");
    expect(script).toContain('from "./backup-modelos"');
    expect(script).not.toMatch(/const MODELOS/);
  });

  it("los nombres de las tablas son los de los modelos (sin @@map)", () => {
    expect(leer("prisma/schema.prisma")).not.toContain("@@map");
  });

  it("el script escribe los archivos con esa función, no por su cuenta", () => {
    expect(leer("scripts/backup-db.ts")).toContain("escribirRespaldo(");
    expect(leer("scripts/backup-db.ts")).not.toContain("writeFileSync");
  });

  it("solo lee: corre dentro de una transacción de solo lectura", () => {
    expect(leer("scripts/backup-db.ts")).toContain("READ ONLY");
  });
});

describe("leer las tablas", () => {
  it("guarda cada fila tal como la entrega la base, sin reinterpretarla", async () => {
    const fila = '{"id":"a","creado":"2026-12-21T10:00:00","monto":1234567890123.45}';
    const base = baseCon({ User: [fila] });
    const [tabla] = await leerTablas(base.consultar, "public", ["User"]);
    expect(tabla).toEqual({ modelo: "User", filas: [fila] });
  });

  it("sirve ANTES de publicar: una tabla que aún no existe se informa, no rompe", async () => {
    const base = baseCon({ User: [] });
    const tablas = await leerTablas(base.consultar, "public", ["User", "LesionJugador"]);
    expect(tablas).toEqual([
      { modelo: "User", filas: [] },
      { modelo: "LesionJugador", filas: null },
    ]);
  });

  it("si no aparece ninguna tabla, falla: se está mirando otra base o schema", async () => {
    const base = baseCon({});
    await expect(leerTablas(base.consultar, "public", ["User"])).rejects.toThrow("ninguna tabla");
  });
});

describe("escribir el respaldo", () => {
  const usuarios = [
    '{"id":"a","email":"a@x.co","bloqueado":false}',
    '{"id":"b","email":"b@x.co","bloqueado":true}',
  ];

  function escribir() {
    const dir = mkdtempSync(path.join(os.tmpdir(), "respaldo-test-"));
    const manifest = escribirRespaldo(
      dir,
      [
        { modelo: "User", filas: usuarios },
        { modelo: "Sede", filas: [] },
        { modelo: "LesionJugador", filas: null },
      ],
      { motivo: "prueba", schema: "public" },
    );
    const archivo = (nombre: string) => readFileSync(path.join(dir, nombre), "utf8");
    return { dir, manifest, archivo };
  }

  it("deja en disco las filas de cada tabla, completas", () => {
    const { dir, manifest, archivo } = escribir();
    expect(JSON.parse(archivo("User.json"))).toEqual(usuarios.map((u) => JSON.parse(u)));
    expect(JSON.parse(archivo("Sede.json"))).toEqual([]);
    expect(manifest.totalFilas).toBe(2);
    expect(manifest.tablasSinCrear).toEqual(["LesionJugador"]);
    expect(JSON.parse(archivo("_manifest.json"))).toEqual(manifest);
    rmSync(dir, { recursive: true, force: true });
  });

  it("anota las columnas que respaldó de cada tabla", () => {
    const { dir, manifest } = escribir();
    expect(manifest.tablas[0]).toMatchObject({
      modelo: "User",
      filas: 2,
      columnas: ["id", "email", "bloqueado"],
    });
    rmSync(dir, { recursive: true, force: true });
  });
});

describe("restaurar", () => {
  it("nombra solo las columnas respaldadas, así las nuevas toman su valor por defecto", () => {
    const sql = sqlDeRestauracion("public", "User", ['{"id":"a","email":"a@x.co"}']);
    expect(sql).toBe(
      'INSERT INTO "public"."User" ("id", "email") ' +
        'SELECT "id", "email" FROM json_populate_recordset(NULL::"public"."User", $1::json)',
    );
  });

  it("no acepta nombres que no sean identificadores", () => {
    expect(() => sqlDeRestauracion("public", 'User"; --', ['{"id":"a"}'])).toThrow();
    expect(() => sqlDeRestauracion("public", "User", ['{"id\\" x":"a"}'])).toThrow();
  });
});
