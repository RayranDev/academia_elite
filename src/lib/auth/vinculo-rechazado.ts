import { CredentialsSignin } from "next-auth";

/**
 * Ingreso de una cuenta desactivada porque la escuela no confirmó su vínculo. Se
 * lanza desde `authorize` SOLO después de validar la contraseña, igual que el de
 * escuela inactiva: quien no la acierta recibe la respuesta genérica.
 */

export const CODIGO_VINCULO_RECHAZADO = "vinculo_rechazado";

export const MENSAJE_VINCULO_RECHAZADO =
  "La escuela no confirmó la solicitud de vínculo hecha con este correo, por eso la cuenta está desactivada. Revisa con la escuela el código del jugador y vuelve a registrarte desde «Regístrate» con este mismo correo y contraseña.";

export class VinculoRechazadoError extends CredentialsSignin {
  code = CODIGO_VINCULO_RECHAZADO;
}

export function esVinculoRechazado(error: unknown): boolean {
  return error instanceof CredentialsSignin && error.code === CODIGO_VINCULO_RECHAZADO;
}
