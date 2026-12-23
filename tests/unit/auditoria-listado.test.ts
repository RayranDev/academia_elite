import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  listarAuditGlobal: vi.fn(),
  crearAuditGlobal: vi.fn(),
  nombresDeUsuarios: vi.fn(),
  nombresDeEscuelas: vi.fn(),
}));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/repositories/audit.repository", () => ({
  listarAuditGlobal: m.listarAuditGlobal,
  crearAuditGlobal: m.crearAuditGlobal,
  facetasAuditGlobal: vi.fn(async () => ({ acciones: [], entidades: [], roles: [] })),
}));
vi.mock("@/repositories/user.repository", () => ({ nombresDeUsuarios: m.nombresDeUsuarios }));
vi.mock("@/repositories/escuela.repository", () => ({ nombresDeEscuelas: m.nombresDeEscuelas }));

import type { AuthContext } from "@/lib/auth/context";
import { ForbiddenError } from "@/lib/errors";
import { listarAuditoria } from "@/services/audit.service";
import { exportarAuditoria } from "@/services/export-auditoria.service";

const admin: AuthContext = { userId: "sa", rol: "SUPER_ADMIN", escuelaId: null };
const fila = {
  id: "a1",
  actorId: "u1",
  actorRol: "DT",
  accion: "OTORGAR_LOGRO",
  entidad: "LogroJugador",
  entidadId: "x",
  escuelaId: "e1",
  motivo: null,
  createdAt: new Date("2026-12-23T15:00:00.000Z"),
};

beforeEach(() => {
  vi.clearAllMocks();
  m.listarAuditGlobal.mockResolvedValue({ rows: [fila], total: 60 });
  m.nombresDeUsuarios.mockResolvedValue([{ id: "u1", nombre: "Martín Herrera" }]);
  m.nombresDeEscuelas.mockResolvedValue([]);
});

describe("listado de auditoría", () => {
  it("muestra el nombre de la persona y avisa si la escuela ya no existe", async () => {
    const { registros } = await listarAuditoria(admin);
    expect(registros[0]).toMatchObject({ actorNombre: "Martín Herrera", escuelaNombre: null });
  });

  it("una página que no existe muestra la última", async () => {
    const res = await listarAuditoria(admin, { pagina: 40, accion: "OTORGAR_LOGRO" });
    expect(res).toMatchObject({ pagina: 2, totalPaginas: 2 });
    expect(m.listarAuditGlobal).toHaveBeenLastCalledWith(
      expect.objectContaining({ skip: 50, accion: "OTORGAR_LOGRO" }),
    );
  });

  it("solo la ve la plataforma", async () => {
    const dt: AuthContext = { userId: "d", rol: "DT", escuelaId: "e1", entrenadorId: "t" };
    await expect(listarAuditoria(dt)).rejects.toThrow(ForbiddenError);
    await expect(exportarAuditoria(dt)).rejects.toThrow(ForbiddenError);
    expect(m.listarAuditGlobal).not.toHaveBeenCalled();
  });
});

describe("Excel de auditoría", () => {
  it("descarga con los filtros de la pantalla y deja registrado que fue parcial", async () => {
    await exportarAuditoria(admin, { accion: "OTORGAR_LOGRO", actorRol: "DT" });
    expect(m.listarAuditGlobal).toHaveBeenCalledWith(
      expect.objectContaining({ accion: "OTORGAR_LOGRO", actorRol: "DT" }),
    );
    expect(m.crearAuditGlobal).toHaveBeenCalledWith(
      expect.objectContaining({ accion: "EXPORT_AUDITORIA", motivo: "Con filtros: accion, rol" }),
    );
  });
});
