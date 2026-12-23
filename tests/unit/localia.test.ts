import { describe, expect, it } from "vitest";
import { juegaDeLocal, marcadorPropio } from "@/lib/eventos/localia";

describe("localía del equipo propio", () => {
  it("solo es visitante cuando el partido lo dice", () => {
    expect(juegaDeLocal(false)).toBe(false);
    expect(juegaDeLocal(true)).toBe(true);
    expect(juegaDeLocal(null)).toBe(true);
    expect(juegaDeLocal(undefined)).toBe(true);
  });

  it("el marcador empieza siempre por el equipo propio", () => {
    const resultado = { resultadoLocal: 1, resultadoVisitante: 2 };
    expect(marcadorPropio({ ...resultado, esLocal: false })).toBe("2 - 1");
    expect(marcadorPropio({ ...resultado, esLocal: true })).toBe("1 - 2");
    expect(marcadorPropio({ ...resultado, esLocal: null })).toBe("1 - 2");
  });

  it("no hay marcador con un resultado a medias; un cero sí cuenta", () => {
    expect(marcadorPropio({ esLocal: true, resultadoLocal: 3, resultadoVisitante: null })).toBeNull();
    expect(marcadorPropio({ esLocal: true, resultadoLocal: null, resultadoVisitante: null })).toBeNull();
    expect(marcadorPropio({ esLocal: true, resultadoLocal: 0, resultadoVisitante: 0 })).toBe("0 - 0");
  });
});
