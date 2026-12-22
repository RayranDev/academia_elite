"use server";

import { headers } from "next/headers";
import { signIn } from "@/auth";
import { mapError, type ActionResult } from "@/lib/action-result";
import { guardarPruebaDeClave, leerPruebaDeClave } from "@/lib/auth/cookie-de-prueba";
import { ValidationError } from "@/lib/errors";
import { ipCliente } from "@/lib/ip-cliente";
import { rateLimit } from "@/lib/rate-limit";
import { registroSchema, vincularHijoSchema } from "@/lib/validators/registro";
import { registrarConCodigo, registrarPadreYVincular } from "@/services/registro.service";
import { emitirVerificacion } from "@/services/recuperacion.service";

/** Envía (best-effort) el código de verificación. No falla el registro. */
async function avisarVerificacion(email: string): Promise<void> {
  try {
    await emitirVerificacion(email);
  } catch (e) {
    console.error("[registro] no se pudo enviar la verificación:", e);
  }
}

// El registro con código es una pre-autorización: la familia ya trae un código
// válido emitido por la escuela. Por eso, tras crear la cuenta, la dejamos dentro
// (auto-login) y la llevamos a su hub, en vez de mandarla de vuelta al login.
type RegistroResult = ActionResult<{ redirectTo: string }>;

function primerError(issues: { message: string }[]): string {
  return issues[0]?.message ?? "Datos inválidos.";
}

/** Auto-registro del padre con código (público, rate-limited). */
export async function registrarConCodigoAction(
  _prev: RegistroResult | undefined,
  formData: FormData,
): Promise<RegistroResult> {
  try {
    const ip = ipCliente(await headers());
    const limit = await rateLimit(`registro:${ip}`, 5, 60 * 60 * 1000);
    if (!limit.ok) {
      throw new ValidationError("Demasiados intentos. Inténtalo más tarde.");
    }

    const parsed = registroSchema.safeParse(
      Object.fromEntries(formData.entries()),
    );
    if (!parsed.success) {
      throw new ValidationError(primerError(parsed.error.issues));
    }
    await registrarConCodigo(parsed.data);
    await avisarVerificacion(parsed.data.padreEmail);
    await signIn("credentials", {
      email: parsed.data.padreEmail,
      password: parsed.data.password,
      redirect: false,
    });
    return { ok: true, data: { redirectTo: "/jugador" } };
  } catch (e) {
    return mapError(e);
  }
}

/** Registro del padre vinculándose a un hijo existente (público, rate-limited). */
export async function vincularHijoAction(
  _prev: RegistroResult | undefined,
  formData: FormData,
): Promise<RegistroResult> {
  try {
    const ip = ipCliente(await headers());
    const limit = await rateLimit(`vincular:${ip}`, 5, 60 * 60 * 1000);
    if (!limit.ok) {
      throw new ValidationError("Demasiados intentos. Inténtalo más tarde.");
    }

    const parsed = vincularHijoSchema.safeParse(
      Object.fromEntries(formData.entries()),
    );
    if (!parsed.success) {
      throw new ValidationError(primerError(parsed.error.issues));
    }
    // El tope del reintento de una cuenta rechazada vive en el servicio: por
    // correo y acá, cualquiera que lo sepa podría dejar afuera a la familia.
    const { pruebaDeClave } = await registrarPadreYVincular(
      parsed.data,
      await leerPruebaDeClave(),
    );
    await guardarPruebaDeClave(pruebaDeClave);
    await avisarVerificacion(parsed.data.padreEmail);
    await signIn("credentials", {
      email: parsed.data.padreEmail,
      password: parsed.data.password,
      redirect: false,
    });
    // La cuenta entra, pero hasta que la escuela confirme solo ve la espera.
    return { ok: true, data: { redirectTo: "/esperando-confirmacion" } };
  } catch (e) {
    return mapError(e);
  }
}
