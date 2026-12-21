import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { AuthContext } from "@/lib/auth/context";

const { listarCategorias, eventosParaMatrizAsistencia } = vi.hoisted(() => ({
  listarCategorias: vi.fn(),
  eventosParaMatrizAsistencia: vi.fn(),
}));

vi.mock("@/repositories/categoria.repository", () => ({ listarCategorias }));
vi.mock("@/repositories/jugador.repository", () => ({ listarPlantilla: vi.fn() }));
vi.mock("@/repositories/gestion-deportiva.repository", () => ({
  eventosParaMatrizAsistencia,
}));

import { obtenerAsistenciaMensualEscuela } from "@/services/gestion-deportiva.service";

const ctx = {
  userId: "u1",
  rol: "ESCUELA_ADMIN",
  escuelaId: "e1",
} as AuthContext;

// Un entrenamiento del 30 de noviembre a las 19:30 en Colombia: en UTC ya es diciembre.
const nocheDeFinDeMes = new Date("2026-12-01T00:30:00.000Z");

// El servidor de producción corre en UTC; la escuela, en America/Bogota.
const zonaOriginal = process.env.TZ;
beforeAll(() => {
  process.env.TZ = "UTC";
});
afterAll(() => {
  process.env.TZ = zonaOriginal;
});

describe("matriz de asistencia por mes", () => {
  it("agrupa cada evento en el mes de la escuela, no en el del servidor", async () => {
    listarCategorias.mockResolvedValue([{ id: "c1", nombre: "Sub-12" }]);
    eventosParaMatrizAsistencia.mockResolvedValue([
      { categoriaId: "c1", inicio: nocheDeFinDeMes, asistencias: [{ presente: true }] },
    ]);

    const { meses, filas } = await obtenerAsistenciaMensualEscuela(
      ctx,
      new Date("2026-12-21T15:00:00.000Z"),
    );

    expect(meses).toEqual(["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"]);
    expect(filas[0].celdas.find((c) => c.mes === "2026-11")?.porcentaje).toBe(100);
    expect(filas[0].celdas.find((c) => c.mes === "2026-12")?.porcentaje).toBeNull();
  });

  it("la ventana no avanza de mes antes de que avance en Colombia", async () => {
    listarCategorias.mockResolvedValue([]);
    eventosParaMatrizAsistencia.mockResolvedValue([]);

    const { meses } = await obtenerAsistenciaMensualEscuela(ctx, nocheDeFinDeMes);

    expect(meses.at(-1)).toBe("2026-11");
    expect(eventosParaMatrizAsistencia).toHaveBeenLastCalledWith(
      "e1",
      new Date("2026-06-01T05:00:00.000Z"),
    );
  });
});
