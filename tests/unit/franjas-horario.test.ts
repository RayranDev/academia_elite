import { describe, expect, it } from "vitest";
import { opcionesCon } from "@/lib/eventos/franjas";

describe("opciones del selector de horario", () => {
  it("suma el valor guardado, en orden, si no es una de las franjas", () => {
    expect(opcionesCon([0, 15, 30, 45], 37)).toEqual([0, 15, 30, 37, 45]);
  });

  it("no lo repite si ya es una franja", () => {
    expect(opcionesCon([0, 15, 30, 45], 15)).toEqual([0, 15, 30, 45]);
  });
});
