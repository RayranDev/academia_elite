import { describe, it, expect } from "vitest";
import { textosEvaluacion } from "@/lib/evaluacion-textos";

describe("textosEvaluacion", () => {
  it("la primera evaluación genera la carta", () => {
    expect(textosEvaluacion(false)).toEqual({
      titulo: "¡La carta nació!",
      boton: "Guardar evaluación y generar carta",
    });
  });

  it("una re-evaluación actualiza la carta, no la hace nacer", () => {
    const t = textosEvaluacion(true);
    expect(t.titulo).toBe("¡Carta actualizada!");
    expect(t.boton).toBe("Guardar evaluación y actualizar carta");
    expect(t.titulo).not.toMatch(/nació/);
  });
});
