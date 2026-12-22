import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Prueba de que este navegador fijó o usó la contraseña VIGENTE de una cuenta de
 * familia (al registrarse, o al recuperarla con un código del buzón). Solo sirve
 * para que el reintento de vínculo de esa familia no dependa del tope que
 * cualquiera puede gastar; no abre sesión ni reemplaza a la contraseña.
 *
 * Firmada con `AUTH_SECRET` sobre el hash: cambia la contraseña y deja de valer.
 */

export const COOKIE_PRUEBA_DE_CLAVE = "ae_prueba_clave";

export function firmarPruebaDeClave(cuentaId: string, passwordHash: string): string | undefined {
  const secreto = process.env.AUTH_SECRET;
  if (!secreto) return undefined;
  return createHmac("sha256", secreto)
    .update(`prueba-de-clave:${cuentaId}:${passwordHash}`)
    .digest("hex");
}

export function pruebaDeClaveValida(
  prueba: string | undefined,
  cuentaId: string,
  passwordHash: string,
): boolean {
  const esperada = firmarPruebaDeClave(cuentaId, passwordHash);
  if (!prueba || !esperada) return false;
  const recibida = Buffer.from(prueba);
  const correcta = Buffer.from(esperada);
  return recibida.length === correcta.length && timingSafeEqual(recibida, correcta);
}
