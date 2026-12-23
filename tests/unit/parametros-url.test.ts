import { describe, expect, it } from "vitest";
import {
  LARGO_MAXIMO_FILTRO,
  PAGINA_MAXIMA,
  enteroPositivo,
  opcionValida,
  primerValor,
} from "@/lib/parametros-url";

describe("parámetros escritos a mano en la URL", () => {
  it("un filtro repetido usa el primero y uno vacío no filtra", () => {
    expect(primerValor(["a", "b"])).toBe("a");
    expect(primerValor("a")).toBe("a");
    expect(primerValor("")).toBeUndefined();
    expect(primerValor([])).toBeUndefined();
    expect(primerValor("   ")).toBeUndefined();
    expect(opcionValida(["PAGADO", "PAGADO"], ["PAGADO"])).toBe("PAGADO");
    expect(primerValor(undefined)).toBeUndefined();
  });

  it("un filtro de texto llega recortado y con largo acotado", () => {
    expect(primerValor("  elite ")).toBe("elite");
    expect(primerValor("a".repeat(5000))).toHaveLength(LARGO_MAXIMO_FILTRO);
  });

  it("la página siempre es un número que la base puede representar", () => {
    expect(enteroPositivo("1e9999")).toBe(1);
    expect(enteroPositivo("99999999999")).toBe(PAGINA_MAXIMA);
    expect(enteroPositivo("abc")).toBe(1);
    expect(enteroPositivo("-3")).toBe(1);
  });
});
