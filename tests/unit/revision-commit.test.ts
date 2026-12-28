/** Hallazgos de la revisión previa al commit: entradas de URL, cierre repetido y avisos. */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => {
  const falso = (valor: unknown) => vi.fn(async (..._args: unknown[]): Promise<unknown> => valor);
  return {
    eventoFindFirst: falso(null),
    eventoUpdateMany: falso({ count: 1 }),
    jugadorFindMany: falso([]),
    statsUpsert: vi.fn((args: unknown) => args),
    transaccion: falso([]),
    publicar: falso(undefined),
    listarPlantilla: falso([]),
  };
});
vi.mock("@/lib/db", () => ({
  db: {
    evento: { findFirst: m.eventoFindFirst, updateMany: m.eventoUpdateMany },
    jugador: { findMany: m.jugadorFindMany },
    estadisticaPartido: { upsert: m.statsUpsert },
    $transaction: m.transaccion,
  },
}));
vi.mock("@/services/dt-scope", () => ({
  categoriasDelDt: async () => ({ escuelaId: "e1", categoriaIds: ["c1"], entrenadorId: "t1" }),
}));
vi.mock("@/repositories/jugador.repository", async (original) => ({
  ...(await original<object>()),
  listarPlantilla: m.listarPlantilla,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.mock("@/actions/staff.actions", () => ({
  crearStaffAction: async () => ({ ok: true }),
  editarStaffAction: async () => ({ ok: true }),
  eliminarStaffAction: async () => ({ ok: true }),
}));
vi.mock("@/services/evento-resultados.service", async (original) => ({
  ...(await original<object>()),
  publicarResultadoYNotificar: m.publicar,
}));

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/auth/session", () => ({
  requireAuthContext: async () => ({ userId: "u-dt", rol: "DT", escuelaId: "e1" }),
}));

import type { AuthContext } from "@/lib/auth/context";
import { guardarEstadisticasAction } from "@/actions/evento.actions";
import { EstadisticasPartidoForm } from "@/components/dt/EstadisticasPartidoForm";
import { enteroPositivo, opcionValida, PAGINA_MAXIMA } from "@/lib/parametros-url";
import { porcentajeDeTope } from "@/lib/dt-perfil";
import { cargarEstadisticasDt } from "@/services/evento-resultados.service";
import { cerrarSesion } from "@/services/sesion.service";
import { FilaProgresoMen } from "@/components/dt/PerfilDt";
import { StaffPanel } from "@/components/escuela/StaffPanel";
import { ESTADOS_EVENTO } from "@/types";

const dt: AuthContext = { userId: "u-dt", rol: "DT", escuelaId: "e1" };
const partido = {
  id: "ev1",
  categoriaId: "c1",
  tipo: "PARTIDO",
  titulo: "Fecha 3",
  cancelado: false,
  periodo: "FINALIZADO",
  resultadoLocal: 2,
  resultadoVisitante: 1,
  convocados: [{ jugadorId: "j1" }],
  asistencias: [],
  estadisticas: [] as { jugadorId: string }[],
};
const linea = (jugadorId: string, goles = 0) => ({
  jugadorId,
  titular: false,
  goles,
  asistencias: 0,
  amarillas: 0,
  roja: false,
  azul: false,
});

beforeEach(() => {
  vi.clearAllMocks();
  m.eventoFindFirst.mockResolvedValue(partido);
  m.eventoUpdateMany.mockResolvedValue({ count: 1 });
  m.listarPlantilla.mockResolvedValue([]);
});

describe("parámetros de la URL", () => {
  it.each([
    ["abc", 1],
    ["", 1],
    [undefined, 1],
    ["-4", 1],
    ["0", 1],
    ["3", 3],
    ["1e99", 1],
    ["99999999999999999999", PAGINA_MAXIMA],
    [["2", "5"], 2],
  ])("la página %j se lee como %i", (valor, esperada) => {
    expect(enteroPositivo(valor as string)).toBe(esperada);
  });

  it("un filtro desconocido es «sin filtro»", () => {
    expect(opcionValida("CANCELADO", ESTADOS_EVENTO)).toBe("CANCELADO");
    expect(opcionValida("INVENTADO", ESTADOS_EVENTO)).toBeUndefined();
  });

  it("ninguna página interpreta `page` ni los filtros de eventos por su cuenta", () => {
    for (const archivo of readdirSync("src/app", { recursive: true, encoding: "utf8" })) {
      if (!archivo.endsWith("page.tsx")) continue;
      const fuente = readFileSync(`src/app/${archivo}`, "utf8");
      expect(fuente, archivo).not.toMatch(/parseInt\(|params\.\w+ as (Tipo|Estado)Evento/);
    }
  });
});

describe("cerrar la sesión", () => {
  it("el update solo cierra lo que sigue abierto", async () => {
    await cerrarSesion(dt, { eventoId: "ev1" });
    expect(m.eventoUpdateMany.mock.calls[0]![0]).toMatchObject({
      where: { id: "ev1", escuelaId: "e1", sesionCerradaAt: null },
    });
    expect(m.publicar).toHaveBeenCalledTimes(1);
  });

  it("repetir el cierre responde bien y no vuelve a avisar", async () => {
    m.eventoUpdateMany.mockResolvedValue({ count: 0 });
    await expect(cerrarSesion(dt, { eventoId: "ev1" })).resolves.toBeUndefined();
    expect(m.publicar).not.toHaveBeenCalled();
  });
});

describe("estadística del partido", () => {
  const sinConvocatoria = { ...partido, convocados: [] };
  const guardadas = () =>
    m.statsUpsert.mock.calls.map((c) => (c[0] as { create: { jugadorId: string } }).create.jugadorId);

  it("sin ninguna fila válida da error en vez de «guardada»", async () => {
    await expect(cargarEstadisticasDt(dt, "ev1", [linea("ajeno", 1)])).rejects.toThrow(
      "No hay jugadores del partido",
    );
    expect(m.transaccion).not.toHaveBeenCalled();
  });

  it("las filas se guardan juntas, en una transacción", async () => {
    await cargarEstadisticasDt(dt, "ev1", [linea("j1")]);
    expect(guardadas()).toEqual(["j1"]);
    expect(m.transaccion).toHaveBeenCalledTimes(1);
  });

  it("sin convocatoria guarda lo cargado del plantel, sin sumar partidos vacíos", async () => {
    m.eventoFindFirst.mockResolvedValue({ ...sinConvocatoria, estadisticas: [{ jugadorId: "j3" }] });
    m.listarPlantilla.mockResolvedValue([{ id: "j1" }, { id: "j2" }, { id: "j3" }]);
    await cargarEstadisticasDt(dt, "ev1", [linea("j1", 2), linea("j2"), linea("j3")]);
    expect(guardadas()).toEqual(["j1", "j3"]);
  });

  it("sin convocatoria y todo en cero no falla: el cierre sigue", async () => {
    m.eventoFindFirst.mockResolvedValue(sinConvocatoria);
    m.listarPlantilla.mockResolvedValue([{ id: "j1" }]);
    await expect(cargarEstadisticasDt(dt, "ev1", [linea("j1")])).resolves.toBeUndefined();
    expect(m.transaccion).not.toHaveBeenCalled();
  });
});

describe("titularidad al guardar la estadística", () => {
  /** La tabla que manda el cierre de sesión, más lo que se agregue de titular. */
  async function guardar(titular: string[]) {
    const fd = new FormData();
    fd.set("eventoId", "ev1");
    fd.append("jugadores", "j1");
    fd.set("goles_j1", "1");
    for (const v of titular) fd.append("titular_j1", v);
    expect(await guardarEstadisticasAction(fd)).toEqual({ ok: true });
    return (m.statsUpsert.mock.calls[0]![0] as { update: { titular?: boolean } }).update;
  }

  it("el cierre de sesión no la envía y no la borra", async () => {
    expect((await guardar([])).titular).toBeUndefined();
  });

  it("desmarcarla en la tabla del evento sí la quita", async () => {
    expect((await guardar(["off"])).titular).toBe(false);
  });

  it("marcada se guarda", async () => {
    expect((await guardar(["off", "on"])).titular).toBe(true);
  });

  it("la tabla del evento manda el campo aunque la casilla quede vacía", () => {
    const html = renderToStaticMarkup(
      createElement(EstadisticasPartidoForm, {
        eventoId: "ev1",
        convocados: [{ jugadorId: "j1", nombre: "Ana", apellido: "Ruiz", estadistica: null }],
      } as unknown as Parameters<typeof EstadisticasPartidoForm>[0]),
    );
    expect(html).toContain('<input type="hidden" name="titular_j1" value="off"/>');
  });
});

describe("barras de bonus del perfil del DT", () => {
  it("un tope 0 no divide por cero", () => {
    expect([porcentajeDeTope(0, 0), porcentajeDeTope(3, 6), porcentajeDeTope(9, 6)]).toEqual([
      0, 50, 100,
    ]);
  });

  it("cada barra dice cuál es, a la vista y para lectores de pantalla", () => {
    const jugador = {
      jugadorId: "j1",
      nombre: "Ana",
      apellido: "Ruiz",
      categoriaNombre: "Sub-12",
      bonusAsistencia: 0,
      bonusRendimiento: 0,
      bonusTotal: 0,
      entrenos: 1,
      partidos: 0,
      ausencias: 0,
      goles: 0,
      asistenciasGol: 0,
      rojas: 0,
    };
    const html = renderToStaticMarkup(
      createElement(FilaProgresoMen, { jugador, topeAsistencia: 0, topeRendimiento: 0 }),
    );
    expect(html).toContain(">Asistencia<");
    expect(html).toContain(">Rendimiento<");
    expect(html).toContain('aria-label="Bonus por asistencia"');
    expect(html).toContain('aria-label="Bonus por rendimiento"');
    expect(html).not.toMatch(/NaN|Infinity/);
  });
});

describe("contacto del staff", () => {
  it("un teléfono vacío no esconde el correo", () => {
    const html = renderToStaticMarkup(
      createElement(StaffPanel, {
        staff: [{ id: "s1", cargo: "OTRO", nombre: "Ana", telefono: "", email: "ana@demo.app" }],
      }),
    );
    const celda = html.match(/<td class="hidden px-4 py-2 text-muted sm:table-cell">(.*?)<\/td>/)![1];
    expect(celda).toContain("ana@demo.app");
  });
});
