import { verifyPassword } from "@/lib/auth/password";
import { huellaDePassword } from "@/lib/auth/huella-password";
import { EscuelaInactivaError } from "@/lib/auth/escuela-inactiva";
import { VinculoRechazadoError } from "@/lib/auth/vinculo-rechazado";
import { buscarCredencialesPorEmail } from "@/repositories/user.repository";
import type { Rol } from "@/types";

/**
 * Valida el ingreso con contraseña. Devuelve `null` ante cualquier credencial
 * errada, sin distinguir el motivo. La escuela inactiva y el vínculo rechazado
 * se explican solo cuando la contraseña ya quedó validada.
 */
export async function validarIngresoConClave(email: string, password: string) {
  const user = await buscarCredencialesPorEmail(email);
  if (!user || (!user.activo && !user.desactivadaPorRechazoEn)) return null;

  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) return null;
  if (user.escuela && !user.escuela.activa) throw new EscuelaInactivaError();
  if (!user.activo) throw new VinculoRechazadoError();

  return {
    id: user.id,
    email: user.email,
    name: user.nombre,
    rol: user.rol as Rol,
    escuelaId: user.escuelaId,
    huellaPassword: huellaDePassword(user.passwordHash),
  };
}
