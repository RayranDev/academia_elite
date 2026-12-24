/**
 * ¿Se puede escribir un correo en el log cuando no hay `RESEND_API_KEY`? Los
 * correos llevan códigos y enlaces de acceso: en un servidor de producción mal
 * configurado quedarían a la vista de quien lea sus logs. Por eso ahí hay que
 * pedirlo a propósito (`EMAIL_EN_CONSOLA=1`, que solo pone el entorno de QA).
 */
export function correoEnConsola(env: Record<string, string | undefined>): boolean {
  return env.NODE_ENV !== "production" || env.EMAIL_EN_CONSOLA === "1";
}
