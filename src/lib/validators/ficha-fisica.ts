/**
 * Validadores de la ficha física (estatura, peso, lesiones y pie hábil). Cada
 * esquema va con su mapeo desde `FormData`: con `safeParse` un campo renombrado
 * no rompe el typecheck, así que las dos listas se mantienen juntas.
 */
import { z } from "zod";
import { hoyISO } from "@/lib/fecha-calendario";
import { LIMITES_CORPORALES, type MedidaCorporal } from "@/lib/limites-medidas";
import { textoSeguro } from "@/lib/validators/sanitizar";
import { PIES_HABILES, ZONAS_LESION } from "@/types";

const FECHA_INVALIDA = "Escribe una fecha válida.";
const FECHA_FUTURA = "La fecha no puede ser futura.";

const id = z.string().trim().min(1);

/** `YYYY-MM-DD` real y no futuro (según el día de la escuela) → medianoche UTC. */
const diaPasado = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, { error: FECHA_INVALIDA, abort: true })
  .refine(
    (v) => {
      const d = new Date(`${v}T00:00:00.000Z`);
      return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v);
    },
    { error: FECHA_INVALIDA, abort: true },
  )
  .refine((v) => v <= hoyISO(), { error: FECHA_FUTURA })
  .transform((v) => new Date(`${v}T00:00:00.000Z`));

// Sin `z.union`: su error genérico taparía "La fecha no puede ser futura".
const diaPasadoOpcional = z.string().transform((v, ctx) => {
  if (v === "") return null;
  const dia = diaPasado.safeParse(v);
  if (dia.success) return dia.data;
  ctx.addIssue({ code: "custom", message: dia.error.issues[0].message });
  return z.NEVER;
});

/** Número opcional escrito a mano: acepta coma o punto, con un decimal. */
function medida(campo: MedidaCorporal) {
  const { min, max, medida: nombre, unidad } = LIMITES_CORPORALES[campo];
  const error = `${nombre}: escribe un valor entre ${min} y ${max} ${unidad}.`;
  return z
    .string()
    .trim()
    .transform((texto, ctx) => {
      if (texto === "") return null;
      const valor = /^\d+([.,]\d+)?$/.test(texto) ? Number(texto.replace(",", ".")) : NaN;
      if (!(valor >= min && valor <= max)) {
        ctx.addIssue({ code: "custom", message: error });
        return z.NEVER;
      }
      return Math.round(valor * 10) / 10;
    });
}

export const medicionSchema = z
  .object({
    jugadorId: id,
    fecha: diaPasado,
    estaturaCm: medida("estaturaCm"),
    pesoKg: medida("pesoKg"),
  })
  .refine((d) => d.estaturaCm !== null || d.pesoKg !== null, {
    error: "Escribe la estatura, el peso o ambos.",
  });

export const lesionSchema = z
  .object({
    jugadorId: id,
    zona: z.enum(ZONAS_LESION, { error: "Elige la zona del cuerpo." }),
    descripcion: textoSeguro({ min: 3, max: 200, error: "Describe la lesión en pocas palabras." }),
    fechaInicio: diaPasado,
    fechaRegreso: diaPasadoOpcional,
  })
  .refine((d) => d.fechaRegreso === null || d.fechaRegreso >= d.fechaInicio, {
    error: "El regreso no puede ser anterior al inicio.",
    path: ["fechaRegreso"],
  });

export const regresoLesionSchema = z.object({
  jugadorId: id,
  lesionId: id,
  fechaRegreso: diaPasado,
});

export const eliminarRegistroSchema = z.object({ jugadorId: id, registroId: id });

export const pieHabilSchema = z.object({
  jugadorId: id,
  pieHabil: z.union([z.literal("").transform(() => null), z.enum(PIES_HABILES)]),
});

export const eliminarHistorialSchema = z.object({
  jugadorId: id,
  motivo: textoSeguro({ min: 3, max: 200, error: "Indica el motivo." }),
  confirmado: z.literal(true, { error: "Confirma que entiendes que no se puede deshacer." }),
});

export type MedicionInput = z.infer<typeof medicionSchema>;
export type LesionInput = z.infer<typeof lesionSchema>;
export type RegresoLesionInput = z.infer<typeof regresoLesionSchema>;

const texto = (fd: FormData) => (campo: string) => {
  const v = fd.get(campo);
  return typeof v === "string" ? v : "";
};

export function medicionDesdeFormData(fd: FormData) {
  const t = texto(fd);
  return {
    jugadorId: t("jugadorId"),
    fecha: t("fecha"),
    estaturaCm: t("estaturaCm"),
    pesoKg: t("pesoKg"),
  };
}

export function lesionDesdeFormData(fd: FormData) {
  const t = texto(fd);
  return {
    jugadorId: t("jugadorId"),
    zona: t("zona"),
    descripcion: t("descripcion"),
    fechaInicio: t("fechaInicio"),
    fechaRegreso: t("fechaRegreso"),
  };
}

export function regresoLesionDesdeFormData(fd: FormData) {
  const t = texto(fd);
  return {
    jugadorId: t("jugadorId"),
    lesionId: t("lesionId"),
    fechaRegreso: t("fechaRegreso"),
  };
}

export function eliminarRegistroDesdeFormData(fd: FormData) {
  const t = texto(fd);
  return { jugadorId: t("jugadorId"), registroId: t("registroId") };
}

export function eliminarHistorialDesdeFormData(fd: FormData) {
  const t = texto(fd);
  return {
    jugadorId: t("jugadorId"),
    motivo: t("motivo"),
    confirmado: t("confirmado") === "on",
  };
}

export function pieHabilDesdeFormData(fd: FormData) {
  const t = texto(fd);
  return { jugadorId: t("jugadorId"), pieHabil: t("pieHabil") };
}
