import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { Session } from "next-auth";
import { auth } from "@/auth";
import type { AuthContext } from "@/lib/auth/context";
import type { Rol } from "@/types";
import { entrenadorIdDeUsuario } from "@/repositories/entrenador.repository";
import { jugadorIdDeCuenta } from "@/repositories/jugador.repository";
import { sesionActivaDe } from "@/repositories/soporte.repository";
import { obtenerEstadoDeSesion } from "@/repositories/user.repository";

/**
 * Estado del usuario de la sesión, leído UNA vez por request: `getAuthContext`,
 * `requireAuthContext` y `requirePanelUser` corren varias veces por render
 * (layout + shell + página) y todas comparten esta lectura. `cache` de React
 * memoiza por request; fuera de un render (route handler, test) simplemente no
 * memoiza y consulta cada vez, que es lo correcto.
 */
const estadoDeUsuario = cache(obtenerEstadoDeSesion);

type EstadoDeSesion = NonNullable<Awaited<ReturnType<typeof obtenerEstadoDeSesion>>>;

/**
 * ¿La sesión (JWT) sigue valiendo? Exige que el usuario exista, esté activo, que
 * su escuela (si tiene) siga activa y que la huella de contraseña del token
 * coincida con la actual, y que el rol y la escuela del token sigan siendo los de
 * la base. Un token sin huella (emitido antes de esta revocación)
 * NO vale: obliga a iniciar sesión de nuevo. Cambiar o reiniciar la contraseña
 * invalida así todas las sesiones anteriores; desactivar la escuela las suspende
 * hasta que se reactive.
 */
function sesionVigente(
  estado: EstadoDeSesion | null,
  token: Session["user"],
): estado is EstadoDeSesion {
  if (!estado || !estado.activo || !estado.escuelaActiva) return false;
  if (estado.rol !== token.rol || estado.escuelaId !== (token.escuelaId ?? null)) {
    return false;
  }
  return !!token.huellaPassword && token.huellaPassword === estado.huellaPassword;
}

/** Pantalla obligada mientras la cuenta tenga una contraseña temporal. */
export const RUTA_CAMBIAR_CLAVE = "/cambiar-clave";

/** Lo único que ve una familia mientras la escuela no confirma su vínculo. */
export const RUTA_ESPERA = "/esperando-confirmacion";

/**
 * Completa entrenadorId / jugadorId / soporte con una consulta mínima según el rol.
 * También una sola vez por request: el layout, el shell y la página reciben el MISMO
 * contexto, así que nadie debe modificarlo.
 */
const armarContexto = cache(async (
  userId: string,
  rol: Rol,
  escuelaId: string | null,
): Promise<AuthContext> => {
  const ctx: AuthContext = { userId, rol, escuelaId };

  if (ctx.rol === "DT") {
    const entrenadorId = await entrenadorIdDeUsuario(ctx.userId);
    if (entrenadorId) ctx.entrenadorId = entrenadorId;
  }

  if (ctx.rol === "JUGADOR") {
    const jugadorId = await jugadorIdDeCuenta(ctx.userId);
    if (jugadorId) ctx.jugadorId = jugadorId;
  }

  // Modo soporte (M2): si el súper admin tiene una sesión de soporte abierta,
  // se adjunta al contexto. assertTenant la exige para tocar datos de un tenant.
  if (ctx.rol === "SUPER_ADMIN") {
    const sesion = await sesionActivaDe(ctx.userId);
    if (sesion) {
      ctx.soporte = {
        sesionId: sesion.id,
        escuelaId: sesion.escuelaId,
        soloLectura: sesion.soloLectura,
        motivo: sesion.motivo,
      };
    }
  }

  return ctx;
});

function contextoDe(session: Session): Promise<AuthContext> {
  return armarContexto(
    session.user.id,
    session.user.rol as Rol,
    session.user.escuelaId ?? null,
  );
}

/**
 * Construye el AuthContext desde la sesión (Capa 2). NUNCA desde el body.
 * Devuelve null si no hay sesión válida: sin sesión, usuario inexistente o
 * desactivado, escuela inactiva, sesión revocada por cambio de contraseña,
 * contraseña temporal sin cambiar o vínculo con el jugador sin confirmar. Es la
 * ÚNICA puerta de los route handlers de `/api`, así que acá se corta, no solo en
 * las páginas.
 */
export async function getAuthContext(): Promise<AuthContext | null> {
  const session = await auth();
  if (!session?.user?.id) return null;
  const estado = await estadoDeUsuario(session.user.id);
  if (!sesionVigente(estado, session.user)) return null;
  if (estado.debeCambiarClave || estado.vinculoEnEspera) return null;
  return contextoDe(session);
}

/** Sesión vigente para páginas y acciones: sin ella no se sigue. */
async function exigirSesionVigente() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const user = await estadoDeUsuario(session.user.id);
  // Usuario inexistente/desactivado o sesión revocada (cambió la contraseña): se
  // limpia la cookie en /api/salir; ir a /login nos devolvería al panel (bucle).
  if (!sesionVigente(user, session.user)) redirect("/api/salir");
  return { session, user };
}

/**
 * Versión para páginas/acciones: si no hay sesión va a /login; si la sesión
 * apunta a un usuario inexistente (p. ej. tras un re-seed) limpia la cookie vía
 * /api/salir. Así nunca se cae con un 500 por sesión obsoleta.
 */
export async function requireAuthContext(opts?: {
  /**
   * Deja pasar a un JUGADOR bloqueado sin redirigir a /bloqueado. Uso
   * exclusivo del rincón de acceso limitado (layout de /jugador y sus
   * páginas de mensajes) — el resto de la app sigue llamando esta función
   * sin el flag y conserva el bloqueo total de siempre.
   */
  permitirBloqueado?: boolean;
  /** Solo para la acción que cambia la contraseña. */
  permitirClaveTemporal?: boolean;
  /**
   * Solo para la pantalla de espera y la gestión de la propia cuenta (contraseña
   * y verificación del correo) de quien todavía no está confirmado.
   */
  permitirVinculoPendiente?: boolean;
}): Promise<AuthContext> {
  const { session, user } = await exigirSesionVigente();
  if (user.debeCambiarClave) {
    // Va antes que el resto: cambiar la clave no depende de estar al día.
    if (!opts?.permitirClaveTemporal) redirect(RUTA_CAMBIAR_CLAVE);
    return contextoDe(session);
  }
  if (user.vinculoEnEspera) {
    if (!opts?.permitirVinculoPendiente) redirect(RUTA_ESPERA);
    return contextoDe(session);
  }
  // Familia bloqueada por la escuela → pantalla con el motivo (G2), salvo
  // que el llamador pida explícitamente permitir el acceso limitado.
  const bloqueado = user.bloqueado && user.rol === "JUGADOR";
  if (bloqueado && !opts?.permitirBloqueado) redirect("/bloqueado");
  return contextoDe(session);
}

/** Guard de la pantalla de cambio obligado; quien no la necesita va a su panel. */
export async function requireCambioDeClave(): Promise<AuthContext> {
  const { session, user } = await exigirSesionVigente();
  if (!user.debeCambiarClave) redirect(panelPorRol(session.user.rol as Rol));
  return contextoDe(session);
}

/**
 * Guard de página (Server Component): exige sesión y rol concreto. Es la
 * seguridad real (Barrera 2); el proxy es solo UX. Redirige si no cumple.
 */
export async function requirePanelUser(
  rol: Rol,
  opts?: { permitirBloqueado?: boolean },
): Promise<{
  id: string;
  rol: Rol;
  escuelaId: string | null;
  nombre: string;
  /** true si es un JUGADOR bloqueado al que se dejó pasar con `permitirBloqueado`. */
  bloqueado: boolean;
}> {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const actual = session.user.rol as Rol;
  if (actual !== rol) redirect(panelPorRol(actual));

  // La sesión (JWT) puede apuntar a un usuario que ya no existe (p. ej. tras un
  // re-seed de la BD en desarrollo), estar desactivado o haber sido revocada por
  // un cambio de contraseña. En esos casos forzamos re-login en vez de dejar que
  // las consultas de tenant fallen con un 500.
  const user = await estadoDeUsuario(session.user.id);
  // Redirige a un endpoint que limpia la cookie (si fuéramos a /login el proxy
  // nos reenviaría al panel y entraríamos en bucle).
  if (!sesionVigente(user, session.user)) redirect("/api/salir");
  if (user.debeCambiarClave) redirect(RUTA_CAMBIAR_CLAVE);
  if (user.vinculoEnEspera) redirect(RUTA_ESPERA);
  // Familia bloqueada por la escuela → pantalla con el motivo (G2), salvo
  // que el llamador pida explícitamente permitir el acceso limitado.
  const bloqueado = user.bloqueado && actual === "JUGADOR";
  if (bloqueado && !opts?.permitirBloqueado) redirect("/bloqueado");

  return {
    id: session.user.id,
    rol: actual,
    escuelaId: session.user.escuelaId ?? null,
    nombre: session.user.name ?? "Usuario",
    bloqueado,
  };
}

/** Ruta del panel por defecto según el rol (usada tras login y por el proxy). */
export function panelPorRol(rol: Rol): string {
  switch (rol) {
    case "SUPER_ADMIN":
      return "/admin";
    case "ESCUELA_ADMIN":
      return "/escuela";
    case "DT":
      return "/dt";
    case "JUGADOR":
      return "/jugador";
  }
}
