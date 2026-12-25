import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * React reinicia los campos de un `<form action={fn}>` cuando la acción termina, también
 * si el servidor la rechazó: la persona pierde lo que escribió. Un formulario con campos
 * se envía con `useEnvioAccion` o con `sinReiniciar` (AGENTS.md §5).
 */
const SIN_CAMPOS_QUE_PERDER = new Set([
  "logoutAction", // solo el botón de salir
  "finalizar", // solo el botón de cerrar la sesión de soporte
  "accion", // filtros por GET: es una dirección, no una acción
]);

const archivos = readdirSync("src", { recursive: true, encoding: "utf8" })
  .filter((f) => f.endsWith(".tsx"))
  .map((f) => path.join("src", f));

describe("formularios", () => {
  it("ninguno se vacía solo cuando el servidor lo rechaza", () => {
    const culpables = archivos.flatMap((archivo) => {
      const codigo = readFileSync(archivo, "utf8").replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");
      return [...codigo.matchAll(/<form\b[^>]*?\baction=\{(\w+)\}[^>]*/g)]
        .filter(([form, accion]) => !form.includes("onSubmit=") && !SIN_CAMPOS_QUE_PERDER.has(accion))
        .map(([, accion]) => `${archivo}: ${accion}`);
    });
    expect(culpables).toEqual([]);
  });
});
