import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Una pantalla de carga empieza a responder antes de saber si el recurso existe, así
 * que lo que está debajo ya no puede contestar 404. Por eso solo la tienen las
 * secciones; los detalles (`notFound()`) van fuera del grupo `(secciones)`, porque un
 * recurso de otra escuela tiene que responder 404 (AGENTS.md §5).
 */
const PANELES = ["admin", "escuela", "dt", "jugador"];
const paginas = PANELES.flatMap((panel) =>
  readdirSync(path.join("src/app", panel), { recursive: true, encoding: "utf8" })
    .map((f) => `${panel}/${f.replace(/\\/g, "/")}`)
    .filter((f) => /\/(page|loading)\.tsx$/.test(f)),
);

describe("pantallas de carga", () => {
  it.each(PANELES)("el panel %s tiene la suya", (panel) => {
    expect(existsSync(`src/app/${panel}/(secciones)/loading.tsx`)).toBe(true);
  });

  it("no hay ninguna fuera de las secciones", () => {
    const sueltas = paginas.filter((f) => f.endsWith("loading.tsx") && !f.includes("/(secciones)/"));
    expect(sueltas).toEqual([]);
  });

  it("ninguna sección responde 404", () => {
    const mal = paginas.filter(
      (f) =>
        f.endsWith("page.tsx") &&
        f.includes("/(secciones)/") &&
        (/\bnotFound\(/.test(readFileSync(`src/app/${f}`, "utf8")) || f.includes("[")),
    );
    expect(mal).toEqual([]);
  });

  it("fuera de las secciones solo hay páginas que pueden responder 404", () => {
    const afuera = paginas.filter((f) => f.endsWith("page.tsx") && !f.includes("/(secciones)/"));
    const sinMotivo = afuera.filter((f) => !/\bnotFound\(/.test(readFileSync(`src/app/${f}`, "utf8")));
    expect(sinMotivo).toEqual([]);
  });
});
