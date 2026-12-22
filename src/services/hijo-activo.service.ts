import type { AuthContext } from "@/lib/auth/context";
import { requireRole } from "@/lib/auth/guards";
import { listarHijos } from "@/repositories/jugador.repository";

/**
 * Qué hijo mira el panel de una familia con más de uno. La elección llega del
 * navegador (cookie), así que no se confía en ella: solo vale si es un jugador de
 * la cuenta con el vínculo ya confirmado (`listarHijos`). Un id ajeno, inexistente
 * o viejo cae al primer hijo sin avisar nada más.
 */

export interface HijoSelectorDTO {
  id: string;
  nombre: string;
  apellido: string;
  categoriaNombre: string;
}

export interface HijoActivoDTO {
  hijos: HijoSelectorDTO[];
  activoId: string;
}

/**
 * `null` si la cuenta no tiene ningún hijo confirmado EN SU ESCUELA. Nunca lanza por
 * datos raros: un hijo de otra escuela (dato inconsistente) se ignora, y el panel cae a
 * otro hijo válido o a ninguno, en vez de dejar a la familia sin poder entrar ni
 * cambiar su clave.
 */
export async function resolverHijoActivo(
  ctx: AuthContext,
  preferidoId?: string | null,
): Promise<HijoActivoDTO | null> {
  requireRole(ctx, ["JUGADOR"]);
  const hijos = (await listarHijos(ctx.userId)).filter((h) => h.escuelaId === ctx.escuelaId);
  if (hijos.length === 0) return null;
  const activo = hijos.find((h) => h.id === preferidoId) ?? hijos[0];
  return {
    activoId: activo.id,
    hijos: hijos.map((h) => ({
      id: h.id,
      nombre: h.nombre,
      apellido: h.apellido,
      categoriaNombre: h.categoria.nombre,
    })),
  };
}
