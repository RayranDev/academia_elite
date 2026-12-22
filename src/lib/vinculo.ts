/**
 * ÚNICO lugar que decide si un jugador es de una cuenta de familia.
 *
 * Quien vincula un jugador que ya existía (código de escuela y de jugador) queda
 * «por confirmar» hasta que la escuela lo apruebe, y hasta entonces esa cuenta no
 * ve NADA del jugador ni recibe nada sobre él. La marca es del acudiente
 * (`padreUserId`): la cuenta propia del jugador no cambia.
 *
 * Toda comparación o consulta por `padreUserId` / `cuentaUserId` pasa por estas
 * funciones; `tests/unit/vinculo-guardian.test.ts` falla si aparece otra.
 */

export interface VinculosDelJugador {
  padreUserId: string | null;
  cuentaUserId: string | null;
  vinculoPorConfirmarDesde: Date | null;
}

export function esperaConfirmacion(j: { vinculoPorConfirmarDesde: Date | null }): boolean {
  return j.vinculoPorConfirmarDesde != null;
}

/** El acudiente, solo si su vínculo ya vale. */
export function acudienteConfirmado(
  j: Pick<VinculosDelJugador, "padreUserId" | "vinculoPorConfirmarDesde">,
): string | null {
  return esperaConfirmacion(j) ? null : j.padreUserId;
}

/** Cuentas que pueden ver al jugador y recibir avisos sobre él. */
export function cuentasDelJugador(j: VinculosDelJugador): string[] {
  return [
    ...new Set(
      [acudienteConfirmado(j), j.cuentaUserId].filter((id): id is string => !!id),
    ),
  ];
}

export function esDeLaCuenta(userId: string, j: VinculosDelJugador): boolean {
  return cuentasDelJugador(j).includes(userId);
}

/** La misma regla como condición de consulta. */
export function dondeEsDeLaCuenta(userId: string) {
  return {
    OR: [
      { padreUserId: userId, vinculoPorConfirmarDesde: null },
      { cuentaUserId: userId },
    ],
  };
}

/**
 * Cualquier vínculo, confirmado o no. Solo para limitar lo que se puede hacer con
 * la cuenta (desactivarla al rechazar, reiniciarla un entrenador); nunca para dar
 * acceso.
 */
export function dondeEstaVinculada(userId: string) {
  return { OR: [{ padreUserId: userId }, { cuentaUserId: userId }] };
}

/** Los datos del acudiente tampoco se tratan como «la familia» mientras espera. */
export function sinFamiliaPorConfirmar<
  T extends { vinculoPorConfirmarDesde: Date | null; padre: unknown },
>(j: T): T {
  return esperaConfirmacion(j) ? { ...j, padre: null } : j;
}
