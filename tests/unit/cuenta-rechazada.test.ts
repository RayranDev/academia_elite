/**
 * La familia a la que la escuela le rechazó el vínculo queda con la cuenta
 * desactivada: se le explica solo si acierta la contraseña, y la marca del
 * rechazo se borra si la plataforma la reactiva.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), update: vi.fn(async () => ({ id: "u1" })) },
  tokenAuth: {
    create: vi.fn(async () => ({})),
    deleteMany: vi.fn(async () => ({ count: 0 })),
    findFirst: vi.fn(),
    update: vi.fn(async () => ({})),
    updateMany: vi.fn(async () => ({ count: 1 })),
  },
  auditLog: { create: vi.fn(async () => ({})) },
  transaccion: vi.fn(),
  correo: {
    enviarRecuperacion: vi.fn(),
    enviarSetPassword: vi.fn(),
    enviarVerificacion: vi.fn(),
  },
}));
vi.mock("next-auth", () => {
  class CredentialsSignin extends Error {
    code = "credentials";
  }
  return { CredentialsSignin };
});
vi.mock("@/lib/db", () => ({
  db: {
    user: m.user,
    tokenAuth: m.tokenAuth,
    auditLog: m.auditLog,
    $transaction: m.transaccion,
  },
}));
vi.mock("@/lib/auth/password", () => ({
  verifyPassword: async (clave: string) => clave === "correcta",
  hashPassword: async (clave: string) => `hash-nuevo:${clave}`,
  isCommonPassword: () => false,
}));
vi.mock("@/services/email.service", () => m.correo);

import { esVinculoRechazado } from "@/lib/auth/vinculo-rechazado";
import { actualizarUserDatos } from "@/repositories/user.repository";
import { pruebaDeClaveValida } from "@/lib/auth/prueba-de-clave";
import { validarIngresoConClave } from "@/services/ingreso.service";
import { fijarPasswordConCodigo, solicitarRecuperacion } from "@/services/recuperacion.service";
import { hashToken } from "@/lib/tokens";

const rechazada = {
  id: "u1",
  email: "fam@x.co",
  nombre: "Marta",
  rol: "JUGADOR",
  escuelaId: "e1",
  activo: false,
  desactivadaPorRechazoEn: new Date(),
  passwordHash: "hash",
  escuela: { activa: true },
};

beforeEach(() => {
  vi.clearAllMocks();
  m.user.findUnique.mockResolvedValue(rechazada);
  // Con función, corre contra esta misma base; con arreglo, ya corrieron al armarlas.
  m.transaccion.mockImplementation(
    async (trabajo: Promise<unknown>[] | ((tx: unknown) => Promise<unknown>)) =>
      typeof trabajo === "function" ? trabajo(m) : Promise.all(trabajo),
  );
});

describe("ingreso de una cuenta rechazada", () => {
  it("con la contraseña correcta se le explica, sin dejarla entrar", async () => {
    const error = await validarIngresoConClave("fam@x.co", "correcta").catch((e) => e);
    expect(esVinculoRechazado(error)).toBe(true);
  });

  it("con la contraseña equivocada la respuesta es la genérica", async () => {
    await expect(validarIngresoConClave("fam@x.co", "mala")).resolves.toBeNull();
  });

  it("desactivada por otro motivo, tampoco se le explica nada", async () => {
    m.user.findUnique.mockResolvedValue({ ...rechazada, desactivadaPorRechazoEn: null });
    await expect(validarIngresoConClave("fam@x.co", "correcta")).resolves.toBeNull();
  });
});

describe("la marca del rechazo", () => {
  const escrito = () => (m.user.update.mock.calls[0] as unknown as [{ data: object }])[0].data;

  it("se borra al reactivar la cuenta", async () => {
    await actualizarUserDatos("u1", { activo: true });
    expect(escrito()).toMatchObject({ activo: true, desactivadaPorRechazoEn: null });
  });

  it("se borra cuando la plataforma la deja desactivada: ya no puede volver sola", async () => {
    await actualizarUserDatos("u1", { activo: false });
    expect(escrito()).toMatchObject({ activo: false, desactivadaPorRechazoEn: null });
  });

  it("no cambia si la escritura no decide sobre el acceso", async () => {
    await actualizarUserDatos("u1", { nombre: "Marta R." });
    expect(escrito()).not.toHaveProperty("desactivadaPorRechazoEn");
  });
});

describe("el dueño del correo recupera la cuenta rechazada", () => {
  beforeEach(() => vi.stubEnv("AUTH_SECRET", "secreto-de-prueba"));

  it("le llega el código", async () => {
    await solicitarRecuperacion("fam@x.co");
    expect(m.correo.enviarRecuperacion).toHaveBeenCalledWith("fam@x.co", expect.any(String));
  });

  it("desactivada por otro motivo, no le llega nada", async () => {
    m.user.findUnique.mockResolvedValue({ ...rechazada, desactivadaPorRechazoEn: null });
    await solicitarRecuperacion("fam@x.co");
    expect(m.correo.enviarRecuperacion).not.toHaveBeenCalled();
  });

  const conCodigo = () => {
    m.tokenAuth.findFirst.mockResolvedValue({
      id: "t1",
      intentos: 0,
      tokenHash: hashToken("u1:123456"),
    });
    return fijarPasswordConCodigo("fam@x.co", "123456", "Nueva-clave-9");
  };

  it("fija una clave nueva, sin reactivarla: sigue sin ver nada", async () => {
    const res = await conCodigo();
    const escrituras = (m.user.update.mock.calls as unknown as [{ data: object }][]).map(
      (c) => c[0].data,
    );
    expect(escrituras).toContainEqual(
      expect.objectContaining({ passwordHash: "hash-nuevo:Nueva-clave-9" }),
    );
    expect(escrituras).toContainEqual(expect.objectContaining({ emailVerificado: true }));
    for (const data of escrituras) {
      expect(data).not.toHaveProperty("activo");
      expect(data).not.toHaveProperty("desactivadaPorRechazoEn");
    }
    // Todo código pedido antes deja de valer.
    expect(m.tokenAuth.updateMany).toHaveBeenCalledWith({
      where: { userId: "u1", usadoEn: null },
      data: { usadoEn: expect.any(Date) },
    });
    // Probó el buzón: su reintento no depende del tope que otros pueden agotar.
    expect(pruebaDeClaveValida(res.pruebaDeClave, "u1", "hash-nuevo:Nueva-clave-9")).toBe(true);
    expect(pruebaDeClaveValida(res.pruebaDeClave, "u1", "hash")).toBe(false);
  });

  it("desactivada por otro motivo, el código no sirve", async () => {
    m.user.findUnique.mockResolvedValue({ ...rechazada, desactivadaPorRechazoEn: null });
    await expect(conCodigo()).rejects.toThrow("no es válido");
    expect(m.user.update).not.toHaveBeenCalled();
  });
});
