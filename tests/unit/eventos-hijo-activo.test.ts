/**
 * Calendario y eventos de una familia con más de un hijo: siguen al hijo elegido
 * en el selector (solo su categoría) y, sin elección, muestran los de todos.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  listarHijos: vi.fn(),
  listarEventosCategorias: vi.fn(),
  listarEventosPaginado: vi.fn(),
  obtenerEvento: vi.fn(),
}));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/repositories/jugador.repository", async (original) => ({
  ...(await original<object>()),
  listarHijos: m.listarHijos,
}));
vi.mock("@/repositories/evento.repository", async (original) => ({
  ...(await original<object>()),
  listarEventosCategorias: m.listarEventosCategorias,
  listarEventosPaginado: m.listarEventosPaginado,
  obtenerEvento: m.obtenerEvento,
}));
vi.mock("@/repositories/observacion.repository", async (original) => ({
  ...(await original<object>()),
  listarObservacionesVisiblesDeEvento: async () => [],
}));

import type { AuthContext } from "@/lib/auth/context";
import {
  listarCalendarioJugador,
  listarEventosJugador,
} from "@/services/evento-agenda.service";
import { obtenerDetalleEventoJugador } from "@/services/evento-detalle.service";

const familia: AuthContext = { userId: "fam", rol: "JUGADOR", escuelaId: "e1" };
const hijos = [
  { id: "a", escuelaId: "e1", categoriaId: "c-sub10" },
  { id: "b", escuelaId: "e1", categoriaId: "c-sub14" },
];
const desde = new Date("2026-12-01");
const hasta = new Date("2026-12-31");

beforeEach(() => {
  vi.clearAllMocks();
  m.listarHijos.mockResolvedValue(hijos);
  m.listarEventosCategorias.mockResolvedValue([]);
  m.listarEventosPaginado.mockResolvedValue([[], 0]);
});

describe("calendario de la familia", () => {
  it("con un hijo elegido, solo la categoría de ese hijo", async () => {
    await listarCalendarioJugador(familia, desde, hasta, "b");
    expect(m.listarEventosCategorias).toHaveBeenCalledWith("e1", ["c-sub14"], desde, hasta);
  });

  it("sin elección, las categorías de todos sus hijos", async () => {
    await listarCalendarioJugador(familia, desde, hasta);
    expect(m.listarEventosCategorias).toHaveBeenCalledWith("e1", ["c-sub10", "c-sub14"], desde, hasta);
  });

  it("un id que no es de la cuenta no muestra nada ni consulta eventos", async () => {
    expect(await listarCalendarioJugador(familia, desde, hasta, "de-otra-familia")).toEqual([]);
    expect(m.listarEventosCategorias).not.toHaveBeenCalled();
  });
});

describe("listado de eventos de la familia", () => {
  it("con un hijo elegido, solo la categoría de ese hijo", async () => {
    await listarEventosJugador(familia, {}, "a");
    expect(m.listarEventosPaginado.mock.calls[0].slice(0, 2)).toEqual(["e1", ["c-sub10"]]);
  });

  it("un id ajeno responde como una cuenta sin hijos", async () => {
    const res = await listarEventosJugador(familia, {}, "de-otra-familia");
    expect(res).toEqual({ registros: [], total: 0, totalPaginas: 1, pagina: 1 });
    expect(m.listarEventosPaginado).not.toHaveBeenCalled();
  });
});

describe("detalle de un evento de la familia", () => {
  const hijosDeSub14 = [
    { id: "a", nombre: "Ana", apellido: "R", escuelaId: "e1", categoriaId: "c-sub14" },
    { id: "b", nombre: "Beto", apellido: "R", escuelaId: "e1", categoriaId: "c-sub14" },
    { id: "c", nombre: "Caro", apellido: "R", escuelaId: "e1", categoriaId: "c-sub10" },
  ];
  const evento = (categoriaId: string) => ({
    id: "ev1",
    tipo: "ENTRENAMIENTO",
    titulo: "Sesión",
    inicio: new Date("2026-12-10T10:00:00Z"),
    fin: new Date("2026-12-10T11:00:00Z"),
    categoriaId,
    categoria: { nombre: "Sub-14" },
    cancha: null,
    rival: null,
    esLocal: null,
    cancelado: false,
    periodo: null,
    sesionCerradaAt: null,
    resultadoLocal: null,
    resultadoVisitante: null,
    estadisticas: [],
    convocados: ["a", "b", "c"].map((id) => ({
      jugadorId: id,
      confirmacion: "PENDIENTE",
      jugador: { nombre: id.toUpperCase(), apellido: "R" },
    })),
  });
  const ids = async (elegido?: string, cat = "c-sub14") => {
    m.listarHijos.mockResolvedValue(hijosDeSub14);
    m.obtenerEvento.mockResolvedValue(evento(cat));
    return (await obtenerDetalleEventoJugador(familia, "ev1", elegido)).misHijos.map((h) => h.jugadorId);
  };

  it("sigue al hijo elegido cuando es de la categoría del evento", async () => {
    expect(await ids("b")).toEqual(["b"]);
  });

  it("sin elección, o con un elegido que no es del evento, muestra los hijos que corresponden", async () => {
    expect(await ids()).toEqual(["a", "b"]);
    expect(await ids("c")).toEqual(["a", "b"]);
    expect(await ids("de-otra-familia")).toEqual(["a", "b"]);
  });

  it("un evento de una categoría que no es de ningún hijo no existe", async () => {
    await expect(ids("a", "c-sub99")).rejects.toThrow(/no encontrado/i);
  });

  it("un hijo de otra escuela no abre el evento ni rompe: es como no tener hijos", async () => {
    m.listarHijos.mockResolvedValue([{ ...hijosDeSub14[0], escuelaId: "otra" }]);
    await expect(obtenerDetalleEventoJugador(familia, "ev1")).rejects.toThrow(/no encontrado/i);
    expect(m.obtenerEvento).not.toHaveBeenCalled();
  });
});
