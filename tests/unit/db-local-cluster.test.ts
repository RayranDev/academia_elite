/**
 * El cluster local guarda los datos de desarrollo de la persona: ningún script
 * de `scripts/db-local` puede borrarlos.
 */
import { describe, it, expect, afterEach } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { crear } from "../../scripts/db-local/cluster";

const temporales: string[] = [];
function carpetaTemporal(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "pg-local-test-"));
  temporales.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of temporales.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe.each([
  ["un cluster completo sin clave.txt", "PG_VERSION"],
  ["restos de un cluster a medias", "base.dat"],
])("con %s", (_nombre, archivo) => {
  it("no borra nada y explica qué hacer", () => {
    const dir = carpetaTemporal();
    mkdirSync(path.join(dir, "data"));
    writeFileSync(path.join(dir, "data", archivo), "18");

    expect(() => crear(dir)).toThrow(/No se borra nada[\s\S]*clave\.txt/);
    expect(existsSync(path.join(dir, "data", archivo))).toBe(true);
    expect(existsSync(path.join(dir, "clave.txt"))).toBe(false);
  });
});

describe("guardián de scripts/db-local", () => {
  const carpeta = path.join(process.cwd(), "scripts", "db-local");

  it("ningún script borra carpetas, archivos ni bases", () => {
    const prohibido = /\brm(Sync)?\s*\(|\brmdir(Sync)?\s*\(|\bunlink(Sync)?\s*\(|DROP\s+(DATABASE|SCHEMA)|--force-reset|migrate\s+reset/i;
    const culpables = readdirSync(carpeta)
      .filter((f) => f.endsWith(".ts"))
      .filter((f) => prohibido.test(readFileSync(path.join(carpeta, f), "utf8")));
    expect(culpables).toEqual([]);
  });
});
