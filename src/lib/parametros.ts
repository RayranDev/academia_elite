import { CURVA } from "@/lib/curva";
import { LIMITES_MEDIDAS } from "@/lib/limites-medidas";
import {
  CLAVE_UMBRAL,
  PESO_MEN_DEFECTO,
  PRUEBAS_FISICAS,
  RANGOS_POR_GRUPO,
  UMBRALES_DEFECTO,
  claveRango,
  type GrupoEdad,
} from "@/lib/stats-engine";

/**
 * Mezcla de parámetros globales (Súper Admin) con overrides por escuela (M9).
 * Puro y testeable. Solo `RANGO_*`, `UMBRAL_*` y `CURVA_*` son overrideables
 * por escuela: `PESO_MEN_EN_OVR` queda global para que el OVR sea comparable
 * entre escuelas.
 */

/**
 * Todos los parámetros que existen, con el valor que rige si nadie los tocó. Una
 * clave que no está acá no es un parámetro, venga de donde venga.
 */
export const PARAMETROS_DEFECTO: Record<string, number> = {
  PESO_MEN_EN_OVR: PESO_MEN_DEFECTO,
  [CLAVE_UMBRAL.plata]: UMBRALES_DEFECTO.plata,
  [CLAVE_UMBRAL.oro]: UMBRALES_DEFECTO.oro,
  [CLAVE_UMBRAL.heroe]: UMBRALES_DEFECTO.heroe,
  CURVA_GANANCIA_ENTRENO: CURVA.GANANCIA_ENTRENO,
  CURVA_GANANCIA_PARTIDO: CURVA.GANANCIA_PARTIDO,
  CURVA_TOPE_MEN_BONUS: CURVA.TOPE_MEN_BONUS,
  CURVA_TOPE_RENDIMIENTO_BONUS: CURVA.TOPE_RENDIMIENTO_BONUS,
  CURVA_UMBRAL_AUSENCIAS: CURVA.UMBRAL_AUSENCIAS,
};

/** A qué prueba, y a qué otro extremo, corresponde cada clave `RANGO_*`. */
const RANGOS: Record<
  string,
  { prueba: (typeof PRUEBAS_FISICAS)[number]; extremo: "MIN" | "MAX"; pareja: string }
> = {};
for (const grupo of Object.keys(RANGOS_POR_GRUPO) as GrupoEdad[]) {
  for (const prueba of PRUEBAS_FISICAS) {
    const min = claveRango(prueba, grupo, "MIN");
    const max = claveRango(prueba, grupo, "MAX");
    PARAMETROS_DEFECTO[min] = RANGOS_POR_GRUPO[grupo][prueba].min;
    PARAMETROS_DEFECTO[max] = RANGOS_POR_GRUPO[grupo][prueba].max;
    RANGOS[min] = { prueba, extremo: "MIN", pareja: max };
    RANGOS[max] = { prueba, extremo: "MAX", pareja: min };
  }
}

/** Ninguna estadística pasa de 99: más puntos que eso son un error de tipeo. */
const MAX_PUNTOS = 99;

/**
 * Por qué no se puede guardar `valor` en `clave`, o `null` si está bien. `vigentes`
 * son los valores que rigen hoy: los umbrales y los rangos se miran en conjunto.
 */
export function errorDeParametro(
  clave: string,
  valor: number,
  vigentes: Record<string, number>,
): string | null {
  if (!Object.hasOwn(PARAMETROS_DEFECTO, clave)) return "Ese parámetro no existe.";
  if (!Number.isFinite(valor)) return "Escribe un número.";
  const v = { ...PARAMETROS_DEFECTO, ...vigentes, [clave]: valor };

  if (clave === "PESO_MEN_EN_OVR") {
    return valor >= 0 && valor <= 1
      ? null
      : "El peso de la mentalidad va de 0 a 1. Por ejemplo, 0.10 es el 10%.";
  }
  if (clave.startsWith("CURVA_")) {
    if (valor < 0) return "El valor no puede ser negativo.";
    if (valor > MAX_PUNTOS) return `El valor no puede pasar de ${MAX_PUNTOS}.`;
    return clave === "CURVA_UMBRAL_AUSENCIAS" && !Number.isInteger(valor)
      ? "Las faltas se cuentan en números enteros."
      : null;
  }
  if (clave.startsWith("UMBRAL_")) {
    if (!Number.isInteger(valor)) return "Los umbrales deben ser números enteros.";
    if (valor < 1 || valor > 99) return "Los umbrales van de 1 a 99.";
    const { plata, oro, heroe } = CLAVE_UMBRAL;
    return v[plata] < v[oro] && v[oro] < v[heroe]
      ? null
      : `Los umbrales deben ir en orden: Plata, Oro y Héroe. Quedarían en ${v[plata]}, ${v[oro]} y ${v[heroe]}.`;
  }
  const { prueba, extremo, pareja } = RANGOS[clave];
  const limite = LIMITES_MEDIDAS[prueba];
  if (valor < limite.min || valor > limite.max) {
    return `${limite.prueba}: el valor va de ${limite.min} a ${limite.max} ${limite.unidad}.`;
  }
  const ordenado = extremo === "MIN" ? valor < v[pareja] : v[pareja] < valor;
  return ordenado ? null : "El mínimo debe ser menor que el máximo.";
}

/** ¿La clave puede sobreescribirse a nivel de escuela? */
export function claveOverrideable(clave: string): boolean {
  return clave.startsWith("RANGO_") || clave.startsWith("UMBRAL_") || clave.startsWith("CURVA_");
}

/**
 * Combina valores globales con los overrides de la escuela. El override solo
 * gana si la clave es overrideable; cualquier otra clave conserva el global.
 */
export function mezclarParametros(
  global: Record<string, number>,
  override: Record<string, number>,
): Record<string, number> {
  const out: Record<string, number> = { ...global };
  for (const [clave, valor] of Object.entries(override)) {
    if (claveOverrideable(clave)) out[clave] = valor;
  }
  return out;
}

export interface FilaParametro {
  clave: string;
  valorGlobal: number | null;
  valorOverride: number | null;
  valorEfectivo: number | null;
  origen: "escuela" | "global" | "defecto";
}

/**
 * Para la UI de métricas: por cada clave pedida, su valor global, el override y
 * el efectivo (override si existe, si no el global). `origen` indica de dónde
 * sale el valor mostrado.
 */
export function resolverParametros(
  claves: string[],
  global: Record<string, number>,
  override: Record<string, number>,
): FilaParametro[] {
  return claves.map((clave) => {
    const vGlobal = clave in global ? global[clave] : null;
    const vOverride =
      claveOverrideable(clave) && clave in override ? override[clave] : null;
    const efectivo = vOverride ?? vGlobal;
    return {
      clave,
      valorGlobal: vGlobal,
      valorOverride: vOverride,
      valorEfectivo: efectivo,
      origen: vOverride != null ? "escuela" : vGlobal != null ? "global" : "defecto",
    };
  });
}
