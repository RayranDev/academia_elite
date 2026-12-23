import { z } from "zod";
import { TIPOS_EVENTO, CONFIRMACIONES } from "@/types";
import { textoSeguro } from "@/lib/validators/sanitizar";

// Tope de duración de un evento. La UI ofrece hasta 6h + 45' (ver
// CrearEventoDialog/EditarEventoDialog); acá se deja un margen sobre eso
// porque una Server Action es un endpoint HTTP y el tope de la UI es solo
// cortesía del navegador — sin este refine, sacar `mismoDia()` (que antes
// limitaba la duración a <24h como efecto colateral) dejaba la duración sin
// techo real del lado del servidor.
const DURACION_MAXIMA_MS = 8 * 60 * 60 * 1000; // 8 horas

export const eventoSchema = z
  .object({
    categoriaId: z.string().min(1, { error: "Elige una categoría." }),
    tipo: z.enum(TIPOS_EVENTO),
    titulo: textoSeguro({ min: 2, max: 120, error: "Título requerido." }),
    canchaId: z.string().optional().or(z.literal("")),
    rival: textoSeguro({ max: 120 }).optional().or(z.literal("")),
    esLocal: z.coerce.boolean().optional(),
    inicio: z.coerce.date({ error: "Fecha de inicio inválida." }),
    fin: z.coerce.date({ error: "Fecha de fin inválida." }),
    notas: textoSeguro({ max: 2000 }).optional().or(z.literal("")),
    convocados: z.array(z.string().min(1)).optional(),
    repetirSemanal: z.coerce.boolean().optional(),
    repetirHasta: z.coerce.date().optional(),
  })
  .refine((d) => d.fin >= d.inicio, {
    error: "El fin debe ser posterior al inicio.",
    path: ["fin"],
  })
  .refine((d) => d.fin.getTime() - d.inicio.getTime() <= DURACION_MAXIMA_MS, {
    error: "La duración no puede superar las 8 horas.",
    path: ["fin"],
  });

export type EventoInput = z.infer<typeof eventoSchema>;

export const confirmarConvocatoriaSchema = z.object({
  eventoId: z.string().min(1),
  jugadorId: z.string().min(1),
  confirmacion: z.enum(CONFIRMACIONES),
});

export const resultadoSchema = z.object({
  eventoId: z.string().min(1),
  resultadoLocal: z.coerce.number().int().min(0).max(99),
  resultadoVisitante: z.coerce.number().int().min(0).max(99),
});

/** Acciones que solo reciben el evento (o lo leen aparte del resto del formulario). */
export const eventoIdSchema = z.object({
  eventoId: z.string({ error: "Evento inválido." }).min(1, { error: "Evento inválido." }),
});

/**
 * Cambios a la convocatoria de un evento ya creado. Llega solo lo que el DT tocó,
 * no la lista completa: así una pantalla abierta hace rato no deshace un cambio
 * que no vio.
 */
export const editarConvocatoriaSchema = z
  .object({
    eventoId: z.string({ error: "Evento inválido." }).min(1, { error: "Evento inválido." }),
    agregar: z.array(z.string().min(1)).max(300, { error: "Hay demasiados jugadores." }),
    quitar: z.array(z.string().min(1)).max(300, { error: "Hay demasiados jugadores." }),
  })
  .refine((d) => d.agregar.length + d.quitar.length > 0, {
    error: "No hay cambios para guardar.",
  })
  .refine((d) => !d.agregar.some((id) => d.quitar.includes(id)), {
    error: "Un jugador no puede entrar y salir a la vez.",
  });

export type EditarConvocatoriaInput = z.infer<typeof editarConvocatoriaSchema>;

/** Lista de asistencia del detalle del evento (ver `leerRegistrosAsistencia`). */
export const pasarListaSchema = z.object({
  eventoId: z.string().min(1, { error: "Evento inválido." }),
  registros: z
    .array(z.object({ jugadorId: z.string().min(1), presente: z.boolean() }))
    .min(1, { error: "La lista no tiene jugadores." })
    // Una lista real ronda los 25 convocados; el tope es contra requests armados.
    .max(300, { error: "La lista tiene demasiados jugadores." }),
});

/** Edición de un evento: mismos campos que el alta salvo categoría/convocados/recurrencia. */
export const editarEventoSchema = z
  .object({
    eventoId: z.string().min(1),
    titulo: textoSeguro({ min: 2, max: 120, error: "Título requerido." }),
    canchaId: z.string().optional().or(z.literal("")),
    rival: textoSeguro({ max: 120 }).optional().or(z.literal("")),
    esLocal: z.coerce.boolean().optional(),
    inicio: z.coerce.date({ error: "Fecha de inicio inválida." }),
    fin: z.coerce.date({ error: "Fecha de fin inválida." }),
    notas: textoSeguro({ max: 2000 }).optional().or(z.literal("")),
  })
  .refine((d) => d.fin >= d.inicio, {
    error: "El fin debe ser posterior al inicio.",
    path: ["fin"],
  })
  .refine((d) => d.fin.getTime() - d.inicio.getTime() <= DURACION_MAXIMA_MS, {
    error: "La duración no puede superar las 8 horas.",
    path: ["fin"],
  });

export type EditarEventoInput = z.infer<typeof editarEventoSchema>;

/** Estadística individual de un jugador en un partido. */
export const estadisticaSchema = z.object({
  // Sin valor por defecto a propósito: `undefined` es "este formulario no sabe
  // quién fue titular" y conserva lo guardado; `false` es "lo desmarcó".
  titular: z.boolean().optional(),
  goles: z.coerce.number().int().min(0).max(99).default(0),
  asistencias: z.coerce.number().int().min(0).max(99).default(0),
  amarillas: z.coerce.number().int().min(0).max(2).default(0),
  roja: z.coerce.boolean().optional().default(false),
  azul: z.coerce.boolean().optional().default(false),
});

export type EstadisticaInput = z.infer<typeof estadisticaSchema>;
