import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * «Reintentar» depende del nombre exacto de la función que Next entrega a las
 * pantallas de error. Next 16.3 la renombró y el botón dejó de responder sin que
 * fallara ni el typecheck ni el lint: el tipo de las props lo escribimos nosotros.
 */
describe("pantallas de error", () => {
  const next = readFileSync("node_modules/next/dist/client/components/error-boundary.js", "utf8");

  it.each(["src/app/error.tsx", "src/app/global-error.tsx"])(
    "%s usa una función que Next sí entrega",
    (archivo) => {
      const llamada = readFileSync(archivo, "utf8").match(/onClick=\{\(\) => (\w+)\(\)\}/);
      expect(llamada, "el botón «Reintentar» tiene que llamar a una función").not.toBeNull();
      expect(next).toContain(`${llamada![1]}: this.${llamada![1]}`);
    },
  );
});
