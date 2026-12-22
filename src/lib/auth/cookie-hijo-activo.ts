import { cookies } from "next/headers";
import { conexionSegura } from "@/lib/auth/conexion-segura";

/**
 * Recuerda qué hijo está mirando una familia con más de uno. Es solo una
 * preferencia del navegador: NADA se autoriza con ella. Cada página la valida
 * contra los hijos confirmados de la sesión (`resolverHijoActivo`).
 */
export const COOKIE_HIJO_ACTIVO = "jugador_activo";

const UN_ANIO_SEGUNDOS = 365 * 24 * 60 * 60;
const ATRIBUTOS = { httpOnly: true, sameSite: "lax", path: "/jugador" } as const;

export async function leerHijoActivo(): Promise<string | undefined> {
  return (await cookies()).get(COOKIE_HIJO_ACTIVO)?.value;
}

/** Solo desde Server Actions: ahí se pueden escribir cookies. */
export async function guardarHijoActivo(jugadorId: string): Promise<void> {
  (await cookies()).set(COOKIE_HIJO_ACTIVO, jugadorId, {
    ...ATRIBUTOS,
    secure: await conexionSegura(),
    maxAge: UN_ANIO_SEGUNDOS,
  });
}

/**
 * Al cerrar sesión: la preferencia es de quien estaba en ese navegador. Repite los
 * mismos atributos con los que se crea, o el navegador no la reconoce para borrarla.
 */
export async function borrarHijoActivo(): Promise<void> {
  (await cookies()).set(COOKIE_HIJO_ACTIVO, "", {
    ...ATRIBUTOS,
    secure: await conexionSegura(),
    maxAge: 0,
    expires: new Date(0),
  });
}
