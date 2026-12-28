/**
 * Un evento cancelado no se presenta como vigente (próximos, último partido) y
 * no admite cambios, pero la familia lo sigue viendo marcado. Lo ya registrado
 * se sigue contando, así que con datos cargados no se puede cancelar.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => {
  const consulta = () => vi.fn(async (..._args: unknown[]): Promise<unknown> => []);
  return {
    eventoFindMany: consulta(),
    eventoFindFirst: consulta(),
    asistenciaFindMany: consulta(),
    asistenciaCount: consulta(),
    asistenciaGroupBy: consulta(),
    statsFindMany: consulta(),
    statsCount: consulta(),
    statsAggregate: consulta(),
    statsGroupBy: consulta(),
    convocadoFindUnique: consulta(),
    convocadoUpdate: consulta(),
    eventoUpdateMany: consulta(),
    jugadorFindMany: consulta(),
  };
});
vi.mock("@/lib/db", () => ({
  db: {
    jugador: { findMany: m.jugadorFindMany },
    evento: {
      findMany: m.eventoFindMany,
      findFirst: m.eventoFindFirst,
      updateMany: m.eventoUpdateMany,
    },
    asistencia: {
      findMany: m.asistenciaFindMany,
      count: m.asistenciaCount,
      groupBy: m.asistenciaGroupBy,
    },
    estadisticaPartido: {
      findMany: m.statsFindMany,
      count: m.statsCount,
      aggregate: m.statsAggregate,
      groupBy: m.statsGroupBy,
    },
    jugadorConvocado: { findUnique: m.convocadoFindUnique, update: m.convocadoUpdate },
  },
}));
vi.mock("@/repositories/jugador.repository", async (original) => ({
  ...(await original<object>()),
  listarHijos: async () => [{ id: "j1", escuelaId: "e1", categoriaId: "c1" }],
}));
vi.mock("@/services/dt-scope", () => ({
  categoriasDelDt: async () => ({ escuelaId: "e1", categoriaIds: ["c1"], entrenadorId: "t1" }),
}));

vi.mock("next/navigation", async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
}));
vi.mock("@/lib/auth/session", () => ({
  requireAuthContext: async () => ({ userId: "u-dt", rol: "DT", escuelaId: "e1" }),
}));
vi.mock("@/repositories/observacion.repository", async (original) => ({
  ...(await original<object>()),
  listarObservacionesDeEvento: async () => [],
}));
vi.mock("@/repositories/sede.repository", async (original) => ({
  ...(await original<object>()),
  listarSedes: async () => [],
}));

import type { AuthContext } from "@/lib/auth/context";
import * as eventos from "@/repositories/evento.repository";
import * as deportiva from "@/repositories/gestion-deportiva.repository";
import { asistenciaPorEvento } from "@/repositories/dashboard-escuela.repository";
import {
  cancelarEventoDt,
  confirmarConvocatoria,
  pasarListaDt,
} from "@/services/evento.service";
import {
  cargarEstadisticasDt,
  cargarResultadoDt,
} from "@/services/evento-resultados.service";
import {
  listarCalendarioDt,
  listarCalendarioJugador,
  listarEventosJugador,
} from "@/services/evento-agenda.service";
import { iniciarSesion } from "@/services/sesion.service";
import { EventoDelDia } from "@/components/calendar/MonthGrid";
import EventoDetallePage from "@/app/dt/eventos/[id]/page";
import SesionPage from "@/app/dt/eventos/[id]/sesion/page";
import { descartarColaGuardada } from "@/lib/eventos/cola-asistencia";

const familia: AuthContext = { userId: "fam", rol: "JUGADOR", escuelaId: "e1" };
const dt: AuthContext = { userId: "u-dt", rol: "DT", escuelaId: "e1" };
const desde = new Date("2026-12-01T05:00:00Z");
const hasta = new Date("2026-12-31T05:00:00Z");
const cancelado = {
  id: "ev1",
  escuelaId: "e1",
  categoriaId: "c1",
  categoria: { nombre: "Sub-12" },
  tipo: "PARTIDO",
  titulo: "Fecha 3",
  inicio: hasta,
  fin: hasta,
  rival: "Rival",
  esLocal: true,
  resultadoLocal: null,
  resultadoVisitante: null,
  cancelado: true,
  periodo: "NO_INICIADO",
  sesionCerradaAt: null,
  convocados: [{ jugadorId: "j1", confirmacion: "PENDIENTE", jugador: { nombre: "Ana", apellido: "Ruiz" } }],
  asistencias: [],
  estadisticas: [],
};

type Where = Record<string, unknown> & { evento?: Record<string, unknown> };
const where = (mock: typeof m.eventoFindMany, llamada = 0) =>
  (mock.mock.calls[llamada]![0] as { where: Where }).where;

beforeEach(() => {
  vi.clearAllMocks();
  m.statsAggregate.mockResolvedValue({ _sum: {}, _count: { _all: 0 } });
  m.statsCount.mockResolvedValue(0);
  m.asistenciaCount.mockResolvedValue(0);
});

describe("consultas de la familia, el DT y la escuela", () => {
  it("próximos y último partido no traen cancelados, siempre dentro de la escuela", async () => {
    await eventos.proximosEventosDeCategoria("e1", "c1", "j1");
    await eventos.ultimoPartidoDeCategoria("e1", "c1");
    expect(where(m.eventoFindMany)).toMatchObject({ escuelaId: "e1", cancelado: false });
    expect(where(m.eventoFindFirst)).toMatchObject({ escuelaId: "e1", cancelado: false });
  });

  it("los totales siguen contando lo que ya estaba registrado", async () => {
    await eventos.resumenEstadisticasJugador("e1", "j1");
    await eventos.ultimasEstadisticasJugador("e1", "j1");
    await eventos.contarAsistenciasJugador("e1", "j1", desde);
    await eventos.asistenciasRecientesDeJugadores("e1", ["j1"], desde);
    await eventos.estadisticasRecientesDeJugadores("e1", ["j1"], desde);
    await eventos.asistenciasRecientesGlobal(desde);
    await eventos.estadisticasRecientesGlobal(desde);
    await deportiva.asistenciaPorCategoria("e1", new Map());
    await deportiva.asistenciaPorJugador("e1");
    await deportiva.estadisticasGoleadoresByEscuela("e1");
    await asistenciaPorEvento("e1", desde);
    const todas = [
      m.statsAggregate,
      m.statsCount,
      m.statsFindMany,
      m.statsGroupBy,
      m.asistenciaFindMany,
      m.asistenciaCount,
      m.asistenciaGroupBy,
    ].flatMap((mock) => mock.mock.calls.map((c) => (c[0] as { where: Where }).where));
    expect(todas).toHaveLength(12);
    for (const w of todas) expect(JSON.stringify(w)).not.toContain("cancelado");
  });
});

describe("cancelar un evento", () => {
  const vigente = { ...cancelado, cancelado: false };

  it("la condición de «sin datos» viaja en el mismo update, dentro de la escuela", async () => {
    m.eventoFindFirst.mockResolvedValue(vigente);
    m.eventoUpdateMany.mockResolvedValue({ count: 1 });
    m.jugadorFindMany.mockResolvedValue([]);
    await cancelarEventoDt(dt, "ev1");
    expect(where(m.eventoUpdateMany)).toEqual({
      id: "ev1",
      escuelaId: "e1",
      cancelado: false,
      resultadoLocal: null,
      resultadoVisitante: null,
      asistencias: { none: {} },
      estadisticas: { none: {} },
    });
  });

  it("con datos no se cancela ni se avisa a las familias", async () => {
    m.eventoFindFirst.mockResolvedValue(vigente);
    m.eventoUpdateMany.mockResolvedValue({ count: 0 });
    await expect(cancelarEventoDt(dt, "ev1")).rejects.toThrow(
      "Este evento ya tiene resultado o asistencia registrados y no se puede cancelar.",
    );
    expect(m.jugadorFindMany).not.toHaveBeenCalled();
  });

  it.each([
    ["resultado", { resultadoLocal: 0 }],
    ["lista", { asistencias: [{ jugadorId: "j1", presente: true }] }],
    ["estadísticas", { estadisticas: [{ jugadorId: "j1" }] }],
    ["nada", {}],
  ])("el detalle del DT con %s ofrece cancelar solo si no hay datos", async (caso, datos) => {
    m.eventoFindFirst.mockResolvedValue({ ...vigente, ...datos });
    const html = renderToStaticMarkup(
      await EventoDetallePage({ params: Promise.resolve({ id: "ev1" }) }),
    );
    expect(html.includes("Cancelar evento")).toBe(caso === "nada");
    expect(html.includes("No se puede cancelar:")).toBe(caso !== "nada");
  });
});

describe("Modo Sesión de un evento cancelado", () => {
  const abrir = () => SesionPage({ params: Promise.resolve({ id: "ev1" }) });

  it("lleva al detalle, que lo muestra como cancelado", async () => {
    m.eventoFindFirst.mockResolvedValue(cancelado);
    await expect(abrir()).rejects.toMatchObject({
      digest: expect.stringContaining("/dt/eventos/ev1;"),
    });
  });

  it("el de otra escuela sigue siendo «no encontrado»", async () => {
    // El repositorio filtra por escuelaId: para otra escuela no hay evento.
    m.eventoFindFirst.mockResolvedValue(null);
    await expect(abrir()).rejects.toMatchObject({ digest: expect.stringContaining("404") });
  });

  it("descarta las marcas sin enviar y dice cuántas eran", () => {
    const guardado = new Map([["sesion:ev1:cola", JSON.stringify([{}, {}])]]);
    const storage = {
      getItem: (k: string) => guardado.get(k) ?? null,
      removeItem: (k: string) => void guardado.delete(k),
    };
    expect(descartarColaGuardada(storage, "ev1")).toBe(2);
    expect(guardado.size).toBe(0);
    expect(descartarColaGuardada(storage, "ev1")).toBe(0);
  });
});

describe("la familia se entera de la cancelación", () => {
  it("el calendario (familia y DT) y el listado lo entregan marcado", async () => {
    m.eventoFindMany.mockResolvedValue([cancelado]);
    const [deFamilia] = await listarCalendarioJugador(familia, desde, hasta);
    const [deDt] = await listarCalendarioDt(dt, desde, hasta);
    expect([deFamilia!.cancelado, deDt!.cancelado]).toEqual([true, true]);
    expect(where(m.eventoFindMany)).not.toHaveProperty("cancelado");

    // El listado usa `count` además de `findMany`.
    const { db } = await import("@/lib/db");
    Object.assign(db.evento, { count: async () => 1 });
    const listado = await listarEventosJugador(familia);
    expect(listado.registros[0]).toMatchObject({ cancelado: true, estado: "CANCELADO" });
  });

  it("la fila del calendario dice «Cancelado»", async () => {
    m.eventoFindMany.mockResolvedValue([cancelado]);
    const [evento] = await listarCalendarioJugador(familia, desde, hasta);
    const fila = (e: typeof evento) =>
      renderToStaticMarkup(createElement(EventoDelDia, { evento: e!, eventoBase: "/x/" }));
    expect(fila(evento)).toContain("Cancelado");
    expect(fila(evento)).toContain("line-through");
    expect(fila({ ...evento!, cancelado: false })).not.toContain("Cancelado");
  });
});

describe("un evento cancelado no admite cambios", () => {
  beforeEach(() => m.eventoFindFirst.mockResolvedValue(cancelado));

  it.each([
    ["responder la convocatoria", () => confirmarConvocatoria(familia, "ev1", "j1", "CONFIRMADO")],
    ["cargar el resultado", () => cargarResultadoDt(dt, "ev1", 1, 0)],
    ["cargar estadísticas", () => cargarEstadisticasDt(dt, "ev1", [])],
    ["pasar lista", () => pasarListaDt(dt, "ev1", [])],
    ["correr la sesión", () => iniciarSesion(dt, "ev1")],
  ])("no deja %s", async (_nombre, accion) => {
    m.convocadoFindUnique.mockResolvedValue({ jugadorId: "j1" });
    await expect(accion()).rejects.toThrow("Este evento fue cancelado.");
    expect(m.convocadoUpdate).not.toHaveBeenCalled();
  });
});

describe("detalle del DT de un evento cancelado", () => {
  it("avisa que se canceló y no ofrece cargar nada", async () => {
    m.eventoFindFirst.mockResolvedValue(cancelado);
    const html = renderToStaticMarkup(
      await EventoDetallePage({ params: Promise.resolve({ id: "ev1" }) }),
    );
    expect(html).toContain("Este evento fue cancelado");
    for (const titulo of ["Pasar lista", ">Resultado<", "Estadística individual", "Editar"]) {
      expect(html, titulo).not.toContain(titulo);
    }
  });
});
