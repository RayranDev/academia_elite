/** El listado de usuarios y su conteo filtran igual: si no, la paginación miente. */
import { describe, it, expect, vi, beforeEach } from "vitest";

const user = vi.hoisted(() => ({ findMany: vi.fn(async () => []), count: vi.fn(async () => 0) }));
vi.mock("@/lib/db", () => ({ db: { user } }));

import { listarUsuariosAdmin } from "@/services/admin-usuarios.service";
import { contarCuentasAdmin, listarCuentasAdmin } from "@/repositories/user.repository";

const where = (fn: ReturnType<typeof vi.fn>) => fn.mock.calls[0][0].where;

beforeEach(() => vi.clearAllMocks());

describe("filtros de usuarios del súper admin", () => {
  it.each([
    [{}, {}],
    [{ rol: "DT", escuelaId: "e1" }, { rol: "DT", escuelaId: "e1" }],
    [{ escuelaId: "__sin__" }, { escuelaId: null }],
    [{ busqueda: "   " }, {}],
    [
      { busqueda: " ana " },
      {
        OR: ["nombre", "email"].map((campo) => ({
          [campo]: { contains: "ana", mode: "insensitive" },
        })),
      },
    ],
  ])("%j", async (filtros, esperado) => {
    await Promise.all([listarCuentasAdmin(filtros), contarCuentasAdmin(filtros)]);
    expect(where(user.findMany)).toEqual(esperado);
    expect(where(user.count)).toEqual(esperado);
  });
});

describe("tope de página en el servicio", () => {
  it("ningún llamador puede pedir todas las cuentas de una vez", async () => {
    const ctx = { userId: "sup1", rol: "SUPER_ADMIN" as const, escuelaId: null };
    await listarUsuariosAdmin(ctx, { pagina: 2, limit: 1_000_000 });
    expect(user.findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 100, take: 100 }));
  });
});
