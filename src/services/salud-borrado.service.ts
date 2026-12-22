/**
 * Borrado definitivo del historial de salud de un jugador (ficha médica, medidas
 * y lesiones) cuando la familia lo pide. No toca el contacto de emergencia, el
 * pie hábil ni la autorización.
 *
 * Solo el Súper Admin, con una sesión de soporte de esa escuela que permita
 * escribir y con motivo. El `AuditLog` no guarda nada de lo borrado.
 */
import type { AuthContext } from "@/lib/auth/context";
import {
  assertMotivoSoporte,
  escuelaDeTrabajo,
  assertSoportePuedeEscribir,
  assertTenant,
  requireRole,
} from "@/lib/auth/guards";
import { NotFoundError } from "@/lib/errors";
import { borrarHistorialDeSalud } from "@/repositories/ficha-fisica.repository";
import { obtenerJugadorGestion } from "@/repositories/jugador.repository";

export async function eliminarHistorialDeSalud(
  ctx: AuthContext,
  jugadorId: string,
  motivo: string,
): Promise<void> {
  requireRole(ctx, ["SUPER_ADMIN"]);
  assertMotivoSoporte(ctx, motivo);
  assertSoportePuedeEscribir(ctx);
  const jugador = await obtenerJugadorGestion(escuelaDeTrabajo(ctx), jugadorId);
  if (!jugador) throw new NotFoundError("Jugador no encontrado.");
  assertTenant(ctx, jugador.escuelaId);

  // El borrado no se puede deshacer: su auditoría va en la misma transacción.
  await borrarHistorialDeSalud(jugador.escuelaId, jugador.id, {
    actorId: ctx.userId,
    actorRol: ctx.rol,
    accion: "ELIMINAR_HISTORIAL_SALUD",
    entidad: "Jugador",
    entidadId: jugador.id,
    escuelaId: jugador.escuelaId,
    motivo,
  });
}
