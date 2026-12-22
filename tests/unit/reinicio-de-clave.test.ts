/**
 * Los tres caminos por los que el personal reinicia una contraseña dejan la
 * cuenta obligada a cambiarla: la temporal la vio otra persona. Corren el
 * servicio y el repositorio de usuarios reales; la base es de mentira.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  db: {
    user: { update: vi.fn(async (a: unknown) => a), findUnique: vi.fn() },
    jugador: { findMany: vi.fn() },
  },
  entrenadores: { obtenerEntrenador: vi.fn() },
  jugadores: { obtenerJugadorGestion: vi.fn() },
  tokens: { invalidarTokensDe: vi.fn(), invalidarTodosLosTokensDe: vi.fn() },
}));
vi.mock("@/lib/db", () => ({ db: m.db }));
vi.mock("@/lib/auth/password", async (original) => ({
  ...(await original<typeof import("@/lib/auth/password")>()),
  hashPassword: async () => "hash-temporal",
}));
vi.mock("@/repositories/entrenador.repository", () => m.entrenadores);
vi.mock("@/repositories/jugador.repository", () => m.jugadores);
vi.mock("@/repositories/token-auth.repository", () => m.tokens);
vi.mock("@/services/audit.service", () => ({ registrarAuditoria: vi.fn() }));
vi.mock("@/services/dt-scope", () => ({
  categoriasDelDt: vi.fn(async () => ({
    escuelaId: "e1",
    entrenadorId: "dt-1",
    categoriaIds: ["cat-1", "cat-2"],
  })),
}));

import type { AuthContext } from "@/lib/auth/context";
import { resetPasswordDt } from "@/services/entrenador.service";
import {
  resetPasswordFamilia,
  resetPasswordFamiliaDt,
} from "@/services/gestion-jugadores.service";
import { resetPasswordUsuarioAdmin } from "@/services/admin-usuarios.service";

const escuela: AuthContext = { userId: "adm", rol: "ESCUELA_ADMIN", escuelaId: "e1" };
const plataforma: AuthContext = { userId: "super", rol: "SUPER_ADMIN", escuelaId: null };

const escrito = () =>
  (m.db.user.update.mock.calls.at(-1)![0] as { where: { id: string }; data: object });

beforeEach(() => {
  vi.clearAllMocks();
  m.entrenadores.obtenerEntrenador.mockResolvedValue({
    id: "dt-1",
    user: { id: "u-dt", email: "dt@x.co" },
  });
  m.jugadores.obtenerJugadorGestion.mockResolvedValue({
    id: "jug-1",
    escuelaId: "e1",
    estado: "ACTIVO",
    categoria: { id: "cat-1" },
    cuentaUser: { id: "u-fam", email: "fam@x.co" },
    padre: null,
  });
  m.db.jugador.findMany.mockResolvedValue([{ categoriaId: "cat-1" }]);
});

describe("reiniciar una contraseña obliga a cambiarla", () => {
  it("la de un entrenador, por la escuela", async () => {
    await resetPasswordDt(escuela, "dt-1");
    expect(escrito()).toMatchObject({
      where: { id: "u-dt" },
      data: { passwordHash: "hash-temporal", debeCambiarClave: true },
    });
  });

  it("la de una familia, por la escuela; además el correo vuelve a estar sin verificar", async () => {
    await resetPasswordFamilia(escuela, "jug-1");
    expect(escrito()).toMatchObject({
      where: { id: "u-fam" },
      data: { debeCambiarClave: true, emailVerificado: false },
    });
  });

  it.each(["JUGADOR", "DT", "ESCUELA_ADMIN"])(
    "la de una cuenta %s, por la plataforma",
    async (rol) => {
      m.db.user.findUnique.mockResolvedValue({ id: "u-x", email: "x@x.co", rol, escuelaId: "e1" });
      await resetPasswordUsuarioAdmin(plataforma, "u-x");
      expect(escrito()).toMatchObject({
        where: { id: "u-x" },
        data: { debeCambiarClave: true },
      });
    },
  );
});

describe("el entrenador reinicia la de una familia solo si todos sus hijos son de sus categorías", () => {
  const entrenador: AuthContext = {
    userId: "u-dt",
    rol: "DT",
    escuelaId: "e1",
    entrenadorId: "dt-1",
  };

  it("con todos en sus categorías, reinicia", async () => {
    m.db.jugador.findMany.mockResolvedValue([{ categoriaId: "cat-1" }, { categoriaId: "cat-2" }]);
    await expect(resetPasswordFamiliaDt(entrenador, "jug-1")).resolves.toMatchObject({
      email: "fam@x.co",
    });
    expect(escrito().where.id).toBe("u-fam");
  });

  it("con uno fuera, lo pide a la administración sin nombrar nada y no escribe", async () => {
    m.db.jugador.findMany.mockResolvedValue([{ categoriaId: "cat-1" }, { categoriaId: "cat-9" }]);
    await expect(resetPasswordFamiliaDt(entrenador, "jug-1")).rejects.toThrow(
      "Esta cuenta de familia no la puedes restablecer tú. Pídelo a la administración de tu escuela.",
    );
    expect(m.db.user.update).not.toHaveBeenCalled();
    expect(m.tokens.invalidarTokensDe).not.toHaveBeenCalled();
  });

  it("cuenta todos los hijos no eliminados, incluidos los vínculos por confirmar", async () => {
    await resetPasswordFamiliaDt(entrenador, "jug-1");
    expect(m.db.jugador.findMany.mock.calls[0][0].where).toEqual({
      estado: { not: "ELIMINADO" },
      OR: [{ padreUserId: "u-fam" }, { cuentaUserId: "u-fam" }],
    });
  });

  it("la administración no tiene ese límite", async () => {
    m.db.jugador.findMany.mockResolvedValue([{ categoriaId: "cat-9" }]);
    await expect(resetPasswordFamilia(escuela, "jug-1")).resolves.toBeDefined();
  });
});
