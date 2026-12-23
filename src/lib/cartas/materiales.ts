import type { Nivel } from "@/types";

/**
 * Materiales de carta por nivel (Sección 12.2): gradientes "luxury" multi-parada.
 * Las cartas se ven igual en tema claro y oscuro.
 *
 * `placa` es el velo que va bajo las estadísticas: sin él, las franjas oscuras
 * de la plata y el oro dejaban RIT/TIR/PAS y sus valores casi ilegibles.
 * `tests/unit/contraste.test.ts` exige 4,5:1 contra cada parada del gradiente.
 */
export const MATERIAL: Record<
  Nivel,
  { bg: string; text: string; ring: string; placa: string; sheen: boolean; heroe: boolean }
> = {
  BRONCE: {
    bg: "linear-gradient(160deg,#8a6134 0%,#c89a62 28%,#7a5527 52%,#a87f47 76%,#56401f 100%)",
    text: "#f6e9d8",
    ring: "#e0bd8d",
    placa: "rgba(0,0,0,0.45)",
    sheen: false,
    heroe: false,
  },
  PLATA: {
    bg: "linear-gradient(160deg,#8e9aab 0%,#eef3f8 28%,#9aa6b6 52%,#d4dde7 76%,#76828f 100%)",
    text: "#1b2433",
    ring: "#ffffff",
    placa: "rgba(255,255,255,0.5)",
    sheen: false,
    heroe: false,
  },
  ORO: {
    bg: "linear-gradient(160deg,#b88a1d 0%,#f7d558 26%,#c89b25 50%,#ffe98c 74%,#8f6b12 100%)",
    text: "#3a2c05",
    ring: "#ffe9a8",
    placa: "rgba(255,255,255,0.5)",
    sheen: true,
    heroe: false,
  },
  HEROE: {
    bg: "linear-gradient(120deg,#6d4cdf 0%,#a78bfa 30%,#f0abfc 55%,#8b5cf6 78%,#6d4cdf 100%)",
    text: "#1a0f2e",
    ring: "#f5d0ff",
    placa: "rgba(255,255,255,0.5)",
    sheen: true,
    heroe: true,
  },
};

/** Opacidad de las etiquetas RIT/TIR/PAS…: jerarquía frente al valor, sin perder lectura. */
export const OPACIDAD_ETIQUETA_STAT = 0.9;

/** Sello MEN: disco oscuro con cifra clara, igual en todos los niveles. */
export const SELLO_MEN = { fondo: "rgba(7,11,20,0.88)", texto: "#f1f5f9" };
