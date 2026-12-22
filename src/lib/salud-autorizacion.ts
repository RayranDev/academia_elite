/**
 * La autorización de datos de salud vale solo si la otorgó la familia. El valor
 * guardado por sí solo (`autorizaDatosSalud`) puede venir de la escuela, de antes
 * de que solo la familia pudiera autorizar; por eso TODA lectura y escritura de
 * salud pasa por acá y un test guardián impide leer la columna por fuera.
 *
 * Nada se borra: lo que la escuela había registrado queda guardado y oculto hasta
 * que la familia autorice.
 */

export interface ConAutorizacionDeSalud {
  autorizaDatosSalud: boolean;
  saludDecididaPorFamiliaEn: Date | null;
}

export function saludAutorizada(j: ConAutorizacionDeSalud): boolean {
  return j.autorizaDatosSalud && j.saludDecididaPorFamiliaEn != null;
}

/** La misma regla como condición de consulta. */
export const DONDE_SALUD_AUTORIZADA = {
  autorizaDatosSalud: true,
  saludDecididaPorFamiliaEn: { not: null },
} as const;

/** La escuela la había registrado y la familia todavía no ha decidido. */
export function registroDeEscuelaSinEfecto(j: ConAutorizacionDeSalud): boolean {
  return j.autorizaDatosSalud && j.saludDecididaPorFamiliaEn == null;
}
