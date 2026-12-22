/**
 * Lo único que se muestra a una familia con el acceso suspendido: por cada hijo,
 * qué tiene autorizado, para poder retirarlo. Ningún otro dato.
 */
import type { AuthContext } from "@/lib/auth/context";
import { requireRole } from "@/lib/auth/guards";
import { saludAutorizada } from "@/lib/salud-autorizacion";
import { listarHijos } from "@/repositories/jugador.repository";

export interface PrivacidadJugadorDTO {
  jugadorId: string;
  nombre: string;
  foto: boolean;
  salud: boolean;
}

export async function obtenerPrivacidadDeMisJugadores(
  ctx: AuthContext,
): Promise<PrivacidadJugadorDTO[]> {
  requireRole(ctx, ["JUGADOR"]);
  const hijos = await listarHijos(ctx.userId);
  return hijos
    .filter((h) => h.escuelaId === ctx.escuelaId)
    .map((h) => ({
      jugadorId: h.id,
      nombre: `${h.nombre} ${h.apellido}`,
      foto: h.consentimientoFoto,
      salud: saludAutorizada(h),
    }));
}
