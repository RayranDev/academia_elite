/**
 * El cálculo diario escribe por grupos con el mismo bonus: la cantidad de escrituras
 * depende de cuántos valores distintos hay, no de cuántos jugadores.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  activos: vi.fn(),
  asistencias: vi.fn(),
  estadisticas: vi.fn(),
  updateMany: vi.fn(async ({ where }: { where: { id: { in: string[] } } }) => ({
    count: where.id.in.length,
  })),
  curva: vi.fn(),
}));
vi.mock("@/lib/db", () => ({
  db: { jugador: { findMany: m.activos, updateMany: m.updateMany } },
}));
vi.mock("@/repositories/evento.repository", () => ({
  asistenciasRecientesGlobal: m.asistencias,
  estadisticasRecientesGlobal: m.estadisticas,
}));
vi.mock("@/services/parametro-escuela.service", () => ({
  resolverCurvasEscuelas: async (ids: string[]) =>
    new Map(await Promise.all(ids.map(async (id) => [id, await m.curva(id)] as const))),
}));

import { CURVA } from "@/lib/curva";
import { recalcularMenDiario } from "@/services/curva.service";

const jugadores = (n: number, escuelaId = "e1") =>
  Array.from({ length: n }, (_, i) => ({ id: `${escuelaId}-j${i}`, escuelaId }));
const entreno = (jugadorId: string) => ({
  jugadorId,
  presente: true,
  evento: { tipo: "ENTRENAMIENTO" },
});
/** Qué bonus quedó escrito para cada jugador. */
const escrito = () =>
  new Map(
    (
      m.updateMany.mock.calls as unknown as [
        { where: { id: { in: string[] } }; data: { menBonus: number } },
      ][]
    ).flatMap(([{ where, data }]) => where.id.in.map((id) => [id, data.menBonus] as const)),
  );

beforeEach(() => {
  vi.clearAllMocks();
  m.asistencias.mockResolvedValue([]);
  m.estadisticas.mockResolvedValue([]);
  m.curva.mockResolvedValue(CURVA);
});

describe("recalcularMenDiario", () => {
  it("cada jugador recibe su propio bonus, sumando asistencia y rendimiento", async () => {
    m.activos.mockResolvedValue(jugadores(3));
    m.asistencias.mockResolvedValue([entreno("e1-j0"), entreno("e1-j1")]);
    m.estadisticas.mockResolvedValue([
      { jugadorId: "e1-j1", goles: 1, asistencias: 0, roja: false },
    ]);
    await expect(recalcularMenDiario()).resolves.toEqual({ actualizados: 3 });
    const bonus = escrito();
    expect(bonus.get("e1-j0")).toBeCloseTo(CURVA.GANANCIA_ENTRENO);
    expect(bonus.get("e1-j1")).toBeCloseTo(CURVA.GANANCIA_ENTRENO + CURVA.GANANCIA_GOL);
    // Sin actividad también se escribe: así baja a cero quien dejó de venir.
    expect(bonus.get("e1-j2")).toBe(0);
  });

  it("respeta la curva de cada escuela", async () => {
    m.activos.mockResolvedValue([...jugadores(1, "e1"), ...jugadores(1, "e2")]);
    m.asistencias.mockResolvedValue([entreno("e1-j0"), entreno("e2-j0")]);
    m.curva.mockImplementation(async (id: string) =>
      id === "e2" ? { ...CURVA, GANANCIA_ENTRENO: 2 } : CURVA,
    );
    await recalcularMenDiario();
    expect(escrito().get("e1-j0")).toBeCloseTo(CURVA.GANANCIA_ENTRENO);
    expect(escrito().get("e2-j0")).toBe(2);
  });

  it("2.500 jugadores con el mismo bonus son 3 escrituras, sin dejar a nadie afuera", async () => {
    m.activos.mockResolvedValue(jugadores(2500));
    await expect(recalcularMenDiario()).resolves.toEqual({ actualizados: 2500 });
    expect(m.updateMany).toHaveBeenCalledTimes(3);
    expect(escrito().size).toBe(2500);
  });

  it("sin jugadores activos no escribe nada", async () => {
    m.activos.mockResolvedValue([]);
    await expect(recalcularMenDiario()).resolves.toEqual({ actualizados: 0 });
    expect(m.updateMany).not.toHaveBeenCalled();
  });
});
