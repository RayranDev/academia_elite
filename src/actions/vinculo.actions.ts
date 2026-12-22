"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAuthContext } from "@/lib/auth/session";
import { mapError, type ActionResult } from "@/lib/action-result";
import { ValidationError } from "@/lib/errors";
import { ipCliente } from "@/lib/ip-cliente";
import { cancelarSolicitudHijoSchema, sumarHijoSchema } from "@/lib/validators/registro";
import * as servicio from "@/services/vinculo.service";

// Frontera de la confirmación de vínculos: sesión + Zod. Rol, escuela y
// auditoría viven en el servicio.

const resolucionSchema = z.object({
  jugadorId: z.string().min(1),
  solicitanteId: z.string().min(1),
  decision: z.enum(["confirmar", "rechazar"]),
});

export async function resolverVinculoAction(
  formData: FormData,
): Promise<ActionResult<{ mensaje: string }>> {
  try {
    const ctx = await requireAuthContext();
    const parsed = resolucionSchema.safeParse({
      jugadorId: formData.get("jugadorId"),
      solicitanteId: formData.get("solicitanteId"),
      decision: formData.get("decision"),
    });
    if (!parsed.success) throw new ValidationError("Datos inválidos.");
    const { jugadorId, solicitanteId, decision } = parsed.data;

    let mensaje: string;
    if (decision === "confirmar") {
      await servicio.confirmarVinculo(ctx, jugadorId, solicitanteId);
      mensaje = "Vínculo confirmado. La familia ya puede ver al jugador.";
    } else {
      const { cuentaDesactivada } = await servicio.rechazarVinculo(ctx, jugadorId, solicitanteId);
      mensaje = cuentaDesactivada
        ? "Vínculo rechazado. La cuenta quedó desactivada; la familia puede volver a registrarse con el mismo correo y contraseña."
        : "Vínculo rechazado.";
    }
    revalidatePath("/escuela", "layout");
    return { ok: true, data: { mensaje } };
  } catch (e) {
    return mapError(e);
  }
}

/** Una cuenta de familia ya registrada pide sumar a otro jugador con su código. */
export async function sumarOtroHijoAction(
  formData: FormData,
): Promise<ActionResult<{ mensaje: string }>> {
  try {
    const ctx = await requireAuthContext();
    const parsed = sumarHijoSchema.safeParse({
      codigoJugador: formData.get("codigoJugador"),
      declaraAcudiente: formData.get("declaraAcudiente"),
    });
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "Datos inválidos.");
    }
    const ip = ipCliente(await headers());
    const res = await servicio.solicitarVinculoDeOtroHijo(
      ctx,
      { codigoJugador: parsed.data.codigoJugador },
      ip,
    );
    revalidatePath("/jugador", "layout");
    return { ok: true, data: res };
  } catch (e) {
    return mapError(e);
  }
}

/** La familia retira una solicitud suya que la escuela todavía no confirmó. */
export async function cancelarSolicitudDeHijoAction(
  formData: FormData,
): Promise<ActionResult<{ mensaje: string }>> {
  try {
    const ctx = await requireAuthContext();
    const parsed = cancelarSolicitudHijoSchema.safeParse({
      codigoJugador: formData.get("codigoJugador"),
    });
    if (!parsed.success) throw new ValidationError("Datos inválidos.");
    const res = await servicio.cancelarSolicitudDeOtroHijo(ctx, {
      codigoJugador: parsed.data.codigoJugador,
    });
    revalidatePath("/jugador", "layout");
    return { ok: true, data: res };
  } catch (e) {
    return mapError(e);
  }
}
