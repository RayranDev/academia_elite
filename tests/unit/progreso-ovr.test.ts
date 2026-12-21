import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * «Quienes más progresan» (ranking interno de la escuela): OVR de la última
 * evaluación vigente menos el de la primera dentro de los últimos 6 meses.
 */
const { db, listarCategorias } = vi.hoisted(() => ({
  db: { jugador: { findMany: vi.fn() } },
  listarCategorias: vi.fn(async () => []),
}));
vi.mock("@/lib/db", () => ({ db }));
vi.mock("@/repositories/categoria.repository", () => ({ listarCategorias }));

import {
  calcularProgresoOvr,
  inicioPeriodoProgreso,
  type JugadorConEvaluaciones,
} from "@/lib/progreso-ovr";
import { obtenerProgresoEscuela } from "@/services/gestion-deportiva.service";
import type { AuthContext } from "@/lib/auth/context";

function jugador(
  id: string,
  ovrs: [dia: string, ovr: number][],
): JugadorConEvaluaciones {
  return {
    jugadorId: id,
    nombre: id,
    apellido: id,
    categoriaNombre: "Sub 12",
    evaluaciones: ovrs.map(([dia, ovr]) => ({ fecha: new Date(dia), ovr })),
  };
}

describe("calcularProgresoOvr", () => {
  it("resta el OVR de la primera evaluación al de la última, por fecha", () => {
    const r = calcularProgresoOvr([
      jugador("a", [
        ["2026-11-01", 70],
        ["2026-08-01", 60],
        ["2026-09-01", 90],
      ]),
    ]);
    expect(r.filas).toEqual([
      {
        jugadorId: "a",
        nombre: "a",
        apellido: "a",
        categoriaNombre: "Sub 12",
        ovrAntes: 60,
        ovrAhora: 70,
        cambio: 10,
        evaluaciones: 3,
      },
    ]);
  });

  it("ordena por cambio y deja fuera a quien no subió", () => {
    const r = calcularProgresoOvr([
      jugador("igual", [["2026-08-01", 60], ["2026-09-01", 60]]),
      jugador("poco", [["2026-08-01", 60], ["2026-09-01", 62]]),
      jugador("baja", [["2026-08-01", 60], ["2026-09-01", 55]]),
      jugador("mucho", [["2026-08-01", 60], ["2026-09-01", 68]]),
    ]);
    expect(r.filas.map((f) => f.jugadorId)).toEqual(["mucho", "poco"]);
    expect(r.conComparacion).toBe(4);
    expect(r.sinComparacion).toBe(0);
  });

  it("excluye y cuenta a quienes tienen menos de 2 evaluaciones", () => {
    const r = calcularProgresoOvr([
      jugador("ninguna", []),
      jugador("una", [["2026-08-01", 60]]),
      jugador("dos", [["2026-08-01", 60], ["2026-09-01", 61]]),
    ]);
    expect(r.filas.map((f) => f.jugadorId)).toEqual(["dos"]);
    expect(r.sinComparacion).toBe(2);
    expect(r.conComparacion).toBe(1);
  });

  it("muestra como máximo 20", () => {
    const muchos = Array.from({ length: 25 }, (_, i) =>
      jugador(`j${i}`, [["2026-08-01", 40], ["2026-09-01", 41 + i]]),
    );
    const r = calcularProgresoOvr(muchos);
    expect(r.filas).toHaveLength(20);
    expect(r.filas[0].cambio).toBe(25);
  });
});

describe("inicioPeriodoProgreso", () => {
  it("son 6 meses antes del día de la escuela", () => {
    // 2026-12-22 02:00 UTC todavía es 21 de diciembre en Colombia.
    expect(inicioPeriodoProgreso(new Date("2026-12-22T02:00:00Z"))).toEqual({
      desde: "2026-06-21",
      hasta: "2026-12-21",
    });
  });

  it("recorta al último día cuando el mes de destino es más corto", () => {
    expect(inicioPeriodoProgreso(new Date("2026-08-31T15:00:00Z")).desde).toBe(
      "2026-02-28",
    );
  });
});

describe("obtenerProgresoEscuela", () => {
  const ctx: AuthContext = {
    userId: "adm1",
    rol: "ESCUELA_ADMIN",
    escuelaId: "esc1",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    db.jugador.findMany.mockResolvedValue([
      {
        id: "ju1",
        nombre: "Lucas",
        apellido: "García",
        categoria: { nombre: "Sub 12" },
        evaluaciones: [
          { fecha: new Date("2026-08-01"), statsCalculados: { ovr: 50 } },
          { fecha: new Date("2026-09-01"), statsCalculados: null },
          { fecha: new Date("2026-10-01"), statsCalculados: { ovr: 57 } },
        ],
      },
    ]);
  });

  it("acota jugadores y evaluaciones a la escuela, sin anuladas", async () => {
    const r = await obtenerProgresoEscuela(ctx, new Date("2026-12-21T12:00:00Z"));

    const consulta = db.jugador.findMany.mock.calls[0][0];
    expect(consulta.where).toEqual({ escuelaId: "esc1", estado: "ACTIVO" });
    expect(consulta.select.evaluaciones.where).toEqual({
      escuelaId: "esc1",
      anulada: false,
      // Medianoche de Colombia del primer día del periodo.
      fecha: { gte: new Date("2026-06-21T05:00:00Z") },
    });
    expect(r).toMatchObject({ desde: "2026-06-21", hasta: "2026-12-21" });
    expect(r.filas[0]).toMatchObject({ ovrAntes: 50, ovrAhora: 57, cambio: 7 });
    // La evaluación sin snapshot no cuenta.
    expect(r.filas[0].evaluaciones).toBe(2);
  });

  it.each(["DT", "JUGADOR", "SUPER_ADMIN"] as const)(
    "%s no puede consultarlo",
    async (rol) => {
      await expect(obtenerProgresoEscuela({ ...ctx, rol })).rejects.toThrow();
      expect(db.jugador.findMany).not.toHaveBeenCalled();
    },
  );
});
