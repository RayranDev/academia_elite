/**
 * Detalle de un evento para el DT: resumen de la asistencia marcada, nota de la
 * sesión y observaciones. Se mockean solo los repositorios y el alcance del DT.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  categoriasDelDt: vi.fn(),
  obtenerEvento: vi.fn(),
  listarObservacionesDeEvento: vi.fn(),
  listarObservacionesVisiblesDeEvento: vi.fn(),
  listarHijos: vi.fn(),
}));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/services/dt-scope", () => ({ categoriasDelDt: m.categoriasDelDt }));
vi.mock("@/repositories/jugador.repository", async (original) => ({
  ...(await original<object>()),
  listarHijos: m.listarHijos,
}));
vi.mock("@/repositories/evento.repository", async (original) => ({
  ...(await original<object>()),
  obtenerEvento: m.obtenerEvento,
}));
vi.mock("@/repositories/observacion.repository", async (original) => ({
  ...(await original<object>()),
  listarObservacionesDeEvento: m.listarObservacionesDeEvento,
  listarObservacionesVisiblesDeEvento: m.listarObservacionesVisiblesDeEvento,
}));

import type { AuthContext } from "@/lib/auth/context";
import { NotFoundError } from "@/lib/errors";
import {
  obtenerDetalleEventoDt,
  obtenerDetalleEventoJugador,
} from "@/services/evento-detalle.service";

const dt: AuthContext = { userId: "u-dt", rol: "DT", escuelaId: "esc1", entrenadorId: "dt1" };
const familia: AuthContext = { userId: "fam", rol: "JUGADOR", escuelaId: "esc1" };

const asistencia = (jugadorId: string, presente: boolean, justificado = false) => ({
  jugadorId,
  presente,
  justificado,
});

function evento(sobrescribe: Record<string, unknown> = {}) {
  return {
    id: "ev1",
    escuelaId: "esc1",
    categoriaId: "cat1",
    categoria: { id: "cat1", nombre: "Sub-14" },
    cancha: null,
    canchaId: null,
    tipo: "ENTRENAMIENTO",
    titulo: "Técnico",
    rival: null,
    esLocal: null,
    notas: null,
    notaSesion: "Buen ritmo",
    cancelado: false,
    periodo: "NO_INICIADO",
    sesionCerradaAt: new Date("2026-12-22T12:00:00Z"),
    inicio: new Date("2026-12-22T10:00:00Z"),
    fin: new Date("2026-12-22T11:00:00Z"),
    resultadoLocal: null,
    resultadoVisitante: null,
    convocados: [
      {
        jugadorId: "j1",
        confirmacion: "CONFIRMADO",
        jugador: { id: "j1", nombre: "Ana", apellido: "Ruiz" },
      },
    ],
    asistencias: [] as ReturnType<typeof asistencia>[],
    estadisticas: [],
    ...sobrescribe,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  m.categoriasDelDt.mockResolvedValue({
    escuelaId: "esc1",
    entrenadorId: "dt1",
    categoriaIds: ["cat1"],
  });
  m.listarObservacionesDeEvento.mockResolvedValue([]);
  m.listarObservacionesVisiblesDeEvento.mockResolvedValue([]);
});

describe("obtenerDetalleEventoDt: resumen de la sesión", () => {
  it("cuenta presentes, justificados y ausentes sobre la asistencia MARCADA", async () => {
    m.obtenerEvento.mockResolvedValue(
      evento({
        asistencias: [
          asistencia("j1", true),
          // Sumado en cancha: nunca fue convocado y igual cuenta.
          asistencia("j9", true),
          asistencia("j2", false, true),
          asistencia("j3", false),
          asistencia("j4", false),
        ],
      }),
    );
    const d = await obtenerDetalleEventoDt(dt, "ev1");
    expect(d.resumenAsistencia).toEqual({ presentes: 2, justificados: 1, ausentes: 2 });
    expect(d.notaSesion).toBe("Buen ritmo");
  });

  it("sin asistencia marcada, todo en cero (no se inventa a partir de la convocatoria)", async () => {
    m.obtenerEvento.mockResolvedValue(evento());
    const d = await obtenerDetalleEventoDt(dt, "ev1");
    expect(d.resumenAsistencia).toEqual({ presentes: 0, justificados: 0, ausentes: 0 });
    expect(d.observaciones).toEqual([]);
  });

  it("las observaciones se piden por escuela y evento, con el nombre del jugador", async () => {
    m.obtenerEvento.mockResolvedValue(evento());
    m.listarObservacionesDeEvento.mockResolvedValue([
      {
        id: "o1",
        jugadorId: "j1",
        texto: "Gran actitud",
        visiblePadre: true,
        createdAt: new Date("2026-12-22T10:30:00Z"),
        jugador: { nombre: "Ana", apellido: "Ruiz" },
      },
    ]);
    const d = await obtenerDetalleEventoDt(dt, "ev1");
    expect(m.obtenerEvento).toHaveBeenCalledWith("esc1", "ev1");
    expect(m.listarObservacionesDeEvento).toHaveBeenCalledWith("esc1", "ev1");
    expect(d.observaciones).toEqual([
      {
        id: "o1",
        jugadorNombre: "Ana Ruiz",
        texto: "Gran actitud",
        visiblePadre: true,
        creadaAt: "2026-12-22T10:30:00.000Z",
      },
    ]);
  });

  it("un evento de otra categoría del DT, o que no existe, es 404 y no consulta observaciones", async () => {
    m.obtenerEvento.mockResolvedValue(evento({ categoriaId: "cat-ajena" }));
    await expect(obtenerDetalleEventoDt(dt, "ev1")).rejects.toBeInstanceOf(NotFoundError);
    m.obtenerEvento.mockResolvedValue(null);
    await expect(obtenerDetalleEventoDt(dt, "ev1")).rejects.toBeInstanceOf(NotFoundError);
    expect(m.listarObservacionesDeEvento).not.toHaveBeenCalled();
  });
});

describe("detalle para la familia: solo observaciones visibles", () => {
  it("usa la consulta de visibles y nunca la de todas las observaciones", async () => {
    m.listarHijos.mockResolvedValue([{ id: "j1", escuelaId: "esc1", categoriaId: "cat1" }]);
    m.obtenerEvento.mockResolvedValue(evento());
    m.listarObservacionesVisiblesDeEvento.mockResolvedValue([
      { id: "o1", texto: "Visible", createdAt: new Date("2026-12-22T10:30:00Z") },
    ]);
    const d = await obtenerDetalleEventoJugador(familia, "ev1");
    expect(m.listarObservacionesVisiblesDeEvento).toHaveBeenCalledWith("esc1", "ev1", "j1");
    expect(m.listarObservacionesDeEvento).not.toHaveBeenCalled();
    expect(d.misHijos[0].observaciones).toEqual([
      { id: "o1", texto: "Visible", fecha: "2026-12-22T10:30:00.000Z" },
    ]);
  });
});
