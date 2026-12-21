import { CredentialsSignin } from "next-auth";

/**
 * Ingreso de una cuenta cuya escuela está inactiva (`Escuela.activa = false`).
 * Se lanza desde `authorize` SOLO después de validar la contraseña o el código:
 * quien no acierta las credenciales recibe la respuesta genérica de siempre y no
 * se entera del estado de ninguna escuela.
 *
 * Las sesiones ya abiertas se revocan aparte, en `src/lib/auth/session.ts`.
 */

/** Código que viaja en `?code=` si el endpoint de Auth.js rechaza el ingreso. */
export const CODIGO_ESCUELA_INACTIVA = "escuela_inactiva";

export const MENSAJE_ESCUELA_INACTIVA =
  "Tu escuela está inactiva en Academia Élite, por eso no puedes ingresar. Comunícate con la administración de tu escuela.";

/** Hereda de `CredentialsSignin` para que Auth.js lo trate como un fallo de login. */
export class EscuelaInactivaError extends CredentialsSignin {
  code = CODIGO_ESCUELA_INACTIVA;
}

export function esEscuelaInactiva(error: unknown): boolean {
  return error instanceof CredentialsSignin && error.code === CODIGO_ESCUELA_INACTIVA;
}
