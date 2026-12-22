import type { AuthContext } from "@/lib/auth/context";
import { assertOwnPlayer, assertTenant, requireRole } from "@/lib/auth/guards";
import { ValidationError } from "@/lib/errors";
import { listarHijos } from "@/repositories/jugador.repository";
import { obtenerUserSeguro } from "@/repositories/user.repository";

/** El jugador de ESTA familia (padre/tutor o su cuenta), en su escuela. */
export async function cargarJugadorPropio(ctx: AuthContext, jugadorId: string) {
  requireRole(ctx, ["JUGADOR"]);
  const hijos = await listarHijos(ctx.userId);
  assertOwnPlayer(
    ctx,
    jugadorId,
    hijos.map((h) => h.id),
  );
  const propio = hijos.find((h) => h.id === jugadorId)!;
  assertTenant(ctx, propio.escuelaId);
  return propio;
}

export async function correoVerificado(userId: string): Promise<boolean> {
  return !!(await obtenerUserSeguro(userId))?.emailVerificado;
}

/** `para` encabeza el mensaje: qué es lo que la cuenta no puede hacer todavía. */
export async function exigirCorreoVerificado(userId: string, para: string): Promise<void> {
  if (await correoVerificado(userId)) return;
  throw new ValidationError(
    `${para} primero verifica tu correo: pide el código e ingrésalo en tu perfil.`,
  );
}
