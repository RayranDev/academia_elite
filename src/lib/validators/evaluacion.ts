import { z } from "zod";
import { textoSeguro } from "@/lib/validators/sanitizar";
import { LIMITES_MEDIDAS, type MedidaFisica } from "@/lib/limites-medidas";

const nota = z
  .coerce.number()
  .min(1, { error: "Mínimo 1." })
  .max(10, { error: "Máximo 10." });

function medidaFisica(medida: MedidaFisica) {
  const { min, max, prueba, unidad } = LIMITES_MEDIDAS[medida];
  const error = `${prueba}: debe estar entre ${min} y ${max} ${unidad}. Revisa el valor.`;
  return z.coerce.number({ error }).min(min, { error }).max(max, { error });
}

export const evaluacionSchema = z.object({
  jugadorId: z.string().min(1),
  // Físicas (medidas reales)
  sprint30mSeg: medidaFisica("sprint30mSeg"),
  saltoVerticalCm: medidaFisica("saltoVerticalCm"),
  agilidadIllinoisSeg: medidaFisica("agilidadIllinoisSeg"),
  resistenciaYoyoNivel: medidaFisica("resistenciaYoyoNivel"),
  // Técnicas (1-10)
  controlBalon: nota,
  pase: nota,
  tiro: nota,
  regate: nota,
  // Mentalidad (1-10)
  actitud: nota,
  concentracion: nota,
  trabajoEquipo: nota,
  resiliencia: nota,
  observacionesPrivadas: textoSeguro({ max: 2000 }).optional().or(z.literal("")),
});

export type EvaluacionInput = z.infer<typeof evaluacionSchema>;

export const anularEvaluacionSchema = z.object({
  evaluacionId: z.string().min(1),
  motivo: textoSeguro({ min: 5, max: 300, error: "Indica un motivo (mín. 5 caracteres)." }),
});
