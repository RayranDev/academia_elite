"use server";

import { revalidatePath } from "next/cache";
import { requireAuthContext } from "@/lib/auth/session";
import type { AuthContext } from "@/lib/auth/context";
import { mapError, type ActionResult } from "@/lib/action-result";
import { ValidationError } from "@/lib/errors";
import { actualizarConsentimiento } from "@/services/foto.service";
import { actualizarAutorizacionSalud } from "@/services/salud-familia.service";

// Las únicas escrituras abiertas a una familia bloqueada: RETIRAR autorizaciones.
// El valor no viene del formulario: por acá no se puede otorgar nada.

async function retirar(
  formData: FormData,
  operacion: (ctx: AuthContext, jugadorId: string) => Promise<void>,
): Promise<ActionResult> {
  try {
    const ctx = await requireAuthContext({ permitirBloqueado: true });
    const jugadorId = formData.get("jugadorId");
    if (typeof jugadorId !== "string" || !jugadorId) {
      throw new ValidationError("Jugador inválido.");
    }
    await operacion(ctx, jugadorId);
    revalidatePath("/bloqueado/privacidad");
    revalidatePath("/jugador/perfil");
    return { ok: true };
  } catch (e) {
    return mapError(e);
  }
}

export async function retirarAutorizacionFotoAction(formData: FormData): Promise<ActionResult> {
  return retirar(formData, (ctx, id) => actualizarConsentimiento(ctx, id, false));
}

export async function retirarAutorizacionSaludBloqueadaAction(
  formData: FormData,
): Promise<ActionResult> {
  return retirar(formData, (ctx, id) => actualizarAutorizacionSalud(ctx, id, false));
}
