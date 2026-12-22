"use server";

import { AuthError } from "next-auth";
import { signIn, signOut } from "@/auth";
import { borrarHijoActivo } from "@/lib/auth/cookie-hijo-activo";
import { loginSchema } from "@/lib/validators/auth";
import { mapError, type ActionResult } from "@/lib/action-result";
import { esLimiteDeIntentos } from "@/lib/auth/limite-login";
import {
  esEscuelaInactiva,
  MENSAJE_ESCUELA_INACTIVA,
} from "@/lib/auth/escuela-inactiva";
import {
  esVinculoRechazado,
  MENSAJE_VINCULO_RECHAZADO,
} from "@/lib/auth/vinculo-rechazado";
import { panelPorRol } from "@/lib/auth/session";
import { rolPorEmail } from "@/services/otp.service";
import type { Rol } from "@/types";

// Alias sobre el contrato canónico de `@/lib/action-result` (Sección 5
// AGENTS.md): `redirectTo` va dentro de `data`, no en la raíz.
export type LoginResult = ActionResult<{ redirectTo: string }>;

/**
 * Login (Capa 2): valida con Zod y delega en Auth.js. El tope de intentos (5/min
 * por IP+email y el tope por correo) vive en el `authorize` de `src/auth.ts`, que
 * es por donde pasa TAMBIÉN el endpoint /api/auth/callback: acá solo se traduce
 * ese error al mensaje de siempre, sin contar el intento dos veces. Mensajes de
 * error genéricos (no revela cuentas); las excepciones (escuela inactiva y
 * vínculo rechazado) solo se informan a quien acertó sus credenciales.
 */
export async function loginAction(
  _prev: LoginResult | undefined,
  formData: FormData,
): Promise<LoginResult> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { ok: false, error: "Credenciales inválidas." };
  }

  try {
    try {
      await signIn("credentials", {
        email: parsed.data.email,
        password: parsed.data.password,
        redirect: false,
      });
    } catch (error) {
      if (esLimiteDeIntentos(error)) {
        return {
          ok: false,
          error: "Demasiados intentos. Espera un momento e inténtalo de nuevo.",
        };
      }
      if (esEscuelaInactiva(error)) {
        return { ok: false, error: MENSAJE_ESCUELA_INACTIVA };
      }
      if (esVinculoRechazado(error)) {
        return { ok: false, error: MENSAJE_VINCULO_RECHAZADO };
      }
      if (error instanceof AuthError) {
        return { ok: false, error: "Credenciales inválidas." };
      }
      throw error;
    }

    // Login correcto: resolvemos el panel destino según el rol del usuario.
    const rol = await rolPorEmail(parsed.data.email);
    const redirectTo = rol ? panelPorRol(rol as Rol) : "/login";
    return { ok: true, data: { redirectTo } };
  } catch (e) {
    return mapError(e);
  }
}

export async function logoutAction(): Promise<void> {
  await borrarHijoActivo();
  await signOut({ redirectTo: "/login" });
}
