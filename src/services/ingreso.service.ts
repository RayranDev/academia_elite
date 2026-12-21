import { verifyPassword } from "@/lib/auth/password";
import { huellaDePassword } from "@/lib/auth/huella-password";
import { EscuelaInactivaError } from "@/lib/auth/escuela-inactiva";
import { buscarCredencialesPorEmail } from "@/repositories/user.repository";
import type { Rol } from "@/types";

/**
 * Valida el ingreso con contraseña. Devuelve `null` ante cualquier credencial
 * errada, sin distinguir el motivo. La escuela inactiva se explica solo cuando
 * la contraseña ya quedó validada.
 */
export async function validarIngresoConClave(email: string, password: string) {
  const user = await buscarCredencialesPorEmail(email);
  if (!user || !user.activo) return null;

  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) return null;
  if (user.escuela && !user.escuela.activa) throw new EscuelaInactivaError();

  return {
    id: user.id,
    email: user.email,
    name: user.nombre,
    rol: user.rol as Rol,
    escuelaId: user.escuelaId,
    huellaPassword: huellaDePassword(user.passwordHash),
  };
}
