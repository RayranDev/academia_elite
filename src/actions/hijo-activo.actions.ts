"use server";

import { z } from "zod";
import { requireAuthContext } from "@/lib/auth/session";
import { guardarHijoActivo } from "@/lib/auth/cookie-hijo-activo";
import { mapError, type ActionResult } from "@/lib/action-result";
import { ValidationError } from "@/lib/errors";
import { resolverHijoActivo } from "@/services/hijo-activo.service";

// Frontera del selector de hijo: sesión + Zod. Qué hijos son de la cuenta lo
// decide el servicio; aquí solo se guarda la preferencia si coincide.

const eleccionSchema = z.object({ jugadorId: z.string().trim().min(1).max(64) });

/** Un solo mensaje para un id ajeno, inexistente o por confirmar: no delata cuál. */
const NO_SE_PUDO = "No pudimos cambiar de jugador. Recarga la página e inténtalo de nuevo.";

export async function elegirHijoActivoAction(formData: FormData): Promise<ActionResult> {
  try {
    const ctx = await requireAuthContext();
    const parsed = eleccionSchema.safeParse({ jugadorId: formData.get("jugadorId") });
    if (!parsed.success) throw new ValidationError(NO_SE_PUDO);
    const { jugadorId } = parsed.data;
    const hijo = await resolverHijoActivo(ctx, jugadorId);
    if (hijo?.activoId !== jugadorId) throw new ValidationError(NO_SE_PUDO);
    await guardarHijoActivo(jugadorId);
    return { ok: true };
  } catch (e) {
    return mapError(e);
  }
}
