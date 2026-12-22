/**
 * Límites de lo FÍSICAMENTE posible para cada prueba. No son los rangos por
 * categoría (esos normalizan la nota y viven en el motor): estos solo frenan
 * errores de digitación, como un sprint de 0,5 s o un salto de 500 cm, que
 * generarían una carta falsa. Se dejan holgados para no rechazar a nadie real.
 */
export const LIMITES_MEDIDAS = {
  sprint30mSeg: { min: 3.5, max: 15, prueba: "Sprint 30 m", unidad: "segundos" },
  saltoVerticalCm: { min: 1, max: 90, prueba: "Salto vertical", unidad: "cm" },
  agilidadIllinoisSeg: { min: 13, max: 45, prueba: "Agilidad Illinois", unidad: "segundos" },
  resistenciaYoyoNivel: { min: 1, max: 23, prueba: "Resistencia Yo-Yo", unidad: "de nivel" },
} as const;

export type MedidaFisica = keyof typeof LIMITES_MEDIDAS;

/**
 * Mismo criterio para estatura y peso: límites holgados de digitación (metros
 * escritos como centímetros, gramos como kilos), no una referencia de salud.
 */
export const LIMITES_CORPORALES = {
  estaturaCm: { min: 80, max: 220, medida: "Estatura", unidad: "cm" },
  pesoKg: { min: 10, max: 160, medida: "Peso", unidad: "kg" },
} as const;

export type MedidaCorporal = keyof typeof LIMITES_CORPORALES;
