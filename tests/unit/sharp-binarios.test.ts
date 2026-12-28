/**
 * `package.json` fija los binarios de sharp para el servidor (linux-x64) para que
 * queden en el lockfile. Cada plataforma de desarrollo recibe los suyos por las
 * dependencias opcionales de sharp; lo que no puede pasar es que las versiones se
 * separen al actualizar sharp.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const leer = (ruta: string) => JSON.parse(readFileSync(ruta, "utf8"));

describe("binarios de sharp para el servidor", () => {
  it("coinciden con los que pide la versión instalada de sharp", () => {
    const fijados: Record<string, string> = leer("package.json").optionalDependencies;
    const deSharp: Record<string, string> =
      leer("node_modules/sharp/package.json").optionalDependencies;
    for (const [nombre, version] of Object.entries(fijados)) {
      expect({ nombre, version }).toEqual({ nombre, version: deSharp[nombre] });
    }
  });
});
