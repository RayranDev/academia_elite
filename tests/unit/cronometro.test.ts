import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Cronometro, formatearCronometro } from "@/components/dt/sesion/Cronometro";

describe("formatearCronometro", () => {
  it("muestra mm:ss mientras no pasa la primera hora", () => {
    expect(formatearCronometro(0)).toBe("00:00");
    expect(formatearCronometro(61_000)).toBe("01:01");
    expect(formatearCronometro(59 * 60_000 + 59_000)).toBe("59:59");
  });

  it("pasa a h:mm:ss desde la primera hora, sin minutos de 4 cifras", () => {
    expect(formatearCronometro(3_600_000)).toBe("1:00:00");
    // 1856 minutos con 18 s: lo que se vio con el reloj del navegador adelantado.
    expect(formatearCronometro((1856 * 60 + 18) * 1000)).toBe("30:56:18");
  });

  it("un reloj desfasado hacia atrás no produce un tiempo negativo", () => {
    expect(formatearCronometro(-5_000)).toBe("00:00");
  });
});

describe("Cronometro: primer render", () => {
  it("muestra --:-- y no lee el reloj durante el render (sin hydration mismatch)", () => {
    const ahora = vi.spyOn(Date, "now");
    const html = renderToString(
      createElement(Cronometro, { inicio: "2026-12-22T10:00:00.000Z" }),
    );
    expect(html).toContain("--:--");
    expect(ahora).not.toHaveBeenCalled();
    ahora.mockRestore();
  });

  it("sin inicio no pinta nada", () => {
    expect(renderToString(createElement(Cronometro, { inicio: null }))).toBe("");
  });
});
