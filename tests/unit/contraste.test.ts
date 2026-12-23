import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MATERIAL, OPACIDAD_ETIQUETA_STAT } from "@/lib/cartas/materiales";
import { NIVELES } from "@/types";

type Rgb = [number, number, number];

const hex = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;

/** `encima` con opacidad `alfa` sobre `fondo`. */
const mezclar = (encima: Rgb, alfa: number, fondo: Rgb): Rgb =>
  encima.map((c, i) => c * alfa + fondo[i] * (1 - alfa)) as Rgb;

function luminancia(color: Rgb): number {
  const [r, g, b] = color.map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Razón de contraste WCAG; AA pide 4,5 para texto pequeño. */
function contraste(a: Rgb, b: Rgb): number {
  const [claro, oscuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (oscuro + 0.05);
}

describe("estadísticas de la carta", () => {
  it.each(NIVELES)("%s: etiquetas y valores cumplen AA en todo el gradiente", (nivel) => {
    const { bg, text, placa } = MATERIAL[nivel];
    const [r, g, b, alfa] = placa.match(/[\d.]+/g)!.map(Number);
    for (const parada of bg.match(/#[0-9a-f]{6}/gi)!) {
      const fondo = mezclar([r, g, b], alfa, hex(parada));
      const etiqueta = mezclar(hex(text), OPACIDAD_ETIQUETA_STAT, fondo);
      expect(contraste(etiqueta, fondo), `${nivel} sobre ${parada}`).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("colores de nivel como texto en tema claro", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  const claro = css.slice(css.indexOf('html[data-tema="light"] {'));
  const fondos = ["base", "surface", "surface-2"].map((token) =>
    hex(claro.match(new RegExp(`--color-${token}: (#[0-9a-f]{6})`, "i"))![1]),
  );
  const oro = hex(css.match(/--color-oro: (#[0-9a-f]{6})/i)![1]);

  it.each(["bronce", "plata", "oro", "heroe"])("text-%s cumple AA sobre los fondos", (nivel) => {
    const regla = css.match(
      new RegExp(`html\\[data-tema="light"\\] \\.text-${nivel} \\{\\s*color: (#[0-9a-f]{6})`, "i"),
    );
    expect(regla, "falta la regla para todo texto de ese nivel").not.toBeNull();
    for (const fondo of fondos) {
      expect(contraste(hex(regla![1]), fondo)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("la insignia oro («?» sin responder) cumple AA sobre su propio relleno", () => {
    const color = hex(css.match(/\.text-oro \{\s*color: (#[0-9a-f]{6})/i)![1]);
    for (const fondo of fondos) {
      expect(contraste(color, mezclar(oro, 0.15, fondo))).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("tamaños de texto en la carta", () => {
  it("no usa `text-base`: aquí es el color del fondo, no un tamaño", () => {
    const carta = readFileSync("src/components/cards/PlayerCard.tsx", "utf8");
    expect(carta).not.toMatch(/["\s]text-base["\s]/);
  });
});
