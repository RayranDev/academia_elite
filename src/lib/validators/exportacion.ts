import { z } from "zod";

/**
 * Forma y tamaño de los parámetros de una descarga. Qué valores valen lo decide
 * cada servicio; esto corta en el borde lo que ni siquiera se le parece.
 */
export const parametrosExportacionSchema = z
  .array(z.tuple([z.string().max(40), z.string().max(200)]))
  .max(30);
