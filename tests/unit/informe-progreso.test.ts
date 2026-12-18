import { describe, expect, it } from "vitest";
import {
  comparar,
  elegirEvaluaciones,
  rangoPedido,
  textoCambio,
} from "@/lib/informe-progreso";

const HOY = "2026-12-17";

describe("rangoPedido", () => {
  it("sin fechas toma los últimos 90 días", () => {
    expect(rangoPedido(undefined, undefined, HOY)).toEqual({
      desde: "2026-09-18",
      hasta: HOY,
    });
  });

  it("respeta un rango válido", () => {
    expect(rangoPedido("2026-01-01", "2026-03-31", HOY)).toEqual({
      desde: "2026-01-01",
      hasta: "2026-03-31",
    });
  });

  it("descarta fechas inventadas, futuras o al revés", () => {
    expect(rangoPedido("2026-02-31", "ayer", HOY).hasta).toBe(HOY);
    expect(rangoPedido(undefined, "2030-01-01", HOY).hasta).toBe(HOY);
    expect(rangoPedido("2026-06-01", "2026-03-31", HOY)).toEqual({
      desde: "2025-12-31",
      hasta: "2026-03-31",
    });
  });
});

describe("elegirEvaluaciones", () => {
  const ene = { dia: "2026-01-10" };
  const abr = { dia: "2026-04-10" };
  const jul = { dia: "2026-07-10" };
  const todas = [ene, abr, jul];

  it("parte de la última anterior al período y llega a la última del período", () => {
    expect(elegirEvaluaciones(todas, "2026-05-01", "2026-12-31")).toEqual({
      inicio: abr,
      fin: jul,
      sinEvaluacionNueva: false,
    });
  });

  it("sin evaluación previa parte de la primera del período", () => {
    expect(elegirEvaluaciones(todas, "2026-01-01", "2026-05-01")).toEqual({
      inicio: ene,
      fin: abr,
      sinEvaluacionNueva: false,
    });
  });

  it("ignora las posteriores al cierre", () => {
    expect(elegirEvaluaciones(todas, "2026-01-01", "2026-02-01")).toEqual({
      inicio: null,
      fin: ene,
      sinEvaluacionNueva: false,
    });
  });

  it("avisa cuando no hubo evaluación nueva y no compara una consigo misma", () => {
    expect(elegirEvaluaciones(todas, "2026-08-01", "2026-09-01")).toEqual({
      inicio: null,
      fin: jul,
      sinEvaluacionNueva: true,
    });
  });

  it("si la última cae justo al inicio del período, la compara con la anterior", () => {
    expect(elegirEvaluaciones(todas, jul.dia, "2026-12-31")).toEqual({
      inicio: abr,
      fin: jul,
      sinEvaluacionNueva: false,
    });
  });

  it("sin evaluaciones hasta esa fecha no muestra nada", () => {
    expect(elegirEvaluaciones(todas, "2025-01-01", "2025-12-31").fin).toBeNull();
  });
});

describe("comparar", () => {
  it("en las pruebas por tiempo, bajar es mejorar", () => {
    expect(comparar("Sprint", 5.2, 4.9, true)).toMatchObject({ cambio: -0.3, mejoro: true });
    expect(comparar("Sprint", 4.9, 5.2, true).mejoro).toBe(false);
  });

  it("en el resto, subir es mejorar", () => {
    expect(comparar("Salto", 30, 34).mejoro).toBe(true);
    expect(comparar("Salto", 34, 30).mejoro).toBe(false);
    expect(comparar("Salto", 30, 30).mejoro).toBe(false);
  });

  it("sin punto de partida no hay cambio", () => {
    expect(comparar("Salto", null, 30)).toMatchObject({ cambio: null, mejoro: false });
  });

  it("escribe el cambio con signo y coma decimal", () => {
    expect(textoCambio(-0.3)).toBe("−0,3");
    expect(textoCambio(4)).toBe("+4");
    expect(textoCambio(0)).toBe("Igual");
    expect(textoCambio(null)).toBe("—");
  });
});
