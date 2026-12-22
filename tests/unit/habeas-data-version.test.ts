import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { TERMINOS_VERSION } from "@/lib/legal";

// El documento y la app tienen que hablar de la misma versión de la Política.
describe("HABEAS-DATA.md", () => {
  it("su encabezado declara la versión vigente", () => {
    const texto = readFileSync(path.join(process.cwd(), "docs", "HABEAS-DATA.md"), "utf8");
    expect(texto.match(/\*\*Versión:\*\*\s*([\d.]+)/)?.[1]).toBe(TERMINOS_VERSION);
  });
});
