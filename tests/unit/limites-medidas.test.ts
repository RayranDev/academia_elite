import { describe, expect, it } from "vitest";
import { evaluacionSchema } from "@/lib/validators/evaluacion";
import { LIMITES_MEDIDAS } from "@/lib/limites-medidas";

const campos = evaluacionSchema.pick({
  sprint30mSeg: true,
  saltoVerticalCm: true,
  agilidadIllinoisSeg: true,
  resistenciaYoyoNivel: true,
});

const normales = {
  sprint30mSeg: "5.2",
  saltoVerticalCm: "30",
  agilidadIllinoisSeg: "18",
  resistenciaYoyoNivel: "9",
};

describe("límites de las pruebas físicas", () => {
  it("acepta medidas reales", () => {
    expect(campos.safeParse(normales).success).toBe(true);
  });

  it.each(Object.entries(LIMITES_MEDIDAS))(
    "%s acepta los extremos exactos y rechaza lo que se pasa",
    (campo, { min, max }) => {
      const con = (valor: number | string) =>
        campos.safeParse({ ...normales, [campo]: valor }).success;
      expect([con(min), con(max)]).toEqual([true, true]);
      expect([con(min - 0.01), con(max + 0.01), con("")]).toEqual([false, false, false]);
    },
  );

  it.each([
    ["sprint30mSeg", "0.5", "Sprint 30 m"],
    ["saltoVerticalCm", "500", "Salto vertical"],
    ["agilidadIllinoisSeg", "1", "Agilidad Illinois"],
    ["resistenciaYoyoNivel", "99", "Resistencia Yo-Yo"],
    ["sprint30mSeg", "abc", "Sprint 30 m"],
  ])("rechaza %s = %s nombrando la prueba", (campo, valor, prueba) => {
    const r = campos.safeParse({ ...normales, [campo]: valor });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toContain(prueba);
  });
});
