import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ExcelJS from "exceljs";
import { EgresosPanel } from "@/components/escuela/EgresosPanel";
import { finDeDiaEscuela, rangoDeFiltro } from "@/lib/fecha-calendario";
import EventosDtPage from "@/app/dt/(secciones)/eventos/page";
import EventosJugadorPage from "@/app/jugador/(secciones)/eventos/page";
import { listarAuditoria } from "@/services/audit.service";
import { ventanaActiva } from "@/lib/logros";
import { anuncioSchema } from "@/lib/validators/mensaje";
import { parseXlsx } from "@/lib/xlsx";

const m = vi.hoisted(() => ({
  listarEventosDt: vi.fn(),
  listarEventosJugador: vi.fn(),
  listarAuditGlobal: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/auth/session", () => ({ requireAuthContext: async () => ({}) }));
vi.mock("@/lib/auth/cookie-hijo-activo", () => ({ leerHijoActivo: async () => null }));
vi.mock("@/services/hijo-activo.service", () => ({ resolverHijoActivo: async () => null }));
vi.mock("@/services/evento-agenda.service", () => ({
  listarEventosDt: m.listarEventosDt,
  listarEventosJugador: m.listarEventosJugador,
}));
vi.mock("@/repositories/audit.repository", () => ({
  listarAuditGlobal: m.listarAuditGlobal,
  facetasAuditGlobal: async () => ({ acciones: [], entidades: [], roles: [] }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.mock("@/actions/egreso.actions", () => ({
  registrarEgresoAction: vi.fn(),
  eliminarEgresoAction: vi.fn(),
}));

const zonaOriginal = process.env.TZ;
afterAll(() => {
  if (zonaOriginal === undefined) delete process.env.TZ;
  else process.env.TZ = zonaOriginal;
});

/** Fija la zona del proceso para un grupo de pruebas. */
function enZona(zona: string) {
  beforeAll(() => {
    process.env.TZ = zona;
  });
}

// Pantallas e importación: el error de día aparece al oeste de UTC.
describe("días de almanaque en Colombia", () => {
  enZona("America/Bogota");

  it("la zona de la prueba está activa", () => {
    expect(new Date("2026-12-06T00:00:00.000Z").getDate()).toBe(5);
  });

  it("la lista de egresos muestra el día que se cargó", () => {
    const html = renderToStaticMarkup(
      createElement(EgresosPanel, {
        egresos: [
          {
            id: "e1",
            concepto: "OTRO",
            monto: 1000,
            fecha: "2026-12-06T00:00:00.000Z",
            descripcion: null,
            medioPago: null,
            referenciaPago: null,
          } as never,
        ],
        resumen: { ingresos: 0, egresos: 1000, neto: -1000 } as never,
      }),
    );
    expect(html).toContain("6 dic 2026");
    expect(html).not.toContain("5 dic 2026");
  });

  it("una celda de fecha de Excel no se corre un día al importar", async () => {
    const wb = new ExcelJS.Workbook();
    wb.addWorksheet("Jugadores").addRow([new Date("2014-03-09T00:00:00.000Z")]);
    const filas = await parseXlsx(Buffer.from(await wb.xlsx.writeBuffer()));
    expect(filas[0][0]).toBe("2014-03-09");
  });

  it("la ventana de un logro incluye su primer y su último día completos", () => {
    const ventana = {
      activo: true,
      desde: new Date("2026-12-01T00:00:00.000Z"),
      hasta: new Date("2026-12-06T00:00:00.000Z"),
    };
    // 23:00 del 30/11 en Bogotá: todavía no empezó.
    expect(ventanaActiva(ventana, new Date("2026-12-01T04:00:00.000Z"))).toBe(false);
    // 23:00 del 6/12 en Bogotá: sigue siendo el último día.
    expect(ventanaActiva(ventana, new Date("2026-12-07T04:00:00.000Z"))).toBe(true);
    expect(ventanaActiva(ventana, new Date("2026-12-07T05:00:00.000Z"))).toBe(false);
  });
});

// Servidor: en producción corre en UTC, y ahí «el día» es el de la escuela.
describe("límites de día con el servidor en UTC", () => {
  enZona("UTC");

  const INICIO = "2026-12-01T05:00:00.000Z"; // 00:00 del 1/12 en Bogotá
  const FIN = "2026-12-07T04:59:59.999Z"; // 23:59:59.999 del 6/12 en Bogotá
  const URL_CON_FECHAS = { desde: "2026-12-01", hasta: "2026-12-06" };

  beforeEach(() => {
    const vacio = { registros: [], pagina: 1, totalPaginas: 1, total: 0 };
    m.listarEventosDt.mockReset().mockResolvedValue(vacio);
    m.listarEventosJugador.mockReset().mockResolvedValue(vacio);
    m.listarAuditGlobal.mockReset().mockResolvedValue({ rows: [], total: 0 });
  });

  it("la zona de la prueba está activa", () => {
    expect(new Date("2026-12-06T23:00:00").toISOString()).toBe("2026-12-06T23:00:00.000Z");
  });

  it("un anuncio vence al terminar el día en la escuela, no según el servidor", () => {
    const datos = anuncioSchema.parse({ titulo: "Aviso", cuerpo: "Texto", caducaEn: "2026-12-06" });
    expect(datos.caducaEn?.toISOString()).toBe("2026-12-07T04:59:59.999Z");
  });

  it("una fecha que no existe se rechaza sin lanzar", () => {
    expect(Number.isNaN(finDeDiaEscuela("ayer").getTime())).toBe(true);
    expect(
      anuncioSchema.safeParse({ titulo: "Aviso", cuerpo: "Texto", caducaEn: "ayer" }).success,
    ).toBe(false);
  });

  const paginas = [
    ["entrenador", EventosDtPage, m.listarEventosDt],
    ["familia", EventosJugadorPage, m.listarEventosJugador],
  ] as const;

  describe.each(paginas)("filtros de eventos (%s)", (_quien, Pagina, listar) => {
    it("abarcan los días completos de la escuela", async () => {
      await Pagina({ searchParams: Promise.resolve(URL_CON_FECHAS) });
      const filtros = listar.mock.calls[0][1];
      expect(filtros.desde?.toISOString()).toBe(INICIO);
      expect(filtros.hasta?.toISOString()).toBe(FIN);
    });

    it("una fecha inválida en la URL no filtra ni llega a la base", async () => {
      await Pagina({ searchParams: Promise.resolve({ desde: "ayer", hasta: "2026-13-45" }) });
      const filtros = listar.mock.calls[0][1];
      expect(filtros.desde).toBeUndefined();
      expect(filtros.hasta).toBeUndefined();
    });
  });

  it("la auditoría filtra por días de la escuela e ignora fechas inválidas", async () => {
    const admin = { userId: "sa", rol: "SUPER_ADMIN", escuelaId: null } as const;
    await listarAuditoria(admin, URL_CON_FECHAS);
    const filtros = m.listarAuditGlobal.mock.calls[0][0];
    expect(filtros.desde?.toISOString()).toBe(INICIO);
    expect(filtros.hasta?.toISOString()).toBe(FIN);

    await listarAuditoria(admin, { desde: "ayer", hasta: "" });
    expect(m.listarAuditGlobal.mock.calls[1][0].desde).toBeUndefined();
    expect(m.listarAuditGlobal.mock.calls[1][0].hasta).toBeUndefined();
  });

  it("el último día representable no rompe el filtro", () => {
    expect(rangoDeFiltro(undefined, "9999-12-31").hasta).toBeUndefined();
  });
});
