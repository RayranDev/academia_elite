/**
 * El registro que vincula no limita por correo (cualquiera podría agotarlo) y
 * deja en el navegador la prueba de la clave que se acaba de usar.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  tope: vi.fn(async () => ({ ok: true })),
  leer: vi.fn(),
  guardar: vi.fn(),
  registrar: vi.fn(),
  fijar: vi.fn(),
}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({ get: m.leer, set: m.guardar }),
}));
vi.mock("@/auth", () => ({ signIn: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: m.tope }));
vi.mock("@/lib/auth/session", () => ({ requireAuthContext: vi.fn() }));
vi.mock("@/services/registro.service", () => ({
  registrarConCodigo: vi.fn(),
  registrarPadreYVincular: m.registrar,
}));
vi.mock("@/services/recuperacion.service", () => ({
  emitirVerificacion: vi.fn(),
  solicitarRecuperacion: vi.fn(),
  fijarPasswordConCodigo: m.fijar,
  verificarMiEmailConCodigo: vi.fn(),
  reenviarVerificacion: vi.fn(),
}));

import { vincularHijoAction } from "@/actions/registro.actions";
import { fijarPasswordAction } from "@/actions/recuperacion.actions";
import { COOKIE_PRUEBA_DE_CLAVE } from "@/lib/auth/prueba-de-clave";

const formulario = (campos: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(campos)) fd.set(k, v);
  return fd;
};

const vinculo = () =>
  formulario({
    codigoEscuela: "ESC-AAAAA",
    codigoJugador: "JUG123",
    padreNombre: "Marta Ruiz",
    padreEmail: "marta@familia.co",
    password: "ClaveSegura#1",
    confirmacion: "ClaveSegura#1",
    declaraAcudiente: "on",
    aceptaTerminos: "on",
  });

const nuevaClave = () =>
  formulario({
    email: "marta@familia.co",
    codigo: "123456",
    password: "ClaveSegura#2",
    confirmacion: "ClaveSegura#2",
  });

const protegida = expect.objectContaining({ httpOnly: true, sameSite: "lax" });

beforeEach(() => {
  vi.clearAllMocks();
  m.leer.mockReturnValue({ value: "prueba-previa" });
  m.registrar.mockResolvedValue({ pruebaDeClave: "prueba-nueva" });
});

describe("vincularHijoAction", () => {
  it("el único tope de la acción es por conexión", async () => {
    await vincularHijoAction(undefined, vinculo());
    expect((m.tope.mock.calls as unknown as string[][]).map((c) => c[0])).toEqual([
      "vincular:desconocida",
    ]);
  });

  it("entrega al servicio la prueba del navegador y guarda la nueva", async () => {
    await expect(vincularHijoAction(undefined, vinculo())).resolves.toMatchObject({ ok: true });
    expect(m.registrar).toHaveBeenCalledWith(expect.any(Object), "prueba-previa");
    expect(m.guardar).toHaveBeenCalledWith(COOKIE_PRUEBA_DE_CLAVE, "prueba-nueva", protegida);
  });
});

describe("fijarPasswordAction", () => {
  it("guarda la prueba de quien recuperó una cuenta rechazada", async () => {
    m.fijar.mockResolvedValue({ pruebaDeClave: "prueba-buzon" });
    await expect(fijarPasswordAction(undefined, nuevaClave())).resolves.toEqual({ ok: true });
    expect(m.guardar).toHaveBeenCalledWith(COOKIE_PRUEBA_DE_CLAVE, "prueba-buzon", protegida);
  });

  it("en una recuperación corriente no deja nada", async () => {
    m.fijar.mockResolvedValue({});
    await fijarPasswordAction(undefined, nuevaClave());
    expect(m.guardar).not.toHaveBeenCalled();
  });
});
