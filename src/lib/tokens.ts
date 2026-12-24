import { createHash, randomInt, timingSafeEqual } from "node:crypto";

/**
 * Tokens de un solo uso para flujos de correo. Regla de oro: en la BD se guarda
 * solo el HASH (SHA-256) del token; el texto plano viaja únicamente en el correo.
 * Así, una filtración de la tabla no permite usar los tokens.
 */

/** Intentos fallidos que admite un código antes de dejar de servir. */
export const MAX_INTENTOS_CODIGO = 5;

/** Código de 6 dígitos para todos los flujos de correo: se teclea, no es un enlace. */
export function generarOtp(): string {
  // 0–999999 con padding; `randomInt` es criptográfico y reparte parejo.
  return randomInt(1_000_000).toString().padStart(6, "0");
}

/** Hash determinista para guardar/buscar el token sin exponer el texto. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Hash de un código de 6 dígitos. Incluye al usuario para que `tokenHash` (@unique) no
 * choque entre dos personas que reciben el mismo código.
 */
export function hashCodigo(userId: string, codigo: string): string {
  return hashToken(`${userId}:${codigo}`);
}

/** ¿Son el mismo hash? En tiempo constante: lo que tarda no dice cuánto coincide. */
export function mismoHash(a: string, b: string): boolean {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
}
