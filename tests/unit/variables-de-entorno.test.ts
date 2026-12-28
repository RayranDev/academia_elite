/**
 * Toda variable de entorno que lee la aplicación está documentada en
 * `docs/VARIABLES-DE-ENTORNO.md`: una sin documentar es una que nadie configura.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const carpetas = ["src", "scripts", "prisma"];
const sueltos = ["prisma.config.ts", "next.config.ts", "playwright.config.ts"];

const archivos = [
  ...carpetas.flatMap((carpeta) =>
    readdirSync(carpeta, { recursive: true, encoding: "utf8" })
      .filter((a) => /\.(ts|tsx|mjs|js)$/.test(a) && !a.includes("generated"))
      .map((a) => join(carpeta, a)),
  ),
  ...sueltos,
];

const leidas = new Set(
  archivos.flatMap((archivo) =>
    [
      ...readFileSync(archivo, "utf8").matchAll(
        /process\.env\.([A-Z][A-Z0-9_]+)|process\.env\[["']([A-Z][A-Z0-9_]+)["']\]|\benv\(["']([A-Z][A-Z0-9_]+)["']\)/g,
      ),
    ].map((m) => m[1] ?? m[2] ?? m[3]),
  ),
);

describe("variables de entorno", () => {
  it("cada una que lee el código está en la guía", () => {
    const guia = readFileSync("docs/VARIABLES-DE-ENTORNO.md", "utf8");
    expect(leidas.size).toBeGreaterThan(20);
    expect([...leidas].filter((v) => !guia.includes(`\`${v}\``))).toEqual([]);
  });
});
