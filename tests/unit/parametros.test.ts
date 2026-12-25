import { describe, it, expect } from "vitest";
import {
  PARAMETROS_DEFECTO,
  claveOverrideable,
  errorDeParametro,
  mezclarParametros,
  resolverParametros,
} from "@/lib/parametros";
import { actualizarParametroSchema } from "@/lib/validators/admin";

describe("claveOverrideable", () => {
  it("permite RANGO_*, UMBRAL_* y CURVA_*", () => {
    expect(claveOverrideable("RANGO_SPRINT_SUB12_MIN")).toBe(true);
    expect(claveOverrideable("UMBRAL_ORO")).toBe(true);
    expect(claveOverrideable("CURVA_TOPE_MEN_BONUS")).toBe(true);
  });
  it("NO permite PESO_MEN_EN_OVR (queda global)", () => {
    expect(claveOverrideable("PESO_MEN_EN_OVR")).toBe(false);
  });
});

describe("mezclarParametros", () => {
  it("el override gana solo en claves overrideables", () => {
    const global = { UMBRAL_ORO: 75, PESO_MEN_EN_OVR: 0.1 };
    const override = { UMBRAL_ORO: 70, PESO_MEN_EN_OVR: 0.5 };
    const merged = mezclarParametros(global, override);
    expect(merged.UMBRAL_ORO).toBe(70);
    expect(merged.PESO_MEN_EN_OVR).toBe(0.1); // no overrideable
  });
});

describe("resolverParametros", () => {
  it("marca el origen correcto por clave", () => {
    const global = { UMBRAL_PLATA: 65, UMBRAL_ORO: 75 };
    const override = { UMBRAL_PLATA: 60 };
    const [plata, oro, heroe] = resolverParametros(
      ["UMBRAL_PLATA", "UMBRAL_ORO", "UMBRAL_HEROE"],
      global,
      override,
    );
    expect(plata).toMatchObject({ valorEfectivo: 60, origen: "escuela", valorGlobal: 65 });
    expect(oro).toMatchObject({ valorEfectivo: 75, origen: "global" });
    expect(heroe).toMatchObject({ valorEfectivo: null, origen: "defecto" });
  });
});

describe("errorDeParametro", () => {
  it("los valores por defecto son válidos, uno por uno", () => {
    for (const [clave, valor] of Object.entries(PARAMETROS_DEFECTO)) {
      expect([clave, errorDeParametro(clave, valor, {})]).toEqual([clave, null]);
    }
  });

  it.each([
    ["PESO_MEN_EN_OVR", 5, /de 0 a 1/],
    ["PESO_MEN_EN_OVR", -0.1, /de 0 a 1/],
    ["PESO_MEN_EN_OVR", Number.NaN, /un número/],
    ["UMBRAL_PLATA", 65.5, /enteros/],
    ["UMBRAL_HEROE", 120, /de 1 a 99/],
    ["UMBRAL_PLATA", 80, /en orden/],
    ["CURVA_TOPE_MEN_BONUS", -1, /negativo/],
    ["CURVA_TOPE_MEN_BONUS", 1000, /99/],
    ["CURVA_UMBRAL_AUSENCIAS", 1.5, /enteros/],
    ["RANGO_SPRINT_SUB12_MIN", 0.5, /Sprint 30 m/],
    ["RANGO_SPRINT_SUB12_MIN", 7, /menor que el máximo/],
    ["RANGO_SPRINT_SUB12_MAX", 4, /menor que el máximo/],
    ["RANGO_INVENTADO", 5, /no existe/],
    ["toString", 5, /no existe/],
  ])("rechaza %s = %s", (clave, valor, motivo) => {
    expect(errorDeParametro(clave, valor, {})).toMatch(motivo);
  });

  it("compara con lo que rige hoy, no con los valores de fábrica", () => {
    expect(errorDeParametro("UMBRAL_PLATA", 74, { UMBRAL_ORO: 70 })).toMatch(/en orden/);
    expect(errorDeParametro("UMBRAL_PLATA", 78, { UMBRAL_ORO: 80 })).toBeNull();
  });
});

describe("actualizarParametroSchema", () => {
  it("un campo vacío no se guarda como 0", () => {
    for (const valor of ["", "  ", null, "abc"]) {
      expect(actualizarParametroSchema.safeParse({ clave: "X", valor }).success).toBe(false);
    }
    expect(actualizarParametroSchema.parse({ clave: "X", valor: "0.1" }).valor).toBe(0.1);
  });
});
