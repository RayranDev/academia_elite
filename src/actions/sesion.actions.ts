"use server";

import { z } from "zod";
import { ValidationError } from "@/lib/errors";
import { revalidatePath } from "next/cache";
import { requireAuthContext } from "@/lib/auth/session";
import { mapError, type ActionResult } from "@/lib/action-result";
import type { Periodo } from "@/lib/partido/periodos";
import { textoSeguro } from "@/lib/validators/sanitizar";
import * as sesion from "@/services/sesion.service";

/**
 * Modo Sesión (PLAN-UX-DT PR-3 §3.1). A diferencia del resto del repo, estas
 * actions reciben un OBJETO TIPADO en vez de FormData: se invocan desde
 * componentes cliente con `startTransition`, no desde un <form>.
 */

/**
 * Valida con `safeParse` y lanza `ValidationError`: un `ZodError` lo oculta
 * `mapError`, y así a la persona le llega el mensaje del validador.
 */
function validar<T>(schema: z.ZodType<T>, input: unknown): T {
  const resultado = schema.safeParse(input);
  if (!resultado.success) {
    throw new ValidationError(resultado.error.issues[0]?.message ?? "Datos inválidos.");
  }
  return resultado.data;
}

const idsSchema = z.object({
  eventoId: z.string().min(1),
  jugadorId: z.string().min(1),
});

const marcarSchema = idsSchema.extend({
  estado: z.enum(["PRESENTE", "AUSENTE", "JUSTIFICADO"]),
  llegoTarde: z.boolean().optional(),
  salioAntes: z.boolean().optional(),
  antiguedadMs: z.number().min(0).optional(),
});

export async function marcarAsistenciaAction(
  input: z.infer<typeof marcarSchema>,
): Promise<ActionResult<{ vigente: sesion.MarcaVigente | null }>> {
  try {
    const ctx = await requireAuthContext();
    const datos = validar(marcarSchema, input);
    const vigente = await sesion.marcarAsistenciaUnitaria(ctx, datos);
    revalidatePath(`/dt/eventos/${datos.eventoId}`);
    return { ok: true, data: { vigente } };
  } catch (e) {
    return mapError(e);
  }
}

export async function iniciarSesionAction(
  input: { eventoId: string },
): Promise<ActionResult> {
  try {
    const ctx = await requireAuthContext();
    const { eventoId } = validar(z.object({ eventoId: z.string().min(1) }), input);
    await sesion.iniciarSesion(ctx, eventoId);
    revalidatePath(`/dt/eventos/${eventoId}`);
    return { ok: true };
  } catch (e) {
    return mapError(e);
  }
}

/**
 * El DT confirmó, ante el aviso de fecha distinta a la programada, que quiere
 * reprogramar el evento al momento real de ejecución. Sin guard de fecha en el
 * servidor a propósito: es un ajuste de calidad de dato, no control de acceso
 * (el aviso y la decisión ya ocurrieron en el cliente).
 */
export async function reprogramarEIniciarSesionAction(
  input: { eventoId: string },
): Promise<ActionResult> {
  try {
    const ctx = await requireAuthContext();
    const { eventoId } = validar(z.object({ eventoId: z.string().min(1) }), input);
    await sesion.reprogramarEIniciarSesion(ctx, eventoId);
    // La fecha cambió: el detalle, el home "Hoy" y el calendario la leen.
    revalidatePath(`/dt/eventos/${eventoId}`);
    revalidatePath("/dt");
    revalidatePath("/dt/calendario");
    return { ok: true };
  } catch (e) {
    return mapError(e);
  }
}

const cerrarSchema = z.object({
  eventoId: z.string().min(1),
  notaSesion: textoSeguro({ max: 1000 }).optional(),
});

export async function cerrarSesionAction(
  input: z.infer<typeof cerrarSchema>,
): Promise<ActionResult> {
  try {
    const ctx = await requireAuthContext();
    const datos = validar(cerrarSchema, input);
    await sesion.cerrarSesion(ctx, datos);
    revalidatePath(`/dt/eventos/${datos.eventoId}`);
    revalidatePath("/dt");
    return { ok: true };
  } catch (e) {
    return mapError(e);
  }
}

export async function agregarConvocadoAction(
  input: z.infer<typeof idsSchema>,
): Promise<ActionResult> {
  try {
    const ctx = await requireAuthContext();
    const datos = validar(idsSchema, input);
    await sesion.agregarConvocadoEnCancha(ctx, datos);
    revalidatePath(`/dt/eventos/${datos.eventoId}`);
    return { ok: true };
  } catch (e) {
    return mapError(e);
  }
}

const observacionSchema = z.object({
  jugadorId: z.string().min(1),
  eventoId: z.string().min(1).optional(),
  texto: textoSeguro({ min: 1, max: 500, error: "Escribe la observación." }),
  visiblePadre: z.boolean(),
});

export async function crearObservacionAction(
  input: z.infer<typeof observacionSchema>,
): Promise<ActionResult> {
  try {
    const ctx = await requireAuthContext();
    const datos = validar(observacionSchema, input);
    await sesion.crearObservacion(ctx, datos);
    return { ok: true };
  } catch (e) {
    return mapError(e);
  }
}

const golSchema = z.object({
  eventoId: z.string().min(1),
  anotadorId: z.string().min(1).optional(),
  asistenteId: z.string().min(1).optional(),
  esRival: z.boolean(),
  delta: z.union([z.literal(1), z.literal(-1)]),
});

export async function registrarGolAction(
  input: z.infer<typeof golSchema>,
): Promise<ActionResult<{ local: number; visitante: number }>> {
  try {
    const ctx = await requireAuthContext();
    const datos = validar(golSchema, input);
    const marcador = await sesion.registrarGolVivo(ctx, datos);
    revalidatePath(`/dt/eventos/${datos.eventoId}`);
    return { ok: true, data: marcador };
  } catch (e) {
    return mapError(e);
  }
}

const periodoSchema = z.object({
  eventoId: z.string().min(1),
  destino: z.string().min(1),
});

/** Avanza el partido de período (el servicio valida que la transición exista). */
export async function avanzarPeriodoAction(
  input: z.infer<typeof periodoSchema>,
): Promise<ActionResult<{ periodo: Periodo; periodoIniciadoAt: string | null }>> {
  try {
    const ctx = await requireAuthContext();
    const datos = validar(periodoSchema, input);
    const res = await sesion.avanzarPeriodoPartido(ctx, datos);
    revalidatePath(`/dt/eventos/${datos.eventoId}`);
    return { ok: true, data: res };
  } catch (e) {
    return mapError(e);
  }
}

const penalSchema = z.object({
  eventoId: z.string().min(1),
  esRival: z.boolean(),
  delta: z.union([z.literal(1), z.literal(-1)]),
});

export async function registrarPenalAction(
  input: z.infer<typeof penalSchema>,
): Promise<ActionResult<{ local: number; visitante: number }>> {
  try {
    const ctx = await requireAuthContext();
    const datos = validar(penalSchema, input);
    const marcador = await sesion.registrarPenalVivo(ctx, datos);
    revalidatePath(`/dt/eventos/${datos.eventoId}`);
    return { ok: true, data: marcador };
  } catch (e) {
    return mapError(e);
  }
}

const tarjetaSchema = idsSchema.extend({
  amarillas: z.number().int().min(0).max(2),
  roja: z.boolean(),
});

export async function fijarTarjetasAction(
  input: z.infer<typeof tarjetaSchema>,
): Promise<ActionResult> {
  try {
    const ctx = await requireAuthContext();
    const datos = validar(tarjetaSchema, input);
    await sesion.fijarTarjetasJugador(ctx, datos);
    revalidatePath(`/dt/eventos/${datos.eventoId}`);
    return { ok: true };
  } catch (e) {
    return mapError(e);
  }
}
