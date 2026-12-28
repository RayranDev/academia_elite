import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

/**
 * Cobros de la escuela: un solo camino para que entre plata (un `Pago`) y un
 * solo camino para deshacerlo (anular, con motivo). Se mockea SOLO el cliente
 * Prisma: repositorios y servicios corren de verdad.
 */
const { db } = vi.hoisted(() => {
  const db = {
    membresia: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      upsert: vi.fn(async () => ({})),
      updateMany: vi.fn(async () => ({ count: 1 })),
    },
    pago: {
      findFirst: vi.fn(),
      findMany: vi.fn(async () => [] as unknown[]),
      count: vi.fn(async () => 0),
      create: vi.fn(async () => ({ id: "pago1" })),
      updateMany: vi.fn(async () => ({ count: 1 })),
    },
    pagoMedio: { create: vi.fn(async () => ({ id: "medio1" })) },
    pagoAplicacion: {
      createMany: vi.fn(async () => ({ count: 1 })),
      updateMany: vi.fn(async () => ({ count: 1 })),
    },
    escuela: { findUnique: vi.fn(), update: vi.fn(async () => ({ ultimoRecibo: 8 })) },
    jugador: { findMany: vi.fn(async () => [] as unknown[]), findFirst: vi.fn() },
    conceptoCobro: { findFirst: vi.fn() },
    auditLog: { create: vi.fn(async () => ({})) },
    $transaction: vi.fn(async (fn: (tx: unknown) => unknown) => fn(db)),
  };
  return { db };
});

vi.mock("@/lib/db", () => ({ db }));
vi.mock("server-only", () => ({}));

import type { AuthContext } from "@/lib/auth/context";
import { ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import {
  anularCobroEscuela,
  cobrarCuotaEscuela,
  resolverDatosDelCobro,
  registrarMembresiaEscuela,
} from "@/services/membresia.service";
import { exportarMembresias } from "@/services/export-membresias.service";
import type { CobrarCuotaInput } from "@/lib/validators/membresia";
import ExcelJS from "exceljs";
import {
  leerDatosPagoEscuela,
  guardarDatosPagoEscuela,
  listarPagosEscuela,
} from "@/services/pago.service";
import { guardarCuota } from "@/repositories/membresia.repository";
import { aprobarPago, crearPago } from "@/repositories/pago.repository";
import { datosPagoSchema } from "@/lib/validators/pago";

const escuela: AuthContext = { userId: "u-esc", rol: "ESCUELA_ADMIN", escuelaId: "esc1" };
const dt: AuthContext = { userId: "u-dt", rol: "DT", escuelaId: "esc1", entrenadorId: "dt1" };

/** `Decimal` de Prisma, lo justo que usa el código. */
const plata = (n: number) => ({ toString: () => String(n) });

function cuota(extra: Record<string, unknown> = {}) {
  return {
    id: "mem1",
    jugadorId: "jug1",
    periodo: "2026-12",
    conceptoId: "cpt1",
    estado: "PENDIENTE",
    monto: plata(80000),
    descuento: plata(10000),
    aplicaciones: [] as unknown[],
    ...extra,
  };
}

/** La cuota que leen la acción de la tabla y la validación del pago. */
function hayCuota(extra: Record<string, unknown> = {}) {
  db.membresia.findFirst.mockResolvedValue(cuota(extra));
  db.membresia.findMany.mockResolvedValue([cuota(extra)]);
}

const acciones = () =>
  (db.auditLog.create.mock.calls as unknown as [{ data: { accion: string } }][]).map(
    (c) => c[0].data.accion,
  );

beforeEach(() => vi.clearAllMocks());

/** Lo que manda la tabla al confirmar un cobro. */
const cobro = (extra: Partial<CobrarCuotaInput> = {}): CobrarCuotaInput => ({
  membresiaId: "mem1",
  medioPago: "NEQUI",
  referenciaPago: null,
  netoEsperado: 70000,
  ...extra,
});

describe("cobrar una cuota desde la tabla", () => {
  afterEach(() => vi.useRealTimers());

  it("no cobra un monto distinto del que se confirmó en pantalla", async () => {
    hayCuota();
    await expect(cobrarCuotaEscuela(escuela, cobro({ netoEsperado: 80000 }))).rejects.toThrow(
      "cambió",
    );
    expect(db.pago.create).not.toHaveBeenCalled();
  });

  // A las 19:00 de Colombia el UTC ya es mañana: cobrar el 31 de noche no puede
  // contar como ingreso del mes siguiente.
  it("fecha el pago en el día de la escuela, no en el UTC", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2027-01-01T01:30:00.000Z"));
    hayCuota();
    await cobrarCuotaEscuela(escuela, cobro());
    expect(db.pago.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ fechaPago: new Date("2026-12-31T00:00:00.000Z") }),
    });
  });

  it("crea un pago aprobado por el neto y recién ahí marca la cuota pagada", async () => {
    hayCuota();
    await cobrarCuotaEscuela(escuela, {
      membresiaId: "mem1",
      medioPago: "NEQUI",
      referenciaPago: "A-1",
      netoEsperado: 70000,
    });

    expect(db.pago.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        escuelaId: "esc1",
        origen: "ESCUELA",
        estado: "APROBADO",
        monto: 70000,
        numeroRecibo: 8,
      }),
    });
    expect(db.pagoMedio.create).toHaveBeenCalledWith({
      data: { pagoId: "pago1", medio: "NEQUI", monto: 70000, referencia: "A-1" },
    });
    expect(db.pagoAplicacion.createMany).toHaveBeenCalledWith({
      data: [{ pagoId: "pago1", membresiaId: "mem1", monto: 70000 }],
    });
    expect(db.membresia.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ estado: "PAGADA" }) }),
    );
    expect(acciones()).toEqual(["PAGO_REGISTRAR_ESCUELA"]);
  });

  it("sin medio de pago no cobra", async () => {
    hayCuota();
    await expect(
      cobrarCuotaEscuela(escuela, cobro({ medioPago: null })),
    ).rejects.toThrow("Elige el medio de pago.");
    expect(db.pago.create).not.toHaveBeenCalled();
  });

  it("una cuota sin monto no se puede cobrar", async () => {
    hayCuota({ monto: null, descuento: null });
    await expect(
      cobrarCuotaEscuela(escuela, cobro()),
    ).rejects.toThrow(ValidationError);
    expect(db.pago.create).not.toHaveBeenCalled();
  });

  it("una beca total se da por saldada sin inventar un pago de cero", async () => {
    hayCuota({ descuento: plata(80000) });
    await cobrarCuotaEscuela(escuela, cobro({ medioPago: null, netoEsperado: 0 }));
    expect(db.pago.create).not.toHaveBeenCalled();
    expect(acciones()).toEqual(["MEMBRESIA_SALDAR_SIN_COSTO"]);
  });

  it("con un pago de la familia en revisión no cobra encima", async () => {
    hayCuota({ aplicaciones: [{ pagoId: "p0", pago: { id: "p0", estado: "REPORTADO" } }] });
    await expect(
      cobrarCuotaEscuela(escuela, cobro()),
    ).rejects.toThrow("pago en revisión");
    expect(db.pago.create).not.toHaveBeenCalled();
  });

  it("una cuota de otra escuela no existe", async () => {
    db.membresia.findFirst.mockResolvedValue(null);
    await expect(
      cobrarCuotaEscuela(escuela, cobro({ membresiaId: "x" })),
    ).rejects.toThrow(NotFoundError);
  });

  it("solo la administración de la escuela cobra", async () => {
    await expect(
      cobrarCuotaEscuela(dt, cobro()),
    ).rejects.toThrow(ForbiddenError);
  });
});

describe("anular el cobro de una cuota", () => {
  const anular = (pagoId: string | null = "p0") =>
    anularCobroEscuela(escuela, { membresiaId: "mem1", motivo: "Error", pagoId });

  // El bloqueo que dejaba el desplegable de estados: cuota PENDIENTE con un pago
  // APROBADO activo, que no se podía volver a cobrar.
  it.each(["PAGADA", "PENDIENTE"])(
    "con pago aprobado (cuota %s) anula el pago y libera la cuota",
    async (estado) => {
      hayCuota({ estado, aplicaciones: [{ pago: { id: "p0", estado: "APROBADO" } }] });
      db.pago.findFirst.mockResolvedValue({ id: "p0", aplicaciones: [{ membresiaId: "mem1" }] });

      await anular();

      expect(db.pagoAplicacion.updateMany).toHaveBeenCalledWith({
        where: { pagoId: "p0" },
        data: { activa: false },
      });
      expect(db.membresia.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ estado: "PENDIENTE" }) }),
      );
      expect(acciones()).toEqual(["PAGO_ANULAR"]);
    },
  );

  it("no anula un pago distinto del que se veía en pantalla", async () => {
    hayCuota({ estado: "PAGADA", aplicaciones: [{ pago: { id: "p9", estado: "APROBADO" } }] });
    await expect(anular()).rejects.toThrow("cambió");
    expect(db.pagoAplicacion.updateMany).not.toHaveBeenCalled();
  });

  it("una cuota pagada sin pago detrás se reabre y deja rastro de lo que tenía", async () => {
    hayCuota({
      estado: "PAGADA",
      pagadaEn: new Date("2026-09-03T00:00:00.000Z"),
      medioPago: "NEQUI",
      referenciaPago: "123",
    });
    await anular(null);
    expect(db.membresia.updateMany).toHaveBeenCalledWith({
      where: { id: "mem1", escuelaId: "esc1", estado: "PAGADA", aplicaciones: { none: { activa: true } } },
      data: { estado: "PENDIENTE", pagadaEn: null, medioPago: null, referenciaPago: null },
    });
    expect(db.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        accion: "MEMBRESIA_ANULAR_COBRO",
        motivo: "Error (2026-12; estaba: 2026-09-03, NEQUI, 123)",
      }),
    });
  });

  it("un pago en revisión se resuelve en Pagos, no aquí", async () => {
    hayCuota({ aplicaciones: [{ pago: { id: "p0", estado: "REPORTADO" } }] });
    await expect(anular()).rejects.toThrow("en revisión");
    expect(db.membresia.updateMany).not.toHaveBeenCalled();
  });

  it("si no hay nada cobrado lo dice", async () => {
    hayCuota();
    db.membresia.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(anular(null)).rejects.toThrow("no tiene un cobro");
    expect(acciones()).toEqual([]);
  });
});

describe("corregir el precio de una cuota", () => {
  const guardar = (monto: number) =>
    guardarCuota("esc1", "jug1", "2026-12", "cpt1", { monto, descuento: null });

  it.each([
    ["pagada", { estado: "PAGADA" }],
    ["con un pago encima", { aplicaciones: [{ pagoId: "p0" }] }],
  ])("no cambia el monto de una cuota %s", async (_caso, extra) => {
    db.membresia.findUnique.mockResolvedValue(cuota({ descuento: null, ...extra }));
    await expect(guardar(1000)).resolves.toBe(false);
    expect(db.membresia.upsert).not.toHaveBeenCalled();
  });

  it("guardar el mismo precio sobre una cuota pagada no es un error", async () => {
    db.membresia.findUnique.mockResolvedValue(cuota({ descuento: null, estado: "PAGADA" }));
    await expect(guardar(80000)).resolves.toBe(true);
    expect(db.membresia.upsert).not.toHaveBeenCalled();
  });

  it("una cuota sin cobrar se corrige sin tocar su estado", async () => {
    db.membresia.findUnique.mockResolvedValue(cuota({ id: "mem1" }));
    await expect(guardar(90000)).resolves.toBe(true);
    expect(db.membresia.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { monto: 90000, descuento: null } }),
    );
  });

  it("si la cobran mientras se corrige, no la pisa", async () => {
    db.membresia.findUnique.mockResolvedValue(cuota());
    db.membresia.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(guardar(90000)).resolves.toBe(false);
  });

  it("la escuela recibe el rechazo y no se audita un precio que no se guardó", async () => {
    db.jugador.findFirst.mockResolvedValue({ id: "jug1", escuelaId: "esc1" });
    db.conceptoCobro.findFirst.mockResolvedValue({
      id: "cpt1",
      escuelaId: "esc1",
      nombre: "Mensualidad",
      activo: true,
    });
    db.membresia.findUnique.mockResolvedValue(cuota({ estado: "PAGADA" }));

    await expect(
      registrarMembresiaEscuela(escuela, {
        jugadorId: "jug1",
        periodo: "2026-12",
        conceptoId: "cpt1",
        monto: 1000,
        descuento: null,
      }),
    ).rejects.toThrow("ya tiene un pago");
    expect(acciones()).toEqual([]);
  });
});

describe("lo que muestra la tabla de cuotas", () => {
  const sinColumnas = { pagadaEn: null, medioPago: null, referenciaPago: null };

  it("con un pago aprobado, la fecha y el medio salen del libro de pagos", () => {
    const r = resolverDatosDelCobro({
      ...sinColumnas,
      aplicaciones: [
        {
          pago: {
            id: "p0",
            estado: "APROBADO",
            fechaPago: new Date("2026-12-10T00:00:00.000Z"),
            medios: [
              { medio: "EFECTIVO", referencia: null },
              { medio: "NEQUI", referencia: "A-1" },
            ],
            _count: { aplicaciones: 2 },
          },
        },
      ],
    });
    expect(r).toMatchObject({
      pagadaEn: "2026-12-10T00:00:00.000Z",
      medioPago: "EFECTIVO + NEQUI",
      referenciaPago: "A-1",
      cobro: { estado: "APROBADO", cuotas: 2 },
    });
  });

  it("sin pago detrás usa lo que la cuota ya tenía guardado", () => {
    const r = resolverDatosDelCobro({
      pagadaEn: new Date("2026-05-02T00:00:00.000Z"),
      medioPago: "EFECTIVO",
      referenciaPago: null,
      aplicaciones: [],
    });
    expect(r).toMatchObject({ medioPago: "EFECTIVO", cobro: null });
  });
});

describe("la bandeja de pagos dice de quién es cada uno", () => {
  it("resuelve el nombre del jugador de cada cuota, dentro de la escuela", async () => {
    db.pago.findMany.mockResolvedValue([
      {
        id: "p1",
        origen: "FAMILIA",
        estado: "REPORTADO",
        monto: plata(70000),
        fechaPago: new Date("2026-12-10T00:00:00.000Z"),
        createdAt: new Date("2026-12-10T12:00:00.000Z"),
        nota: null,
        motivoRechazo: null,
        motivoAnulacion: null,
        medios: [],
        aplicaciones: [
          {
            membresiaId: "mem1",
            monto: plata(70000),
            membresia: { id: "mem1", jugadorId: "jug1", periodo: "2026-12", conceptoCobro: { nombre: "Mensualidad" } },
          },
        ],
      },
    ]);
    db.jugador.findMany.mockResolvedValue([{ id: "jug1", nombre: "Thiago", apellido: "Ruiz" }]);

    const r = await listarPagosEscuela(escuela);

    expect(r.registros[0].aplicaciones[0].jugadorNombre).toBe("Thiago Ruiz");
    expect(db.jugador.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ escuelaId: "esc1" }) }),
    );
  });
});

describe("datos de pago de la escuela", () => {
  it("la familia los lee de SU escuela", async () => {
    db.escuela.findUnique.mockResolvedValue({ datosPago: "Nequi 300" });
    const familia: AuthContext = { userId: "u-fam", rol: "JUGADOR", escuelaId: "esc1" };
    await expect(leerDatosPagoEscuela(familia)).resolves.toBe("Nequi 300");
    expect(db.escuela.findUnique).toHaveBeenCalledWith({
      where: { id: "esc1" },
      select: { datosPago: true },
    });
  });

  it("solo la administración los cambia, y queda auditado el texto", async () => {
    await expect(guardarDatosPagoEscuela(dt, "otra cuenta")).rejects.toThrow(ForbiddenError);
    expect(db.escuela.update).not.toHaveBeenCalled();

    await guardarDatosPagoEscuela(escuela, "Nequi 300");
    expect(db.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ accion: "ESCUELA_DATOS_PAGO", motivo: "Nequi 300" }),
    });
  });

  it("el texto se sanea y vacío significa quitarlos", () => {
    expect(datosPagoSchema.safeParse({ datosPago: "<img src=x>" }).success).toBe(false);
    expect(datosPagoSchema.safeParse({ datosPago: "x".repeat(501) }).success).toBe(false);
    expect(datosPagoSchema.parse({ datosPago: "  " }).datosPago).toBeNull();
    expect(datosPagoSchema.parse({ datosPago: "Nequi 300\r\nAhorros 1" }).datosPago).toBe(
      "Nequi 300\nAhorros 1",
    );
    // 500 caracteres en pantalla llegan como más de 500 por los CRLF.
    expect(datosPagoSchema.safeParse({ datosPago: "123456789\r\n".repeat(50) }).success).toBe(true);
  });
});

describe("la planilla de cobranza", () => {
  it("trae fecha, medio y referencia de lo cobrado por el libro de pagos", async () => {
    db.escuela.findUnique.mockResolvedValue({ nombre: "Demo", slug: "demo" });
    db.jugador.findMany.mockResolvedValue([]);
    db.membresia.findMany.mockResolvedValue([
      cuota({
        estado: "PAGADA",
        pagadaEn: new Date("2026-12-10T00:00:00.000Z"),
        medioPago: null,
        referenciaPago: null,
        conceptoCobro: { nombre: "Mensualidad" },
        aplicaciones: [
          {
            pago: {
              id: "p0",
              estado: "APROBADO",
              fechaPago: new Date("2026-12-10T00:00:00.000Z"),
              medios: [{ medio: "NEQUI", referencia: "A-1" }],
              _count: { aplicaciones: 1 },
            },
          },
        ],
      }),
    ]);

    const { buffer } = await exportarMembresias(escuela);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as unknown as ArrayBuffer);
    const fila = wb.getWorksheet("Cobranza")!.getRow(2).values as unknown[];

    expect(fila).toEqual(expect.arrayContaining(["2026-12-10", "NEQUI", "A-1"]));
  });
});

describe("numeración de recibos", () => {
  const reportado = { id: "p0", fechaPago: new Date("2026-12-10T00:00:00.000Z"), aplicaciones: [] };

  it("al aprobar toma el siguiente número de la escuela", async () => {
    db.pago.findFirst.mockResolvedValue(reportado);

    await aprobarPago("esc1", "p0", "u-esc");

    expect(db.escuela.update).toHaveBeenCalledWith({
      where: { id: "esc1" },
      data: { ultimoRecibo: { increment: 1 } },
      select: { ultimoRecibo: true },
    });
    expect(db.pago.updateMany).toHaveBeenLastCalledWith({
      where: { id: "p0", escuelaId: "esc1" },
      data: { numeroRecibo: 8 },
    });
  });

  it("si otra pestaña ya lo resolvió, no gasta un número", async () => {
    db.pago.findFirst.mockResolvedValue(reportado);
    db.pago.updateMany.mockResolvedValueOnce({ count: 0 });

    await expect(aprobarPago("esc1", "p0", "u-esc")).resolves.toBeNull();

    expect(db.escuela.update).not.toHaveBeenCalled();
    expect(db.membresia.updateMany).not.toHaveBeenCalled();
  });

  it("lo que reporta la familia no tiene recibo hasta que se aprueba", async () => {
    await crearPago({
      escuelaId: "esc1",
      reportadoPor: "u-fam",
      origen: "FAMILIA",
      estado: "REPORTADO",
      monto: 70000,
      fechaPago: new Date("2026-12-10T00:00:00.000Z"),
      nota: null,
      revisadoPor: null,
      revisadoEn: null,
      medios: [],
      aplicaciones: [],
    });

    expect(db.escuela.update).not.toHaveBeenCalled();
    expect(db.pago.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ numeroRecibo: null }),
    });
  });
});
