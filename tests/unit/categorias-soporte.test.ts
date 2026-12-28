import { beforeEach, describe, expect, it, vi } from "vitest";

const { listarCategorias } = vi.hoisted(() => ({ listarCategorias: vi.fn() }));

vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/repositories/categoria.repository", () => ({ listarCategorias }));

import type { AuthContext } from "@/lib/auth/context";
import { ForbiddenError, TenantMismatchError } from "@/lib/errors";
import { listarCategoriasAdmin } from "@/services/categoria.service";

const sa: AuthContext = { userId: "sa", rol: "SUPER_ADMIN", escuelaId: null };
const enSoporte = (escuelaId: string) =>
  ({ ...sa, soporte: { escuelaId, soloLectura: true } }) as AuthContext;

describe("a school's categories need a support session", () => {
  beforeEach(() => {
    listarCategorias.mockReset().mockResolvedValue([]);
  });

  it("refuses without one", async () => {
    await expect(listarCategoriasAdmin(sa, "esc1")).rejects.toThrow(ForbiddenError);
    expect(listarCategorias).not.toHaveBeenCalled();
  });

  it("refuses with one for another school", async () => {
    await expect(listarCategoriasAdmin(enSoporte("esc2"), "esc1")).rejects.toThrow(
      TenantMismatchError,
    );
  });

  it("lists them inside the session", async () => {
    await expect(listarCategoriasAdmin(enSoporte("esc1"), "esc1")).resolves.toEqual([]);
  });
});
