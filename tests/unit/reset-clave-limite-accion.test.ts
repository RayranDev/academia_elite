/**
 * Toda acción que entrega una contraseña temporal a otra persona pasa por el mismo
 * límite por usuario ANTES de llegar al servicio: ninguna queda sin tope por ser de un
 * rol distinto (entrenador, escuela, plataforma).
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  limite: vi.fn(),
  familia: vi.fn(),
  familiaDt: vi.fn(),
  dt: vi.fn(),
  usuario: vi.fn(),
  avisar: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({}) }));
vi.mock("@/auth", () => ({ signOut: vi.fn() }));
vi.mock("@/lib/auth/cookie-hijo-activo", () => ({ borrarHijoActivo: vi.fn() }));
vi.mock("@/lib/landing-cache", () => ({ invalidarLandingsPublicas: vi.fn() }));
vi.mock("@/lib/url", () => ({ urlBase: async () => "https://app.test" }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: m.limite }));
vi.mock("@/lib/auth/session", () => ({
  requireAuthContext: async () => ({ userId: "u1", rol: "DT", escuelaId: "e1" }),
}));
vi.mock("@/services/recuperacion.service", () => ({ avisarSetPassword: m.avisar }));
vi.mock("@/services/gestion-jugadores.service", () => ({
  editarJugador: vi.fn(),
  obtenerFichaMedicaEscuela: vi.fn(),
  actualizarFichaMedica: vi.fn(),
  cambiarEstadoJugadorGestion: vi.fn(),
  eliminarJugadorLogico: vi.fn(),
  restaurarJugador: vi.fn(),
  reiniciarClaveFamilia: m.familia,
  reiniciarClaveFamiliaDt: m.familiaDt,
}));
vi.mock("@/services/bloqueo.service", () => ({
  bloquearAccesoJugador: vi.fn(),
  bloquearAccesoJugadores: vi.fn(),
  desbloquearAccesoJugador: vi.fn(),
}));
vi.mock("@/services/entrenador.service", () => ({ actualizarDt: vi.fn(), reiniciarClaveDt: m.dt }));
vi.mock("@/services/admin-usuarios.service", () => ({
  editarUsuarioAdmin: vi.fn(),
  reiniciarClaveUsuarioAdmin: m.usuario,
  editarEscuelaSuperAdmin: vi.fn(),
}));
vi.mock("@/services/cuenta.service", () => ({ cambiarMiPassword: vi.fn() }));
vi.mock("@/services/importacion.service", () => ({ importarJugadores: vi.fn() }));

import {
  reiniciarClaveDtAction,
  reiniciarClaveFamiliaAction,
  reiniciarClaveFamiliaDtAction,
  reiniciarClaveUsuarioAction,
} from "@/actions/gestion.actions";

const form = (campo: string) => {
  const fd = new FormData();
  fd.set(campo, "id-1");
  return fd;
};

const casos = [
  ["familia (escuela)", reiniciarClaveFamiliaAction, "jugadorId", m.familia],
  ["familia (entrenador)", reiniciarClaveFamiliaDtAction, "jugadorId", m.familiaDt],
  ["entrenador (escuela)", reiniciarClaveDtAction, "entrenadorId", m.dt],
  ["usuario (plataforma)", reiniciarClaveUsuarioAction, "userId", m.usuario],
] as const;

beforeEach(() => {
  vi.clearAllMocks();
  m.limite.mockResolvedValue({ ok: true });
  for (const [, , , servicio] of casos) {
    servicio.mockResolvedValue({ email: "a@b.co", passwordTemporal: "Temp-123" });
  }
});

describe.each(casos)("reinicio de clave: %s", (_nombre, accion, campo, servicio) => {
  it("aplica el límite por usuario y deja pasar mientras no se agote", async () => {
    const res = await accion(undefined, form(campo));
    expect(res.ok).toBe(true);
    expect(m.limite).toHaveBeenCalledWith("resetpw:u1", 10, 60 * 60 * 1000);
    expect(servicio).toHaveBeenCalledTimes(1);
  });

  it("con el límite agotado no llega al servicio ni entrega ninguna clave", async () => {
    m.limite.mockResolvedValue({ ok: false });
    const res = await accion(undefined, form(campo));
    expect(res).toEqual({ ok: false, error: "Demasiados resets. Espera un momento." });
    expect(servicio).not.toHaveBeenCalled();
    expect(m.avisar).not.toHaveBeenCalled();
  });
});
