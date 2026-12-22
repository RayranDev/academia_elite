/**
 * Forma canónica de un correo para saber si dos escrituras distintas llegan al mismo
 * buzón. Solo sirve para COMPARAR (nunca se guarda ni se muestra): el correo real de
 * una cuenta se guarda tal como lo escribió quien lo cargó.
 *
 * - minúsculas y sin espacios;
 * - sin la etiqueta `+algo` de la parte local (`ana+hijo@x.co` llega a `ana@x.co`);
 * - en Gmail los puntos de la parte local no cuentan, y `googlemail.com` es `gmail.com`.
 */
const DOMINIOS_GMAIL = new Set(["gmail.com", "googlemail.com"]);

export function normalizarCorreo(correo: string): string {
  const limpio = correo.trim().toLowerCase();
  const arroba = limpio.lastIndexOf("@");
  if (arroba <= 0) return limpio;
  let local = limpio.slice(0, arroba);
  let dominio = limpio.slice(arroba + 1);
  const mas = local.indexOf("+");
  if (mas > 0) local = local.slice(0, mas);
  if (DOMINIOS_GMAIL.has(dominio)) {
    local = local.replaceAll(".", "");
    dominio = "gmail.com";
  }
  return `${local}@${dominio}`;
}

/** ¿Los dos correos llegan al mismo buzón (salvo variantes obvias)? */
export function mismoBuzon(a: string, b: string): boolean {
  return normalizarCorreo(a) === normalizarCorreo(b);
}
