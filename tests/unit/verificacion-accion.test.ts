/**
 * Verificar el correo desde la sesión: la acción lleva la contraseña nueva al
 * servicio y, si cambió, cierra la sesión (el cambio ya cerró todas) y manda a
 * iniciar sesión con un mensaje que lo explica.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  verificar: vi.fn(),
  cerrar: vi.fn(async () => undefined),
  borrarHijo: vi.fn(async () => undefined),
  redirigir: vi.fn((destino: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { digest: `NEXT_REDIRECT;replace;${destino};307;` });
  }),
}));

vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({}) }));
vi.mock("next/navigation", () => ({ redirect: m.redirigir }));
vi.mock("@/auth", () => ({ signOut: m.cerrar }));
vi.mock("@/lib/auth/cookie-hijo-activo", () => ({ borrarHijoActivo: m.borrarHijo }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: vi.fn(async () => ({ ok: true })) }));
vi.mock("@/lib/auth/session", () => ({
  requireAuthContext: vi.fn(async () => ({ userId: "fam1", rol: "JUGADOR", escuelaId: "esc1" })),
}));
vi.mock("@/services/recuperacion.service", () => ({
  emitirVerificacion: vi.fn(),
  solicitarRecuperacion: vi.fn(),
  fijarPasswordConCodigo: vi.fn(),
  reenviarVerificacion: vi.fn(),
  verificarMiEmailConCodigo: m.verificar,
}));

import { verificarMiEmailAction } from "@/actions/recuperacion.actions";

const formulario = (campos: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(campos)) fd.set(k, v);
  return fd;
};

beforeEach(() => vi.clearAllMocks());

describe("verificarMiEmailAction", () => {
  it("lleva la contraseña nueva al servicio, cierra la sesión y manda a iniciar sesión", async () => {
    m.verificar.mockResolvedValue({ claveCambiada: true });
    await expect(
      verificarMiEmailAction(
        undefined,
        formulario({ codigo: "123456", password: "Clave-propia-9", confirmacion: "Clave-propia-9" }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT");
    expect(m.verificar).toHaveBeenCalledWith("fam1", "123456", "Clave-propia-9");
    expect(m.cerrar).toHaveBeenCalledWith({ redirect: false });
    // La preferencia de hijo del panel se va con la sesión.
    expect(m.borrarHijo).toHaveBeenCalled();
    expect(m.redirigir).toHaveBeenCalledWith("/login?verificado=1");
  });

  it("si la clave no cambió (otros roles), responde ok sin cerrar la sesión", async () => {
    m.verificar.mockResolvedValue({ claveCambiada: false });
    await expect(
      verificarMiEmailAction(undefined, formulario({ codigo: "123456" })),
    ).resolves.toEqual({ ok: true });
    expect(m.verificar).toHaveBeenCalledWith("fam1", "123456", undefined);
    expect(m.cerrar).not.toHaveBeenCalled();
  });

  it("contraseñas distintas: error visible y el servicio ni se entera", async () => {
    const res = await verificarMiEmailAction(
      undefined,
      formulario({ codigo: "123456", password: "Clave-propia-9", confirmacion: "Otra-clave-9" }),
    );
    expect(res).toMatchObject({ ok: false, error: "Las contraseñas no coinciden." });
    expect(m.verificar).not.toHaveBeenCalled();
  });

  it("una contraseña débil no llega al servicio", async () => {
    const res = await verificarMiEmailAction(
      undefined,
      formulario({ codigo: "123456", password: "corta", confirmacion: "corta" }),
    );
    expect(res).toMatchObject({ ok: false });
    expect(m.verificar).not.toHaveBeenCalled();
  });

  it("sin contraseña, el servicio decide según el rol", async () => {
    m.verificar.mockRejectedValue(
      Object.assign(new Error("Para verificar tu correo crea una contraseña nueva."), { name: "ValidationError" }),
    );
    const res = await verificarMiEmailAction(undefined, formulario({ codigo: "123456" }));
    expect(res).toMatchObject({ ok: false });
  });
});
