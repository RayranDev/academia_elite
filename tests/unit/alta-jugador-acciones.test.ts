/**
 * Cuando el alta le anula la contraseña a una familia existente, a su buzón le
 * llega el enlace para definir la suya.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  crear: vi.fn(),
  avisar: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({
  requireAuthContext: async () => ({ userId: "adm", rol: "ESCUELA_ADMIN", escuelaId: "e1" }),
}));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => ({ ok: true }) }));
vi.mock("@/lib/url", () => ({ urlBase: async () => "https://app.example" }));
vi.mock("@/services/alta-jugador.service", () => ({ crearJugadorCompleto: m.crear }));
vi.mock("@/services/recuperacion.service", () => ({ avisarSetPassword: m.avisar }));

import { crearJugadorCompletoAction } from "@/actions/alta-jugador.actions";

function formulario() {
  const fd = new FormData();
  const campos = {
    nombre: "Lucas",
    apellido: "García",
    fechaNacimiento: "2014-03-10",
    posicion: "DEL",
    categoriaId: "cat1",
  };
  for (const [k, v] of Object.entries(campos)) fd.set(k, v);
  return fd;
}

const vinculada = { tipo: "VINCULADA", email: "rosa@correo.com", nombre: "Rosa" };

beforeEach(() => vi.clearAllMocks());

describe("aviso al correo de la familia", () => {
  it("si se le anuló la contraseña, le llega el enlace", async () => {
    m.crear.mockResolvedValue({ familia: { ...vinculada, passwordTemporal: "Temporal-123456" } });
    await expect(crearJugadorCompletoAction(formulario())).resolves.toMatchObject({ ok: true });
    expect(m.avisar).toHaveBeenCalledWith("rosa@correo.com", "https://app.example");
  });

  it("vinculada sin cambios, no se le manda nada", async () => {
    m.crear.mockResolvedValue({ familia: vinculada });
    await crearJugadorCompletoAction(formulario());
    expect(m.avisar).not.toHaveBeenCalled();
  });
});
