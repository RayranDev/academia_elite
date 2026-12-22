/**
 * El atributo `Secure` de la cookie del hijo activo sale del request y del entorno,
 * nunca de una URL configurada a mano.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({ set: vi.fn(), h: new Map<string, string>() }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ set: m.set, get: () => undefined }),
  headers: async () => ({ get: (n: string) => m.h.get(n) ?? null }),
}));

import { esConexionSegura } from "@/lib/auth/conexion-segura";
import { borrarHijoActivo, guardarHijoActivo } from "@/lib/auth/cookie-hijo-activo";

const con = (cab: Record<string, string>) => (n: string) => cab[n] ?? null;

describe("esConexionSegura", () => {
  it("detrás de un proxy manda x-forwarded-proto", () => {
    expect(esConexionSegura(con({ "x-forwarded-proto": "https" }), "development")).toBe(true);
    expect(esConexionSegura(con({ "x-forwarded-proto": "http" }), "production")).toBe(false);
    expect(esConexionSegura(con({ "x-forwarded-proto": "https,http" }), "production")).toBe(true);
  });

  it("en producción sin header se asume HTTPS, salvo en localhost", () => {
    expect(esConexionSegura(con({ host: "app.ejemplo.com" }), "production")).toBe(true);
    expect(esConexionSegura(con({ host: "localhost:3000" }), "production")).toBe(false);
    expect(esConexionSegura(con({ host: "127.0.0.1:3100" }), "production")).toBe(false);
  });

  it("fuera de producción y sin header no es segura", () => {
    expect(esConexionSegura(con({ host: "app.ejemplo.com" }), "development")).toBe(false);
    expect(esConexionSegura(con({}), undefined)).toBe(false);
  });
});

describe("cookie del hijo activo", () => {
  beforeEach(() => {
    m.set.mockClear();
    m.h.clear();
  });

  it("al guardar usa Secure según la conexión real", async () => {
    m.h.set("x-forwarded-proto", "https");
    await guardarHijoActivo("j1");
    expect(m.set).toHaveBeenCalledWith(
      "jugador_activo",
      "j1",
      expect.objectContaining({ httpOnly: true, secure: true, path: "/jugador", sameSite: "lax" }),
    );
  });

  it("al cerrar sesión se borra con los mismos atributos", async () => {
    m.h.set("x-forwarded-proto", "https");
    await borrarHijoActivo();
    const [nombre, valor, opciones] = m.set.mock.calls[0];
    expect(nombre).toBe("jugador_activo");
    expect(valor).toBe("");
    expect(opciones).toMatchObject({ maxAge: 0, path: "/jugador", httpOnly: true, secure: true });
  });
});
