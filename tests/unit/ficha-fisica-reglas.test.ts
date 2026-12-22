import { describe, it, expect } from "vitest";
import {
  formatearCambio,
  formatearMedida,
  resumirMedida,
  separarLesiones,
} from "@/lib/ficha-fisica";

const dia = (d: string) => `${d}T00:00:00.000Z`;
const medicion = (fecha: string, estaturaCm: number | null, pesoKg: number | null) => ({
  id: fecha,
  fecha: dia(fecha),
  estaturaCm,
  pesoKg,
  porFamilia: false,
});

describe("resumen de una medida", () => {
  // En desorden a propósito: el resumen no depende del orden de llegada.
  const filas = [
    medicion("2026-06-01", 140.2, null),
    medicion("2026-01-10", 136, 35),
    medicion("2026-12-01", 145, 34.1),
  ];

  it("toma el último valor y el cambio desde el primero", () => {
    expect(resumirMedida(filas, "estaturaCm")).toEqual({
      actual: 145,
      fecha: dia("2026-12-01"),
      cambio: 9,
      desde: dia("2026-01-10"),
    });
    expect(resumirMedida(filas, "pesoKg")).toMatchObject({ actual: 34.1, cambio: -0.9 });
  });

  it("ignora las fechas en las que esa medida no se tomó", () => {
    const r = resumirMedida(
      [medicion("2026-01-10", null, 35), medicion("2026-02-10", 137, null)],
      "estaturaCm",
    );
    expect(r).toEqual({ actual: 137, fecha: dia("2026-02-10"), cambio: null, desde: null });
  });

  it("sin datos no hay resumen", () => {
    expect(resumirMedida([], "pesoKg")).toBeNull();
    expect(resumirMedida([medicion("2026-01-10", 136, null)], "pesoKg")).toBeNull();
  });
});

describe("formato", () => {
  it("usa coma decimal y marca el signo del cambio, sin interpretarlo", () => {
    expect(formatearMedida(145)).toBe("145");
    expect(formatearMedida(38.4)).toBe("38,4");
    expect(formatearCambio(9, "cm")).toBe("+9 cm");
    expect(formatearCambio(-0.9, "kg")).toBe("-0,9 kg");
    expect(formatearCambio(0, "kg")).toBe("Sin cambio");
  });
});

describe("lesiones activas y pasadas", () => {
  const lesion = (id: string, inicio: string, regreso: string | null) => ({
    id,
    zona: "RODILLA" as const,
    descripcion: id,
    fechaInicio: dia(inicio),
    fechaRegreso: regreso ? dia(regreso) : null,
    porFamilia: false,
  });

  it("activa es la que no tiene regreso; la más reciente va primero", () => {
    const r = separarLesiones([
      lesion("vieja", "2026-01-01", "2026-01-20"),
      lesion("activa-antes", "2026-10-01", null),
      lesion("pasada", "2026-05-01", "2026-05-09"),
      lesion("activa-hoy", "2026-12-01", null),
    ]);
    expect(r.activas.map((l) => l.id)).toEqual(["activa-hoy", "activa-antes"]);
    expect(r.pasadas.map((l) => l.id)).toEqual(["pasada", "vieja"]);
  });
});
