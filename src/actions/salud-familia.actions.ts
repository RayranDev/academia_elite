"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAuthContext } from "@/lib/auth/session";
import { mapError, type ActionResult } from "@/lib/action-result";
import { ValidationError } from "@/lib/errors";
import { fichaMedicaFamiliaSchema } from "@/lib/validators/gestion";
import * as servicio from "@/services/salud-familia.service";

// Frontera de los datos de salud que carga la familia: sesión + Zod. Propiedad
// del jugador, correo verificado, autorización y auditoría viven en el servicio.

const autorizacionSchema = z.object({
  jugadorId: z.string().min(1),
  autoriza: z.enum(["true", "false"]),
});

function revalidar(jugadorId: string) {
  revalidatePath("/jugador/perfil");
  revalidatePath(`/dt/jugadores/${jugadorId}`);
  revalidatePath("/escuela/jugadores");
  revalidatePath("/admin/escuelas", "layout");
}

export async function actualizarAutorizacionSaludAction(
  formData: FormData,
): Promise<ActionResult<{ autoriza: boolean }>> {
  try {
    const ctx = await requireAuthContext();
    const parsed = autorizacionSchema.safeParse({
      jugadorId: formData.get("jugadorId"),
      autoriza: formData.get("autoriza"),
    });
    if (!parsed.success) throw new ValidationError("Datos inválidos.");
    const autoriza = parsed.data.autoriza === "true";
    await servicio.actualizarAutorizacionSalud(ctx, parsed.data.jugadorId, autoriza);
    revalidar(parsed.data.jugadorId);
    return { ok: true, data: { autoriza } };
  } catch (e) {
    return mapError(e);
  }
}

export async function actualizarFichaMedicaFamiliaAction(
  formData: FormData,
): Promise<ActionResult> {
  try {
    const ctx = await requireAuthContext();
    const campo = (nombre: string) => formData.get(nombre) ?? "";
    const parsed = fichaMedicaFamiliaSchema.safeParse({
      jugadorId: campo("jugadorId"),
      eps: campo("eps"),
      rh: campo("rh"),
      alergias: campo("alergias"),
      condicionesMedicas: campo("condicionesMedicas"),
      aptoMedicoVence: campo("aptoMedicoVence"),
      contactoEmergenciaNombre: campo("contactoEmergenciaNombre"),
      contactoEmergenciaTelefono: campo("contactoEmergenciaTelefono"),
      contactoEmergenciaParentesco: campo("contactoEmergenciaParentesco"),
      huella: campo("huella"),
    });
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "Datos inválidos.");
    }
    await servicio.actualizarFichaMedicaFamilia(ctx, parsed.data);
    revalidar(parsed.data.jugadorId);
    return { ok: true };
  } catch (e) {
    return mapError(e);
  }
}
