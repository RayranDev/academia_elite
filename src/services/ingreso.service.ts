import { verifyPassword } from "@/lib/auth/password";
import { huellaDePassword } from "@/lib/auth/huella-password";
import { EscuelaInactivaError } from "@/lib/auth/escuela-inactiva";
import { VinculoRechazadoError } from "@/lib/auth/vinculo-rechazado";
import { buscarCredencialesPorEmail } from "@/repositories/user.repository";
import { anotarIngreso } from "@/services/rastro-ingreso";
import type { Rol } from "@/types";

/**
 * Hash de una clave que nadie conoce (mismo costo que los reales). Se compara
 * cuando la cuenta no existe, para que el tiempo de respuesta no delate qué
 * correos están registrados.
 */
const HASH_SENUELO = "$2b$12$bNw.sLARyHSh1BxFNcNNdeuLXGpiV3fkf2/XF7Wimh.PclO5dEkl2";

/**
 * Valida el ingreso con contraseña. Devuelve `null` ante cualquier credencial
 * errada, sin distinguir el motivo. La escuela inactiva y el vínculo rechazado
 * se explican solo cuando la contraseña ya quedó validada.
 */
export async function validarIngresoConClave(email: string, password: string) {
  const user = await buscarCredencialesPorEmail(email);
  if (!user || (!user.activo && !user.desactivadaPorRechazoEn)) {
    await verifyPassword(password, HASH_SENUELO);
    return null;
  }

  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) {
    await anotarIngreso(user, false);
    return null;
  }
  if (user.escuela && !user.escuela.activa) throw new EscuelaInactivaError();
  if (!user.activo) throw new VinculoRechazadoError();
  await anotarIngreso(user, true);

  return {
    id: user.id,
    email: user.email,
    name: user.nombre,
    rol: user.rol as Rol,
    escuelaId: user.escuelaId,
    huellaPassword: huellaDePassword(user.passwordHash),
  };
}
