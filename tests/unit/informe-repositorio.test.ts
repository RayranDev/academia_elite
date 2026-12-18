import { beforeEach, describe, expect, it, vi } from "vitest";

const observaciones = vi.fn();
const asistencias = vi.fn();
const estadisticas = vi.fn();

vi.mock("@/lib/db", () => ({
  db: {
    observacionJugador: { findMany: observaciones },
    asistencia: { findMany: asistencias },
    estadisticaPartido: { findMany: estadisticas },
  },
}));

const { comentariosVisiblesEnRango, asistenciasEnRango, estadisticasEnRango } = await import(
  "@/repositories/informe.repository"
);

const desde = new Date("2026-01-01T05:00:00Z");
const hasta = new Date("2026-02-01T05:00:00Z");

beforeEach(() => vi.clearAllMocks());

describe("filtros del informe", () => {
  it("solo trae comentarios que el DT marcó visibles para la familia", () => {
    comentariosVisiblesEnRango("esc1", "j1", desde, hasta);
    expect(observaciones.mock.calls[0]![0].where).toEqual({
      escuelaId: "esc1",
      jugadorId: "j1",
      visiblePadre: true,
      createdAt: { gte: desde, lt: hasta },
    });
  });

  it("ignora los eventos cancelados", () => {
    asistenciasEnRango("esc1", "j1", desde, hasta);
    estadisticasEnRango("esc1", "j1", desde, hasta);
    for (const consulta of [asistencias, estadisticas]) {
      expect(consulta.mock.calls[0]![0].where).toMatchObject({
        escuelaId: "esc1",
        jugadorId: "j1",
        evento: { cancelado: false, inicio: { gte: desde, lt: hasta } },
      });
    }
  });
});
