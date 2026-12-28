/**
 * Qué ingresos quedan en el AuditLog: todos los fallos, y los correctos solo de
 * quienes administran datos de otros. Anotar nunca impide entrar.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const crearAuditGlobal = vi.hoisted(() => vi.fn());
vi.mock("@/repositories/audit.repository", () => ({ crearAuditGlobal }));

import { anotarIngreso } from "@/services/rastro-ingreso";

const cuenta = (rol: string) => ({ id: "u1", rol, escuelaId: "esc1" });
const acciones = () => crearAuditGlobal.mock.calls.map(([fila]) => fila.accion);

beforeEach(() => {
  crearAuditGlobal.mockReset();
});

describe("anotarIngreso", () => {
  it("anota el ingreso correcto de quien administra, no el de una familia", async () => {
    await anotarIngreso(cuenta("DT"), true);
    await anotarIngreso(cuenta("JUGADOR"), true);
    expect(acciones()).toEqual(["INGRESO_CORRECTO"]);
  });

  it("anota los fallos de cualquier cuenta", async () => {
    await anotarIngreso(cuenta("JUGADOR"), false);
    expect(acciones()).toEqual(["INGRESO_FALLIDO"]);
  });

  it("si no se puede anotar, el ingreso sigue", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    crearAuditGlobal.mockRejectedValue(new Error("sin base"));
    await expect(anotarIngreso(cuenta("SUPER_ADMIN"), true)).resolves.toBeUndefined();
    error.mockRestore();
  });
});
