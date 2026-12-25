import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import RankingPage from "@/app/escuela/(secciones)/ranking/page";
import { PlayerCard } from "@/components/cards/PlayerCard";
import { MATERIAL } from "@/lib/cartas/materiales";
import type { PlayerCardData } from "@/types";

// Que las piezas probadas aparte (placa, etiqueta de nivel, plurales) estén de
// verdad conectadas en lo que se pinta.

vi.mock("@/lib/auth/session", () => ({ requireAuthContext: async () => ({}) }));
vi.mock("@/services/gestion-deportiva.service", () => {
  const jugador = { nombre: "Ana", apellido: "Ruiz", categoriaNombre: "Sub-12" };
  return {
    obtenerRankingEscuela: async () => ({
      topOvr: [{ ...jugador, jugadorId: "a", nivel: "HEROE", ovr: 90 }],
      goleadores: [],
    }),
    obtenerProgresoEscuela: async () => ({
      desde: "2026-09-01",
      hasta: "2026-12-22",
      conComparacion: 1,
      sinComparacion: 0,
      filas: [{ ...jugador, jugadorId: "a", ovrAntes: 80, ovrAhora: 90, cambio: 10, evaluaciones: 1 }],
    }),
  };
});

const carta: PlayerCardData = {
  nombre: "Ana",
  apellido: "Ruiz",
  posicion: "DEF",
  dorsal: 4,
  ovr: 68,
  men: 65,
  nivel: "PLATA",
  stats: { rit: 67, tir: 63, pas: 63, reg: 64, def: 70, fis: 72 },
} as PlayerCardData;

const pintar = (data: PlayerCardData) =>
  renderToStaticMarkup(createElement(PlayerCard, { data, size: "sm" }));

describe("placa de las estadísticas en la carta", () => {
  it("va con el material del nivel", () => {
    expect(pintar(carta)).toContain(`background:${MATERIAL.PLATA.placa}`);
  });

  it("no va sobre un fondo equipado, que trae su propio color de texto", () => {
    expect(pintar({ ...carta, fondoEstilo: "#000", fondoTexto: "#fff" })).not.toContain(
      `background:${MATERIAL.PLATA.placa}`,
    );
  });
});

describe("avatar en la carta", () => {
  // En el flujo, su tamaño natural estiraba la carta fuera de la proporción 3:4.
  // Sin motor de diseño en la prueba, se comprueba que siga fuera del flujo.
  it.each(["sm", "md", "hero"] as const)("%s: no empuja la altura de la carta", (size) => {
    const html = renderToStaticMarkup(createElement(PlayerCard, { data: carta, size }));
    const avatar = html.match(/<img[^>]*alt="Avatar del jugador"[^>]*>/)![0];
    expect(avatar.match(/class="([^"]*)"/)![1].split(" ")).toContain("absolute");
  });
});

describe("ranking de la escuela", () => {
  it("muestra la etiqueta del nivel y concuerda el número", async () => {
    const html = renderToStaticMarkup(await RankingPage());
    expect(html).toContain("Héroe");
    expect(html).not.toContain("HEROE");
    expect(html).toContain("1 evaluación");
    expect(html).not.toContain("1 evaluaciones");
  });
});
