import { NextResponse } from "next/server";
import { COOKIE_HIJO_ACTIVO } from "@/lib/auth/cookie-hijo-activo";
import { esConexionSegura } from "@/lib/auth/conexion-segura";
import {
  esCookieDeAuth,
  nombresDeCookies,
  opcionesDeBorrado,
} from "@/lib/auth/cookies-sesion";

/**
 * Limpia las cookies de sesión de Auth.js y vuelve al login. Es el destino de los
 * guards cuando la sesión (JWT) ya no vale: el usuario no existe (p. ej. tras un
 * re-seed), fue desactivado o la sesión fue revocada por un cambio de contraseña.
 * Ir a /login directo no sirve: el proxy, que solo mira el JWT, lo devolvería al
 * panel y entraría en bucle.
 *
 * El borrado repite los atributos de cada cookie (`Secure` para los nombres
 * `__Secure-`/`__Host-`): sin ellos el navegador lo rechaza sobre HTTPS y la
 * sesión sobrevive (ver `cookies-sesion.ts`).
 */
export async function GET(req: Request) {
  // Redirección relativa: detrás de un proxy inverso, `req.url` trae el host
  // interno y una URL absoluta mandaría ahí al navegador.
  const res = new NextResponse(null, {
    status: 307,
    headers: { Location: "/login?expirada=1" },
  });
  for (const nombre of nombresDeCookies(req.headers.get("cookie"))) {
    if (esCookieDeAuth(nombre)) {
      res.cookies.set(nombre, "", opcionesDeBorrado(nombre));
    }
  }
  // La preferencia de hijo del panel de familia también se va con la sesión.
  res.cookies.set(COOKIE_HIJO_ACTIVO, "", {
    path: "/jugador",
    httpOnly: true,
    sameSite: "lax",
    secure: esConexionSegura((n) => req.headers.get(n), process.env.NODE_ENV),
    maxAge: 0,
    expires: new Date(0),
  });
  res.headers.set("Cache-Control", "no-store");
  return res;
}
