import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import ExcelJS from "exceljs";

/**
 * Reportes contables. Se mockea SOLO el cliente Prisma: repositorios y
 * servicios corren de verdad.
 */
const { db } = vi.hoisted(() => {
  const vacio = () => vi.fn(async () => [] as unknown[]);
  return {
    db: {
      pago: { findMany: vacio(), findFirst: vi.fn() },
      membresia: { findMany: vacio() },
      egreso: { findMany: vacio() },
      jugador: { findMany: vacio() },
      auditLog: { create: vi.fn(async () => ({})) },
    },
  };
});

vi.mock("@/lib/db", () => ({ db }));
vi.mock("server-only", () => ({}));

import type { AuthContext } from "@/lib/auth/context";
import { ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import { armarLibroCaja, diasVencida, tramoDe, formatearRecibo } from "@/lib/reportes";
import {
  carteraPorEdades,
  estadoDeCuenta,
  estadosDeCuentaFamilia,
  libroDeCaja,
  mesPedido,
  obtenerRecibo,
} from "@/services/reportes.service";
import { exportarReporte } from "@/services/export-reportes.service";

const escuela: AuthContext = { userId: "u-esc", rol: "ESCUELA_ADMIN", escuelaId: "esc1" };
const familia: AuthContext = { userId: "u-fam", rol: "JUGADOR", escuelaId: "esc1" };
const dt: AuthContext = { userId: "u-dt", rol: "DT", escuelaId: "esc1", entrenadorId: "dt1" };

/** `Decimal` de Prisma, lo justo que usa el código. */
const plata = (n: number) => ({ toString: () => String(n) });
const fecha = (dia: string) => new Date(`${dia}T00:00:00.000Z`);

const lucas = { id: "jug1", escuelaId: "esc1", nombre: "Lucas", apellido: "García" };

function cuota(extra: Record<string, unknown> = {}) {
  return {
    id: "mem1",
    jugadorId: "jug1",
    periodo: "2026-12",
    conceptoId: "cpt1",
    estado: "PENDIENTE",
    monto: plata(80000),
    descuento: null,
    pagadaEn: null,
    medioPago: null,
    referenciaPago: null,
    conceptoCobro: { nombre: "Mensualidad" },
    aplicaciones: [] as unknown[],
    ...extra,
  };
}

function pagoAplicado(estado: string, extra: Record<string, unknown> = {}) {
  return {
    pago: {
      id: "p1",
      estado,
      reportadoPor: "u-esc",
      aplicaciones: [{ membresia: { jugadorId: "jug1" } }],
      numeroRecibo: estado === "APROBADO" ? 7 : null,
      fechaPago: fecha("2026-12-05"),
      medios: [{ medio: "NEQUI", referencia: "A-1" }],
      ...extra,
    },
  };
}

function reciboDe(jugadorIds: string[]) {
  return {
    id: "p1",
    numeroRecibo: 7,
    reportadoPor: "u-esc",
    estado: "APROBADO",
    motivoAnulacion: null,
    fechaPago: fecha("2026-12-05"),
    monto: plata(80000),
    escuela: { nombre: "Academia" },
    medios: [{ medio: "NEQUI", referencia: null, monto: plata(80000) }],
    aplicaciones: jugadorIds.map((jugadorId) => ({
      monto: plata(80000),
      membresia: { jugadorId, periodo: "2026-12", conceptoCobro: { nombre: "Mensualidad" } },
    })),
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  for (const modelo of [db.pago, db.membresia, db.egreso, db.jugador]) {
    modelo.findMany.mockResolvedValue([]);
  }
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-17T15:00:00.000Z"));
});
afterEach(() => vi.useRealTimers());

describe("cálculos", () => {
  it("ordena por fecha, acumula el saldo y no arrastra decimales", () => {
    const m = (id: string, dia: string, tipo: "INGRESO" | "EGRESO", monto: number) => ({
      id,
      fecha: dia,
      tipo,
      detalle: id,
      medio: "EFECTIVO",
      referencia: null,
      monto,
    });
    const libro = armarLibroCaja([
      m("gasto", "2026-12-02", "EGRESO", 0.3),
      m("b", "2026-12-02", "INGRESO", 0.2),
      m("a", "2026-12-01", "INGRESO", 0.1),
    ]);
    expect(libro.movimientos.map((x) => [x.id, x.saldo])).toEqual([
      ["a", 0.1],
      ["b", 0.3],
      ["gasto", 0],
    ]);
    expect(libro).toMatchObject({ entradas: 0.3, salidas: 0.3, saldo: 0 });
  });

  it("la deuda empieza a contar el día siguiente al cierre del mes", () => {
    expect(diasVencida("2026-11", "2026-11-30")).toBe(0);
    expect(diasVencida("2026-11", "2026-12-01")).toBe(1);
    expect(diasVencida("2026-12", "2027-01-01")).toBe(1);
    expect([1, 30, 31, 60, 61, 90, 91].map(tramoDe)).toEqual([0, 0, 1, 1, 2, 2, 3]);
  });

  it("el número de recibo se lee con ceros a la izquierda", () => {
    expect(formatearRecibo(7)).toBe("000007");
    expect(formatearRecibo(null)).toBe("sin número");
  });

  it("un mes mal escrito cae en el mes en curso", () => {
    expect(mesPedido("2026-03")).toBe("2026-03");
    expect(mesPedido("2026-13")).toBe("2026-12");
    expect(mesPedido(undefined)).toBe("2026-12");
  });
});

describe("libro de caja", () => {
  it("junta lo cobrado por cada medio, lo cobrado sin pago y los egresos del mes", async () => {
    db.pago.findMany.mockResolvedValue([
      {
        fechaPago: fecha("2026-12-05"),
        medios: [
          { id: "m1", medio: "NEQUI", referencia: "A-1", monto: plata(50000) },
          { id: "m2", medio: "EFECTIVO", referencia: null, monto: plata(30000) },
        ],
        aplicaciones: [
          {
            membresia: {
              jugadorId: "jug1",
              periodo: "2026-12",
              conceptoCobro: { nombre: "Mensualidad" },
            },
          },
        ],
      },
    ]);
    db.membresia.findMany.mockResolvedValue([
      cuota({ id: "vieja", estado: "PAGADA", pagadaEn: fecha("2026-12-02"), medioPago: "EFECTIVO" }),
      cuota({ id: "beca", estado: "PAGADA", pagadaEn: fecha("2026-12-03"), descuento: plata(80000) }),
    ]);
    db.egreso.findMany.mockResolvedValue([
      {
        id: "e1",
        fecha: fecha("2026-12-10"),
        concepto: "CANCHA",
        descripcion: null,
        monto: plata(40000),
        medioPago: "EFECTIVO",
        referenciaPago: null,
      },
    ]);
    db.jugador.findMany.mockResolvedValue([lucas]);

    const libro = await libroDeCaja(escuela, "2026-12");

    expect(libro.movimientos.map((m) => m.id)).toEqual(["vieja", "m1", "m2", "e1"]);
    expect(libro).toMatchObject({ entradas: 160000, salidas: 40000, saldo: 120000 });
    expect(libro.porMedio).toContainEqual({
      medio: "EFECTIVO",
      entradas: 110000,
      salidas: 40000,
      saldo: 70000,
    });
    expect(libro.movimientos[1].detalle).toBe("Lucas García: Mensualidad 2026-12");
    // Sin el `none`, cada cobro con pago se contaría dos veces.
    expect(db.membresia.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          escuelaId: "esc1",
          estado: "PAGADA",
          pagadaEn: { gte: fecha("2026-12-01"), lt: fecha("2027-01-01") },
          aplicaciones: { none: { activa: true, pago: { estado: "APROBADO" } } },
        },
      }),
    );
    expect(db.pago.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          escuelaId: "esc1",
          estado: "APROBADO",
          fechaPago: { gte: fecha("2026-12-01"), lt: fecha("2027-01-01") },
        },
      }),
    );
  });

  it("solo la administración de la escuela ve la plata", async () => {
    await expect(libroDeCaja(dt, "2026-12")).rejects.toThrow(ForbiddenError);
    await expect(libroDeCaja(familia, "2026-12")).rejects.toThrow(ForbiddenError);
    await expect(carteraPorEdades(dt)).rejects.toThrow(ForbiddenError);
    await expect(estadoDeCuenta(familia, "jug1")).rejects.toThrow(ForbiddenError);
  });
});

describe("cartera por edades", () => {
  const conFamilia = (id: string, apellido: string) => ({
    id,
    nombre: "Nene",
    apellido,
    categoria: { nombre: "Sub 10" },
    padre: { nombre: "Marta", telefono: "300 123", email: "m@x.co", bloqueado: false },
    cuentaUser: null,
  });

  it("reparte la deuda por antigüedad y pone arriba la más vieja", async () => {
    db.membresia.findMany.mockResolvedValue([
      cuota({ id: "a", periodo: "2026-11" }),
      cuota({ id: "b", periodo: "2026-12" }),
      cuota({ id: "c", jugadorId: "jug2", periodo: "2026-08" }),
      cuota({ id: "d", jugadorId: "jug2", periodo: "2026-12", monto: null }),
      cuota({
        id: "e",
        jugadorId: "jug2",
        periodo: "2026-10",
        aplicaciones: [pagoAplicado("REPORTADO")],
      }),
      cuota({
        id: "f",
        jugadorId: "jug2",
        periodo: "2026-09",
        aplicaciones: [pagoAplicado("APROBADO")],
      }),
    ]);
    db.jugador.findMany.mockResolvedValue([
      conFamilia("jug1", "García"),
      conFamilia("jug2", "Ruiz"),
    ]);

    const cartera = await carteraPorEdades(escuela);

    expect(cartera.filas.map((f) => f.jugadorId)).toEqual(["jug2", "jug1"]);
    expect(cartera.filas[0]).toMatchObject({
      tramos: [0, 80000, 0, 80000],
      vencido: 160000,
      porVencer: 0,
      enRevision: 80000,
      cuotasSinMonto: 1,
      telefono: "300 123",
    });
    expect(cartera).toMatchObject({
      tramos: [80000, 80000, 0, 80000],
      vencido: 240000,
      porVencer: 80000,
    });
  });
});

describe("estado de cuenta", () => {
  it("suma lo facturado, lo pagado y lo que falta, con el recibo de cada pago", async () => {
    db.jugador.findMany.mockResolvedValue([lucas]);
    db.membresia.findMany.mockResolvedValue([
      cuota({ id: "a", estado: "PAGADA", aplicaciones: [pagoAplicado("APROBADO")] }),
      cuota({ id: "b", periodo: "2026-11" }),
    ]);

    const cuenta = await estadoDeCuenta(escuela, "jug1");

    expect(cuenta).toMatchObject({
      facturado: 160000,
      pagado: 80000,
      saldo: 80000,
      vencido: 80000,
    });
    expect(cuenta.filas[0]).toMatchObject({
      pagadaEl: "2026-12-05",
      medio: "NEQUI",
      recibo: { pagoId: "p1", numero: 7 },
    });
    expect(cuenta.filas[1]).toMatchObject({ estado: "VENCIDA", recibo: null });
  });

  it("un jugador de otra escuela no existe", async () => {
    await expect(estadoDeCuenta(escuela, "ajeno")).rejects.toThrow(NotFoundError);
    expect(db.membresia.findMany).not.toHaveBeenCalled();
  });

  it("la familia ve el de cada hijo suyo", async () => {
    db.jugador.findMany.mockResolvedValue([lucas, { ...lucas, id: "jug3", nombre: "Ana" }]);
    db.membresia.findMany.mockResolvedValue([cuota()]);

    const cuentas = await estadosDeCuentaFamilia(familia);

    expect(cuentas.map((c) => [c.jugadorNombre, c.filas.length])).toEqual([
      ["Lucas García", 1],
      ["Ana García", 0],
    ]);
  });
});

describe("recibo", () => {
  it("la familia abre el de su hijo, buscando solo en su escuela", async () => {
    db.pago.findFirst.mockResolvedValue(reciboDe(["jug1"]));
    db.jugador.findMany.mockResolvedValue([lucas]);

    await expect(obtenerRecibo(familia, "p1")).resolves.toMatchObject({
      numero: 7,
      total: 80000,
      anulado: false,
      lineas: [{ jugadorNombre: "Lucas García" }],
    });
    expect(db.pago.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "p1", escuelaId: "esc1", estado: { in: ["APROBADO", "ANULADO"] } },
      }),
    );
  });

  it.each([
    ["de otra familia", ["jug9"]],
    ["que incluye a un jugador ajeno", ["jug1", "jug9"]],
  ])("la familia no ve un recibo %s", async (_caso, ids) => {
    db.pago.findFirst.mockResolvedValue(reciboDe(ids));
    db.jugador.findMany.mockResolvedValue([lucas]);
    await expect(obtenerRecibo(familia, "p1")).rejects.toThrow(NotFoundError);
  });

  it("abre el que reportó ella aunque un hermano ya no esté", async () => {
    db.pago.findFirst.mockResolvedValue({ ...reciboDe(["jug1", "jug9"]), reportadoPor: "u-fam" });
    db.jugador.findMany.mockResolvedValue([lucas]);
    await expect(obtenerRecibo(familia, "p1")).resolves.toMatchObject({ numero: 7 });
  });

  it("el estado de cuenta no enlaza un recibo que la familia no puede abrir", async () => {
    db.jugador.findMany.mockResolvedValue([lucas]);
    db.membresia.findMany.mockResolvedValue([
      cuota({
        estado: "PAGADA",
        aplicaciones: [
          pagoAplicado("APROBADO", {
            aplicaciones: [
              { membresia: { jugadorId: "jug1" } },
              { membresia: { jugadorId: "jug9" } },
            ],
          }),
        ],
      }),
    ]);

    const [cuenta] = await estadosDeCuentaFamilia(familia);

    expect(cuenta.filas[0]).toMatchObject({ estado: "PAGADA", recibo: null });
  });

  it("un cobro anulado conserva su número y lo dice", async () => {
    db.pago.findFirst.mockResolvedValue({
      ...reciboDe(["jug1"]),
      estado: "ANULADO",
      motivoAnulacion: "Error",
    });
    db.jugador.findMany.mockResolvedValue([lucas]);
    await expect(obtenerRecibo(escuela, "p1")).resolves.toMatchObject({
      numero: 7,
      anulado: true,
      motivoAnulacion: "Error",
    });
  });

  it("un DT no ve recibos", async () => {
    await expect(obtenerRecibo(dt, "p1")).rejects.toThrow(ForbiddenError);
  });
});

describe("descargar un reporte", () => {
  it("la cartera sale sin fórmulas inyectadas y queda auditada", async () => {
    db.membresia.findMany.mockResolvedValue([cuota({ periodo: "2026-11" })]);
    db.jugador.findMany.mockResolvedValue([
      {
        ...lucas,
        categoria: { nombre: "Sub 10" },
        padre: { nombre: "=1+1", telefono: null, email: "m@x.co", bloqueado: false },
        cuentaUser: null,
      },
    ]);

    const { filename, buffer } = await exportarReporte(escuela, { tipo: "cartera" });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as unknown as ArrayBuffer);
    const fila = wb.getWorksheet("Cartera")!.getRow(2).values as unknown[];

    expect(filename).toBe("cartera-2026-12-17.xlsx");
    expect(fila).toContain("'=1+1");
    expect(fila).not.toContain("=1+1");
    expect(db.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ accion: "EXPORT_REPORTE", motivo: "cartera-2026-12-17" }),
    });
  });

  it("las planillas de caja y de cuenta llevan los montos y los totales", async () => {
    db.jugador.findMany.mockResolvedValue([lucas]);
    db.egreso.findMany.mockResolvedValue([
      {
        id: "e1",
        fecha: fecha("2026-12-10"),
        concepto: "CANCHA",
        descripcion: null,
        monto: plata(40000),
        medioPago: "EFECTIVO",
        referenciaPago: null,
      },
    ]);
    db.membresia.findMany.mockResolvedValue([
      cuota({ estado: "PAGADA", aplicaciones: [pagoAplicado("APROBADO")] }),
    ]);
    const filas = async (opciones: Parameters<typeof exportarReporte>[1], hoja: string) => {
      const { buffer } = await exportarReporte(escuela, opciones);
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(buffer as unknown as ArrayBuffer);
      return wb.getWorksheet(hoja)!.getSheetValues() as unknown[][];
    };

    const caja = await filas({ tipo: "caja", mes: "2026-12" }, "Movimientos");
    expect(caja.at(-1)).toEqual(expect.arrayContaining(["TOTAL", 0, 40000, -40000]));

    const cuenta = await filas({ tipo: "cuenta", jugadorId: "jug1" }, "Estado de cuenta");
    expect(cuenta[2]).toEqual(expect.arrayContaining(["2026-12", 80000, "Pagada", "000007"]));
    expect(cuenta.at(-1)).toEqual(expect.arrayContaining(["SALDO", 0]));
  });

  it("un pedido rechazado no se audita", async () => {
    await expect(exportarReporte(dt, { tipo: "caja" })).rejects.toThrow(ForbiddenError);
    await expect(exportarReporte(escuela, { tipo: "otro" })).rejects.toThrow(ValidationError);
    await expect(exportarReporte(escuela, { tipo: "cuenta", jugadorId: "x" })).rejects.toThrow(
      NotFoundError,
    );
    expect(db.auditLog.create).not.toHaveBeenCalled();
  });
});
