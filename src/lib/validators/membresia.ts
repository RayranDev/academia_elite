import { z } from "zod";
import { textoSeguro } from "@/lib/validators/sanitizar";

export const ESTADOS_MEMBRESIA = ["PENDIENTE", "PAGADA", "VENCIDA"] as const;

/** Medios de pago habituales en Colombia. */
export const MEDIOS_PAGO = [
  "EFECTIVO",
  "TRANSFERENCIA",
  "NEQUI",
  "DAVIPLATA",
  "OTRO",
] as const;

// Tipados contra la unión y no como `Record<string, string>`: así, al agregar un
// medio de pago, TypeScript avisa que falta su etiqueta en vez de dejar que cada
// punto de uso lo tape con un `?? valor`.
//
// Los conceptos NO tienen etiqueta acá: dejaron de ser un enum de la plataforma
// y son un catálogo por escuela (`ConceptoCobro`). Su nombre viaja en el DTO.
export const ETIQUETA_ESTADO: Record<(typeof ESTADOS_MEMBRESIA)[number], string> = {
  PENDIENTE: "Pendiente",
  PAGADA: "Pagada",
  VENCIDA: "Vencida",
};

export const ETIQUETA_MEDIO_PAGO: Record<(typeof MEDIOS_PAGO)[number], string> = {
  EFECTIVO: "Efectivo",
  TRANSFERENCIA: "Transferencia",
  NEQUI: "Nequi",
  DAVIPLATA: "Daviplata",
  OTRO: "Otro",
};

// Los DTOs traen estos campos como `string` (vienen de la base, que podría tener
// cualquier valor viejo), así que la búsqueda cae al crudo si no hay etiqueta. La
// exhaustividad se gana arriba, al declarar el registro; acá solo se consume.
const etiquetar = (mapa: Record<string, string>, valor: string) => mapa[valor] ?? valor;

export const etiquetaEstado = (v: string) => etiquetar(ETIQUETA_ESTADO, v);
export const etiquetaMedioPago = (v: string) => etiquetar(ETIQUETA_MEDIO_PAGO, v);

/**
 * Período mensual AAAA-MM. El mes se acota de verdad: `/\d{2}/` dejaba pasar
 * "2026-00" y "2026-13". Un `<input type="month">` no los produce, pero una
 * Server Action recibe el FormData que le manden, y "2026-00" ordena por debajo
 * de cualquier período real: la cuota quedaría vencida para siempre.
 */
const PERIODO_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * ¿El texto es un período AAAA-MM válido? Existe para que las páginas que
 * sanean un `searchParams` no vuelvan a escribir el regex: dos copias de la
 * misma regla significan que ajustar una deja la otra con el comportamiento
 * viejo, en silencio.
 */
export function periodoValido(valor: string | undefined): valor is string {
  return valor != null && PERIODO_REGEX.test(valor);
}

const periodoSchema = z
  .string()
  .trim()
  .regex(PERIODO_REGEX, { error: "El período debe ser AAAA-MM." });

/** Monto opcional venido de un `<input type="number">` (llega "" si está vacío). */
const montoOpcional = z
  .union([z.literal(""), z.coerce.number().min(0).max(99999999)])
  .optional()
  .transform((v) => (v === "" || v == null ? null : v));

export const membresiaSchema = z.object({
  jugadorId: z.string().min(1, { error: "Elige un jugador." }),
  // Período mensual en formato AAAA-MM (ej: 2026-06).
  periodo: periodoSchema,
  // Id del catálogo de la escuela. Que pertenezca al tenant lo verifica el
  // servicio, no Zod: requiere ir a la base y el validador es puro.
  conceptoId: z.string().min(1, { error: "Elige un concepto." }),
  monto: montoOpcional,
  descuento: montoOpcional,
})
  // Un descuento mayor que el monto daría un neto negativo que después se suma
  // al total de la cobranza: la escuela le estaría "debiendo" a la familia.
  .refine((v) => v.descuento == null || v.monto == null || v.descuento <= v.monto, {
    error: "El descuento no puede superar el monto.",
    path: ["descuento"],
  })
  // Un descuento sin monto no significa nada y esconde una carga a medias.
  .refine((v) => v.descuento == null || v.monto != null, {
    error: "Para aplicar un descuento hay que indicar el monto.",
    path: ["descuento"],
  });

export type MembresiaInput = z.infer<typeof membresiaSchema>;

/**
 * Mapea el `FormData` del alta de cuota al schema. Vive pegado al schema por el
 * mismo motivo que `arancelDesdeFormData`: separado, un rename dejaba la action
 * leyendo la clave vieja sin que ningún gate lo notara.
 *
 * Los nombres tienen que coincidir con los `name=` de `MembresiasPanel` y
 * `ConceptoSelect`.
 */
export function membresiaDesdeFormData(fd: FormData) {
  return {
    jugadorId: fd.get("jugadorId"),
    periodo: fd.get("periodo"),
    // `?? ""` para que un campo ausente dispare el `.min(1)` con el mensaje del
    // dominio; el `null` crudo de un FormData daría el texto interno de Zod, en
    // inglés, dentro de una UI en español.
    conceptoId: fd.get("conceptoId") ?? "",
    monto: fd.get("monto") ?? "",
    descuento: fd.get("descuento") ?? "",
  };
}

/**
 * Cobro de una cuota desde la tabla. No elige estado: registra cómo entró la
 * plata y el estado sale de eso. El medio es una unión cerrada (vacío solo para
 * una beca total, que no mueve dinero; el servicio lo exige en el resto) y la
 * referencia es texto libre, así que pasa por `textoSeguro` (AGENTS.md §5).
 */
export const cobrarCuotaSchema = z.object({
  membresiaId: z.string().min(1),
  medioPago: z
    .union([z.literal(""), z.enum(MEDIOS_PAGO)])
    .optional()
    .transform((v) => (v === "" || v == null ? null : v)),
  referenciaPago: z
    .union([z.literal(""), textoSeguro({ max: 60 })])
    .optional()
    .transform((v) => (v === "" || v == null ? null : v)),
  // El neto que la pantalla mostraba al confirmar: si cambió en otra pestaña,
  // no se cobra un valor que nadie vio.
  netoEsperado: z.coerce.number().min(0),
});

export type CobrarCuotaInput = z.infer<typeof cobrarCuotaSchema>;

/**
 * Mapeo del `FormData` de `MembresiasPanel.AccionesCuota`. Mismo motivo que
 * `membresiaDesdeFormData`: si vive en la action, renombrar `referenciaPago`
 * acá deja la action mandando `undefined` y cada pago pierde su comprobante sin
 * que ningún gate se ponga rojo.
 */
export function cobrarCuotaDesdeFormData(fd: FormData) {
  return {
    membresiaId: fd.get("membresiaId"),
    medioPago: fd.get("medioPago") ?? "",
    referenciaPago: fd.get("referenciaPago") ?? "",
    netoEsperado: fd.get("netoEsperado") ?? undefined,
  };
}

/** Deshacer un cobro: siempre con motivo, que queda en el AuditLog. */
export const anularCobroSchema = z.object({
  membresiaId: z.string().min(1),
  // El pago que la pantalla mostraba (vacío si la cuota no tenía ninguno).
  pagoId: z
    .string()
    .optional()
    .transform((v) => v || null),
  motivo: textoSeguro({
    min: 3,
    max: 300,
    error: "Escribe un motivo (mínimo 3 caracteres).",
  }),
});

export type AnularCobroInput = z.infer<typeof anularCobroSchema>;

export function anularCobroDesdeFormData(fd: FormData) {
  return {
    membresiaId: fd.get("membresiaId"),
    pagoId: fd.get("pagoId") ?? "",
    motivo: fd.get("motivo") ?? "",
  };
}

/**
 * Generación masiva de la cobranza de un período. `conceptoId` vacío = la
 * mensualidad de la escuela: es el caso del 95% de las corridas y no vale la
 * pena obligar al formulario a resolver el id para el camino por defecto.
 */
export const generarCuotasSchema = z.object({
  periodo: periodoSchema,
  conceptoId: z
    .string()
    .optional()
    .transform((v) => (v == null || v === "" ? null : v)),
});

/** Mapeo del `FormData` de `GenerarCuotasCard`. Ver `membresiaDesdeFormData`. */
export function generarCuotasDesdeFormData(fd: FormData) {
  return {
    periodo: fd.get("periodo"),
    // Acá el concepto SÍ es opcional (vacío = mensualidad), pero `z.string()
    // .optional()` acepta `undefined`, no `null`: sin esto, un formulario sin
    // el campo hacía fallar la generación entera en vez de caer al default.
    conceptoId: fd.get("conceptoId") ?? "",
  };
}
