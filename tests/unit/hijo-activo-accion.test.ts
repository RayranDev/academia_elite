/**
 * La acción que recuerda al hijo elegido: valida contra los hijos de la cuenta y
 * contesta lo mismo ante un id ajeno que ante uno inexistente.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  ctx: { userId: "fam", rol: "JUGADOR", escuelaId: "e1" },
  guardar: vi.fn(),
  resolver: vi.fn(),
}));
vi.mock("@/lib/auth/session", () => ({ requireAuthContext: async () => m.ctx }));
vi.mock("@/lib/auth/cookie-hijo-activo", () => ({ guardarHijoActivo: m.guardar }));
vi.mock("@/services/hijo-activo.service", () => ({ resolverHijoActivo: m.resolver }));

import { elegirHijoActivoAction } from "@/actions/hijo-activo.actions";

const enviar = (jugadorId: unknown) => {
  const fd = new FormData();
  if (jugadorId !== undefined) fd.set("jugadorId", String(jugadorId));
  return elegirHijoActivoAction(fd);
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("elegirHijoActivoAction", () => {
  it("guarda la elección cuando es un hijo de la cuenta", async () => {
    m.resolver.mockResolvedValue({ hijos: [], activoId: "b" });
    const res = await enviar("b");
    expect(res.ok).toBe(true);
    expect(m.resolver).toHaveBeenCalledWith(m.ctx, "b");
    expect(m.guardar).toHaveBeenCalledWith("b");
  });

  it("no guarda nada si el id no es de la cuenta, y la respuesta no distingue por qué", async () => {
    // El servicio cae al primer hijo: el activo no es el pedido.
    m.resolver.mockResolvedValue({ hijos: [], activoId: "a" });
    const ajeno = await enviar("de-otra-familia");
    const inexistente = await enviar("no-existe");
    expect(ajeno).toEqual(inexistente);
    expect(ajeno.ok).toBe(false);
    expect(m.guardar).not.toHaveBeenCalled();
  });

  it("sin hijos confirmados tampoco guarda", async () => {
    m.resolver.mockResolvedValue(null);
    expect((await enviar("a")).ok).toBe(false);
    expect(m.guardar).not.toHaveBeenCalled();
  });

  it("rechaza un cuerpo sin id", async () => {
    expect((await enviar(undefined)).ok).toBe(false);
    expect((await enviar("")).ok).toBe(false);
    expect(m.resolver).not.toHaveBeenCalled();
  });
});
