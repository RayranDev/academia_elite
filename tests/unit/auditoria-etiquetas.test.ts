import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  etiquetaAccion,
  etiquetaRol,
  tieneEtiquetaAccion,
  tieneEtiquetaEntidad,
} from "@/lib/auditoria";
import { ROLES } from "@/types";

const codigo = ["src/services", "src/repositories", "src/actions"]
  .flatMap((carpeta) =>
    readdirSync(carpeta, { recursive: true, encoding: "utf8" })
      .filter((archivo) => archivo.endsWith(".ts"))
      .map((archivo) => readFileSync(join(carpeta, archivo), "utf8")),
  )
  .join("\n");

/** Todo literal en mayúsculas en la expresión de `accion:` o en un ayudante `auditar(…)`. */
const acciones = [
  ...codigo.matchAll(/\baccion:([^;{}]{0,160}?)(?:,\s*\n|\n\s*entidad)/g),
  ...codigo.matchAll(/\b(?:auditar|auditoriaDe|rastro)\(([^;]{0,120}?)\)/g),
].flatMap((m) => [...m[1].matchAll(/"([A-Z]+(?:_[A-Z]+)+)"/g)].map((literal) => literal[1]));

const entidades = [...codigo.matchAll(/\bentidad: "([A-Z][A-Za-z]+)"/g)].map((m) => m[1]);

describe("etiquetas de la auditoría", () => {
  it("cada acción que registra el código tiene nombre visible", () => {
    expect(new Set(acciones).size).toBeGreaterThan(70);
    expect([...new Set(acciones)].filter((a) => !tieneEtiquetaAccion(a))).toEqual([]);
  });

  it("cada entidad que registra el código tiene nombre visible", () => {
    expect(new Set(entidades).size).toBeGreaterThan(15);
    expect([...new Set(entidades)].filter((e) => !tieneEtiquetaEntidad(e))).toEqual([]);
  });

  it("ningún rol se muestra como código y uno desconocido queda legible", () => {
    for (const rol of ROLES) expect(etiquetaRol(rol)).not.toBe(rol);
    expect(etiquetaAccion("ACCION_VIEJA")).toBe("Accion vieja");
  });
});
