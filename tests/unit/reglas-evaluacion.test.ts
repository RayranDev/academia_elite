import { describe, expect, it } from "vitest";
import {
  cambiosDeReglas,
  columnasStats,
  enumerar,
  leerBonus,
  leerReglas,
  textoBonus,
} from "@/lib/reglas-evaluacion";
import { computeStats, RANGOS_POR_GRUPO, UMBRALES_DEFECTO } from "@/lib/stats-engine";
import type { MedidasEvaluacion, OpcionesComputo } from "@/lib/stats-engine";

const medidas: MedidasEvaluacion = {
  sprint30mSeg: 5.4,
  saltoVerticalCm: 30,
  agilidadIllinoisSeg: 18.5,
  resistenciaYoyoNivel: 12,
  controlBalon: 6,
  pase: 7,
  tiro: 5,
  regate: 6,
  actitud: 8,
  concentracion: 7,
  trabajoEquipo: 8,
  resiliencia: 7,
};
const evaluar = (opts: Partial<OpcionesComputo> = {}) =>
  computeStats(medidas, { posicion: "MED", grupoEdad: "SUB12", ...opts });
/** Lo que vuelve de la base: JSON sin tipos. */
const guardar = (r: ReturnType<typeof computeStats>) =>
  JSON.parse(JSON.stringify(columnasStats(r))) as ReturnType<typeof columnasStats>;

describe("reglas guardadas con cada evaluación", () => {
  it("quedan escritas también las que venían por defecto", () => {
    expect(leerReglas(guardar(evaluar()).reglas)).toEqual({
      posicion: "MED",
      rangos: RANGOS_POR_GRUPO.SUB12,
      pesoMenEnOvr: 0.1,
      topeBonus: 3,
      umbrales: UMBRALES_DEFECTO,
    });
  });

  it("alcanzan para volver a calcular la misma carta", () => {
    const original = evaluar({
      rangos: RANGOS_POR_GRUPO.SUB14,
      pesoMenEnOvr: 0.25,
      topeBonus: 5,
      umbrales: { plata: 50, oro: 60, heroe: 70 },
      bonus: [
        { stat: "TIR", valor: 3 },
        { stat: "MEN", valor: 4 },
      ],
    });
    const guardado = guardar(original);
    const repetida = computeStats(medidas, {
      ...leerReglas(guardado.reglas)!,
      bonus: leerBonus(guardado.bonusDetalle)!,
    });
    expect(repetida).toEqual(original);
  });

  it("un registro ausente o dañado se lee como desconocido, sin romper", () => {
    expect(leerReglas(null)).toBeNull();
    expect(leerReglas({ posicion: "MED" })).toBeNull();
    expect(leerBonus(null)).toBeNull();
    expect(leerBonus("x")).toBeNull();
  });
});

describe("bonus uno por uno", () => {
  it("guarda atributo, puntos y logro, recortado por el tope", () => {
    const r = evaluar({
      topeBonus: 3,
      bonus: [
        { stat: "PAS", valor: 2, logro: "Asistidor" },
        { stat: "MEN", valor: 2, logro: "Capitán" },
        { stat: "RIT", valor: 1, logro: "Veloz" },
      ],
    });
    expect(guardar(r).bonusDetalle).toEqual([
      { stat: "PAS", valor: 2, sumado: 2, logro: "Asistidor" },
      { stat: "MEN", valor: 1, sumado: 1, logro: "Capitán" },
    ]);
    expect(r.bonusAplicado).toBe(3);
  });

  it("restar lo sumado deja exactamente lo medido", () => {
    const sin = evaluar();
    const con = evaluar({ bonus: [{ stat: "PAS", valor: 2 }] });
    expect(con.pas - con.bonusDetalle[0].sumado).toBe(sin.pas);
  });

  it("con el atributo en 99 el bonus se gasta pero no suma", () => {
    const perfecto = computeStats(
      { ...medidas, actitud: 10, concentracion: 10, trabajoEquipo: 10, resiliencia: 10 },
      { posicion: "MED", grupoEdad: "SUB12", bonus: [{ stat: "MEN", valor: 2 }] },
    );
    expect(perfecto.men).toBe(99);
    expect(perfecto.bonusDetalle).toEqual([{ stat: "MEN", valor: 2, sumado: 0 }]);
    expect(textoBonus(perfecto.bonusDetalle, perfecto.bonusAplicado)).toBeNull();
  });

  it("se cuenta en palabras, agrupado por atributo", () => {
    const b = (stat: "PAS" | "MEN", sumado: number) => ({ stat, valor: sumado, sumado });
    expect(textoBonus([b("PAS", 1), b("MEN", 1), b("PAS", 1)], 3)).toBe("+2 en PAS y +1 en MEN");
    expect(textoBonus([], 0)).toBeNull();
  });

  it("de una evaluación vieja solo se sabe el total", () => {
    expect(textoBonus(null, 2)).toBe("+2");
    expect(textoBonus(null, 0)).toBeNull();
  });
});

describe("si dos cartas se pueden comparar", () => {
  it("con las mismas reglas no hay nada que avisar", () => {
    expect(cambiosDeReglas(guardar(evaluar()), guardar(evaluar()))).toEqual([]);
  });

  it("nombra lo que cambió", () => {
    const ahora = guardar(evaluar({ grupoEdad: "SUB14", posicion: "DEL", pesoMenEnOvr: 0.2 }));
    expect(cambiosDeReglas(guardar(evaluar()), { ...ahora, versionFormula: "v2" })).toEqual([
      "la tabla de las pruebas físicas",
      "la posición",
      "el peso de la mentalidad",
      "la fórmula",
    ]);
  });

  it("los cortes de nivel y el tope no mueven los puntos medidos", () => {
    const ahora = guardar(
      evaluar({ umbrales: { plata: 60, oro: 70, heroe: 80 }, topeBonus: 5 }),
    );
    expect(cambiosDeReglas(guardar(evaluar()), ahora)).toEqual([]);
  });

  it("sin registro no afirma nada", () => {
    expect(
      cambiosDeReglas({ versionFormula: "v1.1", reglas: null }, guardar(evaluar())),
    ).toEqual([]);
  });

  it("enumera en castellano", () => {
    expect(enumerar(["a"])).toBe("a");
    expect(enumerar(["a", "b", "c"])).toBe("a, b y c");
  });
});
