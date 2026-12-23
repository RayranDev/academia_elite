import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HistoriaCarta } from "@/components/cards/HistoriaCarta";
import { esJugadorDelDt } from "@/lib/auth/guards";
import { formatearMonto } from "@/lib/cobranza";
import { aHistoriaCarta } from "@/lib/mappers/historia-carta";
import { cartaConBonusMen, ovrConMen } from "@/lib/stats-engine";

const stats = { rit: 60, tir: 60, pas: 60, reg: 60, def: 60, fis: 60, men: 60 };

describe("historia de la carta cuando baja de nivel", () => {
  const historia = aHistoriaCarta(
    [
      { fecha: new Date("2026-01-01"), statsCalculados: { ...stats, ovr: 82, nivel: "ORO" } },
      { fecha: new Date("2026-02-01"), statsCalculados: { ...stats, ovr: 64, nivel: "PLATA" } },
    ],
    {
      nombre: "Matías",
      apellido: "García",
      posicion: "MED",
      dorsal: 8,
      fotoUrl: null,
      genero: "M",
      avatarConfig: null,
    },
    null,
  );
  const pintar = (vista: "dt" | "familia") =>
    renderToStaticMarkup(createElement(HistoriaCarta, { historia, vista }));

  it("a la familia le muestra el dato completo, sin alarma", () => {
    const html = pintar("familia");
    expect(html).toContain("Ahora en Plata");
    expect(html).toContain("(-18)");
    expect(html).not.toContain("Bajó a");
    expect(html).not.toContain("text-alerta");
  });

  it("al DT se lo dice directo", () => {
    const html = pintar("dt");
    expect(html).toContain("Bajó a Plata");
    expect(html).toContain("text-alerta");
  });
});

describe("jugador visible para el DT", () => {
  const jugador = { categoriaId: "c1", estado: "ACTIVO" };

  it("solo los de sus categorías y nunca un eliminado", () => {
    expect(esJugadorDelDt(jugador, ["c1"])).toBe(true);
    expect(esJugadorDelDt({ ...jugador, estado: "INACTIVO" }, ["c1"])).toBe(true);
    expect(esJugadorDelDt({ ...jugador, estado: "ELIMINADO" }, ["c1"])).toBe(false);
    expect(esJugadorDelDt(jugador, ["c2"])).toBe(false);
    expect(esJugadorDelDt(null, ["c1"])).toBe(false);
  });
});

describe("carta con el bonus de MEN", () => {
  it("sin bonus coincide con lo medido; con bonus sube el MEN y su parte del OVR", () => {
    expect(cartaConBonusMen(stats, "MED", 0.1, 0)).toEqual({
      men: 60,
      ovr: ovrConMen(stats, "MED", 0.1, 60),
    });
    expect(cartaConBonusMen(stats, "MED", 0.1, 10)).toEqual({ men: 70, ovr: 61 });
  });

  it("el MEN no pasa de 99", () => {
    expect(cartaConBonusMen({ ...stats, men: 97 }, "MED", 0.1, 10).men).toBe(99);
  });
});

describe("montos", () => {
  it("llevan el símbolo y el signo va delante", () => {
    expect(formatearMonto(250000)).toBe("$250.000");
    expect(formatearMonto(1250000.4)).toBe("$1.250.000");
    expect(formatearMonto(-80000)).toBe("-$80.000");
    expect(formatearMonto(0)).toBe("$0");
    expect(formatearMonto(-0.2)).toBe("$0");
  });
});
