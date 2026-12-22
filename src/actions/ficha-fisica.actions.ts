"use server";

import { revalidatePath } from "next/cache";
import { requireAuthContext } from "@/lib/auth/session";
import type { AuthContext } from "@/lib/auth/context";
import { mapError, type ActionResult } from "@/lib/action-result";
import { ValidationError } from "@/lib/errors";
import {
  eliminarHistorialDesdeFormData,
  eliminarHistorialSchema,
  eliminarRegistroDesdeFormData,
  eliminarRegistroSchema,
  lesionDesdeFormData,
  lesionSchema,
  medicionDesdeFormData,
  medicionSchema,
  pieHabilDesdeFormData,
  pieHabilSchema,
  regresoLesionDesdeFormData,
  regresoLesionSchema,
} from "@/lib/validators/ficha-fisica";
import * as servicio from "@/services/ficha-fisica.service";
import type { FichaFisicaDTO } from "@/services/ficha-fisica.service";
import { eliminarHistorialDeSalud } from "@/services/salud-borrado.service";

// Frontera de la ficha física: sesión + Zod. Roles, tenant, consentimiento y
// auditoría viven en el servicio.

interface Esquema<T> {
  safeParse(
    valor: unknown,
  ): { success: true; data: T } | { success: false; error: { issues: { message: string }[] } };
}

async function escribir<T extends { jugadorId: string }>(
  esquema: Esquema<T>,
  valores: unknown,
  operacion: (ctx: AuthContext, data: T) => Promise<void>,
): Promise<ActionResult> {
  try {
    const ctx = await requireAuthContext();
    const parsed = esquema.safeParse(valores);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "Datos inválidos.");
    }
    await operacion(ctx, parsed.data);
    revalidatePath(`/dt/jugadores/${parsed.data.jugadorId}`);
    revalidatePath("/escuela/jugadores");
    revalidatePath("/admin/escuelas", "layout");
    revalidatePath("/jugador/perfil");
    return { ok: true };
  } catch (e) {
    return mapError(e);
  }
}

/** Se pide al abrir el modal (no con la lista): es una lectura de salud auditada. */
export async function obtenerFichaFisicaAction(
  jugadorId: string,
): Promise<ActionResult<FichaFisicaDTO>> {
  try {
    const ctx = await requireAuthContext();
    return { ok: true, data: await servicio.obtenerFichaFisica(ctx, jugadorId) };
  } catch (e) {
    return mapError(e);
  }
}

export async function registrarMedicionAction(formData: FormData): Promise<ActionResult> {
  return escribir(medicionSchema, medicionDesdeFormData(formData), servicio.registrarMedicion);
}

export async function eliminarMedicionAction(formData: FormData): Promise<ActionResult> {
  return escribir(eliminarRegistroSchema, eliminarRegistroDesdeFormData(formData), (ctx, d) =>
    servicio.eliminarMedicion(ctx, d.jugadorId, d.registroId),
  );
}

export async function registrarLesionAction(formData: FormData): Promise<ActionResult> {
  return escribir(lesionSchema, lesionDesdeFormData(formData), servicio.registrarLesion);
}

export async function registrarRegresoLesionAction(formData: FormData): Promise<ActionResult> {
  return escribir(
    regresoLesionSchema,
    regresoLesionDesdeFormData(formData),
    servicio.registrarRegresoDeLesion,
  );
}

export async function eliminarLesionAction(formData: FormData): Promise<ActionResult> {
  return escribir(eliminarRegistroSchema, eliminarRegistroDesdeFormData(formData), (ctx, d) =>
    servicio.eliminarLesion(ctx, d.jugadorId, d.registroId),
  );
}

export async function actualizarPieHabilAction(formData: FormData): Promise<ActionResult> {
  return escribir(pieHabilSchema, pieHabilDesdeFormData(formData), (ctx, d) =>
    servicio.actualizarPieHabil(ctx, d.jugadorId, d.pieHabil),
  );
}

export async function eliminarHistorialSaludAction(formData: FormData): Promise<ActionResult> {
  return escribir(eliminarHistorialSchema, eliminarHistorialDesdeFormData(formData), (ctx, d) =>
    eliminarHistorialDeSalud(ctx, d.jugadorId, d.motivo),
  );
}
