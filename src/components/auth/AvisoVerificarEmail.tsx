import { getAuthContext } from "@/lib/auth/session";
import { emailVerificadoDe } from "@/services/recuperacion.service";
import { BannerVerificarEmail } from "@/components/auth/BannerVerificarEmail";

/**
 * Aviso suave (no bloquea el acceso): si el usuario logueado no verificó su
 * correo, le recordamos y le ofrecemos verificarlo con un código. Para no dejar
 * familias afuera, la cuenta funciona igual; lo único que exige el correo
 * verificado es autorizar la foto (ver `foto.service`).
 */
export async function AvisoVerificarEmail() {
  const ctx = await getAuthContext();
  if (!ctx) return null;
  return <BannerVerificarEmail verificado={await emailVerificadoDe(ctx.userId)} />;
}
