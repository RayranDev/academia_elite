import { cookies } from "next/headers";
import { COOKIE_PRUEBA_DE_CLAVE } from "@/lib/auth/prueba-de-clave";
import { urlBase } from "@/lib/url";

const DURACION_SEGUNDOS = 30 * 24 * 60 * 60;

export async function leerPruebaDeClave(): Promise<string | undefined> {
  return (await cookies()).get(COOKIE_PRUEBA_DE_CLAVE)?.value;
}

/** Solo desde Server Actions: ahí se pueden escribir cookies. */
export async function guardarPruebaDeClave(prueba: string | undefined): Promise<void> {
  if (!prueba) return;
  (await cookies()).set(COOKIE_PRUEBA_DE_CLAVE, prueba, {
    httpOnly: true,
    sameSite: "lax",
    secure: (await urlBase()).startsWith("https:"),
    maxAge: DURACION_SEGUNDOS,
    path: "/",
  });
}
