/**
 * Opciones de un selector de horario, con el valor guardado incluido (PURO). Una
 * sesión reprogramada empieza a cualquier minuto (18:37), que no está entre las
 * franjas: sin sumarlo, el selector aparece vacío.
 */
export function opcionesCon(franjas: readonly number[], valor: number): number[] {
  return franjas.includes(valor)
    ? [...franjas]
    : [...franjas, valor].sort((a, b) => a - b);
}
