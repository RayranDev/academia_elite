/**
 * La plataforma edita cuentas: la marca del rechazo solo cae cuando cambia el
 * acceso (`activo`), y reactivar una cuenta le quita la contraseña para que ninguna
 * sesión anterior reviva; quien administra la restablece con el flujo de siempre.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), update: vi.fn(async () => ({ id: "u1" })) },
  tokenAuth: { updateMany: vi.fn(async () => ({ count: 0 })) },
  auditLog: { create: vi.fn(async () => ({})) },
  transaccion: vi.fn(async (operaciones: Promise<unknown>[]) => Promise.all(operaciones)),
  hash: vi.fn(async (clave: string) => `hash:${clave}`),
}));
vi.mock("@/lib/db", () => ({
  db: {
    user: m.user,
    tokenAuth: m.tokenAuth,
    auditLog: m.auditLog,
    $transaction: m.transaccion,
  },
}));
vi.mock("@/lib/auth/password", () => ({
  hashPassword: m.hash,
  verifyPassword: vi.fn(),
  isCommonPassword: () => false,
  generarPasswordTemporal: () => "Temporal-123",
}));

import type { AuthContext } from "@/lib/auth/context";
import { editarUsuarioAdmin } from "@/services/admin-usuarios.service";

const ctx: AuthContext = {
  userId: "sup1",
  rol: "SUPER_ADMIN",
  escuelaId: null,
};

const cuenta = (cambio: Record<string, unknown> = {}) => ({
  id: "u1",
  email: "fam@x.co",
  nombre: "Marta",
  telefono: null,
  rol: "JUGADOR",
  escuelaId: "e1",
  activo: false,
  emailVerificado: true,
  emailVerificadoEn: new Date(),
  tipoDocumento: null,
  numeroDocumento: null,
  direccion: null,
  ...cambio,
});

const escrito = () => (m.user.update.mock.calls[0] as unknown as [{ data: Record<string, unknown> }])[0].data;
const editar = (activo: boolean, nombre = "Marta") =>
  editarUsuarioAdmin(ctx, { userId: "u1", nombre, email: "fam@x.co", activo });

beforeEach(() => {
  vi.clearAllMocks();
  m.user.findUnique.mockResolvedValue(cuenta());
});

describe("la marca del rechazo", () => {
  it("guardar otros datos de una cuenta rechazada no toca el acceso ni la marca", async () => {
    await editar(false, "Marta R.");
    // El correo no cambió: no se escribe ni se anulan sus códigos.
    expect(escrito()).toEqual({ nombre: "Marta R." });
    expect(m.tokenAuth.updateMany).not.toHaveBeenCalled();
  });

  it("una cuenta activa que sigue activa tampoco escribe el acceso", async () => {
    m.user.findUnique.mockResolvedValue(cuenta({ activo: true }));
    await editar(true, "Marta R.");
    expect(escrito()).not.toHaveProperty("activo");
    expect(escrito()).not.toHaveProperty("desactivadaPorRechazoEn");
  });

  it("desactivar sí decide sobre el acceso: la marca cae", async () => {
    m.user.findUnique.mockResolvedValue(cuenta({ activo: true }));
    await editar(false);
    expect(escrito()).toMatchObject({ activo: false, desactivadaPorRechazoEn: null });
    expect(escrito()).not.toHaveProperty("passwordHash");
  });
});

describe("cambiar el correo de una cuenta", () => {
  it("anula los códigos del buzón anterior junto con el cambio", async () => {
    m.user.findUnique.mockImplementation(async ({ where }: { where: { id?: string } }) =>
      where.id ? cuenta() : null,
    );
    await editarUsuarioAdmin(ctx, {
      userId: "u1",
      nombre: "Marta",
      email: "nuevo@x.co",
      activo: false,
    });
    expect(escrito()).toMatchObject({ email: "nuevo@x.co", emailVerificado: false });
    expect(m.tokenAuth.updateMany).toHaveBeenCalledWith({
      where: { userId: "u1", usadoEn: null },
      data: { usadoEn: expect.any(Date) },
    });
    expect(m.transaccion).toHaveBeenCalledTimes(1);
  });
});

describe("reactivar una cuenta", () => {
  it("la deja sin contraseña conocida y avisa que hay que restablecerla", async () => {
    const resultado = await editar(true);
    expect(escrito()).toMatchObject({ activo: true, desactivadaPorRechazoEn: null });
    expect(String(escrito().passwordHash)).toMatch(/^hash:.{32,}/);
    expect(resultado).toEqual({ reactivada: true });
  });

  it("cada reactivación usa un hash distinto", async () => {
    await editar(true);
    await editar(true);
    const [a, b] = m.user.update.mock.calls.map(
      (c) => (c as unknown as [{ data: { passwordHash: string } }])[0].data.passwordHash,
    );
    expect(a).not.toBe(b);
  });

  it("editar una cuenta que ya estaba activa no rota nada", async () => {
    m.user.findUnique.mockResolvedValue(cuenta({ activo: true }));
    const resultado = await editar(true);
    expect(escrito()).not.toHaveProperty("passwordHash");
    expect(resultado).toEqual({ reactivada: false });
  });
});
