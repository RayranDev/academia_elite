import { beforeEach, describe, expect, it, vi } from "vitest";

const { obtenerEscuela, registrarAuditoria } = vi.hoisted(() => ({
  obtenerEscuela: vi.fn(),
  registrarAuditoria: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/repositories/escuela.repository", () => ({
  obtenerEscuela,
  actualizarEscuelaAdmin: vi.fn(),
  slugExisteGlobal: vi.fn().mockResolvedValue(false),
  obtenerEscuelasDropdown: vi.fn(),
}));
vi.mock("@/services/audit.service", () => ({ registrarAuditoria }));

import type { AuthContext } from "@/lib/auth/context";
import { editarEscuelaSuperAdmin } from "@/services/admin-usuarios.service";

const sa: AuthContext = { userId: "sa", rol: "SUPER_ADMIN", escuelaId: null };
const actual = {
  id: "esc1",
  nombre: "Escuela Norte",
  slug: "norte",
  colorPrimario: "#112233",
  activa: true,
};
const sinCambios = {
  escuelaId: "esc1",
  nombre: actual.nombre,
  slug: actual.slug,
  colorPrimario: actual.colorPrimario,
  activa: true,
};
const motivo = () => registrarAuditoria.mock.calls[0][1].motivo;

describe("editing a school leaves what it was before", () => {
  beforeEach(() => {
    registrarAuditoria.mockReset();
    obtenerEscuela.mockReset().mockResolvedValue(actual);
  });

  it("records the previous name, address and color", async () => {
    await editarEscuelaSuperAdmin(sa, {
      ...sinCambios,
      nombre: "Escuela Sur",
      slug: "sur",
      colorPrimario: "#445566",
    });
    expect(motivo()).toBe(
      "Cambió nombre (antes Escuela Norte), dirección pública (antes norte), color (antes #112233)",
    );
  });

  it("records a deactivation", async () => {
    await editarEscuelaSuperAdmin(sa, { ...sinCambios, activa: false });
    expect(motivo()).toBe("Cambió escuela desactivada");
  });

  it("records no reason when nothing changed", async () => {
    await editarEscuelaSuperAdmin(sa, sinCambios);
    expect(motivo()).toBeUndefined();
  });
});
