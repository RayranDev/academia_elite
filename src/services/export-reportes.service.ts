import ExcelJS from "exceljs";
import type { AuthContext } from "@/lib/auth/context";
import { requireRole, requireEscuela } from "@/lib/auth/guards";
import { ValidationError } from "@/lib/errors";
import { protegerCelda } from "@/lib/xlsx";
import { hoyISO, diaAFormatoLatino } from "@/lib/fecha-calendario";
import { formatearRecibo, TRAMOS_ANTIGUEDAD } from "@/lib/reportes";
import { etiquetaEstado, etiquetaMedioPago } from "@/lib/validators/membresia";
import { registrarAuditoria } from "@/services/audit.service";
import {
  carteraPorEdades,
  estadoDeCuenta,
  libroDeCaja,
  mesPedido,
} from "@/services/reportes.service";

/** Los tres reportes contables en Excel, para entregar al contador. */

type Celda = string | number;

/** Todo texto pasa por `protegerCelda`: son datos escritos por usuarios. */
function hoja(wb: ExcelJS.Workbook, nombre: string, cabeceras: string[], filas: Celda[][]) {
  const ws = wb.addWorksheet(nombre);
  ws.addRow(cabeceras);
  ws.getRow(1).font = { bold: true };
  for (const fila of filas) {
    ws.addRow(fila.map((c) => (typeof c === "string" ? protegerCelda(c) : c)));
  }
  ws.columns.forEach((c) => {
    c.width = 18;
  });
}

const medioDe = (medio: string | null) =>
  medio ? medio.split(" + ").map(etiquetaMedioPago).join(" + ") : "";

export async function exportarReporte(
  ctx: AuthContext,
  opciones: { tipo?: string; mes?: string; jugadorId?: string },
): Promise<{ filename: string; buffer: Buffer }> {
  requireRole(ctx, ["ESCUELA_ADMIN"]);
  const escuelaId = requireEscuela(ctx);
  const wb = new ExcelJS.Workbook();
  let nombre: string;

  if (opciones.tipo === "caja") {
    const mes = mesPedido(opciones.mes);
    const libro = await libroDeCaja(ctx, mes);
    hoja(
      wb,
      "Movimientos",
      ["Fecha", "Detalle", "Medio de pago", "Referencia", "Entrada", "Salida", "Saldo"],
      [
        ...libro.movimientos.map((m) => [
          diaAFormatoLatino(m.fecha),
          m.detalle,
          medioDe(m.medio),
          m.referencia ?? "",
          m.tipo === "INGRESO" ? m.monto : "",
          m.tipo === "EGRESO" ? m.monto : "",
          m.saldo,
        ]),
        ["", "TOTAL", "", "", libro.entradas, libro.salidas, libro.saldo],
      ],
    );
    hoja(
      wb,
      "Por medio de pago",
      ["Medio de pago", "Entrada", "Salida", "Saldo"],
      libro.porMedio.map((t) => [medioDe(t.medio) || "Sin medio", t.entradas, t.salidas, t.saldo]),
    );
    nombre = `libro-de-caja-${mes}`;
  } else if (opciones.tipo === "cartera") {
    const cartera = await carteraPorEdades(ctx);
    hoja(
      wb,
      "Cartera",
      [
        "Jugador",
        "Categoría",
        "Acudiente",
        "Teléfono",
        "Email",
        "Por vencer",
        ...TRAMOS_ANTIGUEDAD,
        "Total vencido",
        "En revisión",
        "Cuotas sin monto",
      ],
      [
        ...cartera.filas.map((f) => [
          f.jugadorNombre,
          f.categoriaNombre,
          f.acudiente ?? "",
          f.telefono ?? "",
          f.email ?? "",
          f.porVencer,
          ...f.tramos,
          f.vencido,
          f.enRevision,
          f.cuotasSinMonto,
        ]),
        ["TOTAL", "", "", "", "", cartera.porVencer, ...cartera.tramos, cartera.vencido, "", ""],
      ],
    );
    nombre = `cartera-${hoyISO()}`;
  } else if (opciones.tipo === "cuenta" && opciones.jugadorId) {
    const cuenta = await estadoDeCuenta(ctx, opciones.jugadorId);
    hoja(
      wb,
      "Estado de cuenta",
      ["Período", "Concepto", "Valor", "Estado", "Fecha de pago", "Medio de pago", "Recibo"],
      [
        ...cuenta.filas.map((f) => [
          f.periodo,
          f.concepto,
          f.neto ?? "",
          etiquetaEstado(f.estado),
          f.pagadaEl ? diaAFormatoLatino(f.pagadaEl) : "",
          medioDe(f.medio),
          f.recibo ? formatearRecibo(f.recibo.numero) : "",
        ]),
        ["", "TOTAL", cuenta.facturado, "", "", "", ""],
        ["", "PAGADO", cuenta.pagado, "", "", "", ""],
        ["", "SALDO", cuenta.saldo, "", "", "", ""],
      ],
    );
    nombre = `estado-de-cuenta-${hoyISO()}`;
  } else {
    throw new ValidationError("Reporte desconocido.");
  }

  // Sacan datos de menores y de sus familias: queda en el AuditLog. Después de
  // armar el reporte, para no anotar descargas de pedidos rechazados.
  await registrarAuditoria(ctx, {
    accion: "EXPORT_REPORTE",
    entidad: "Escuela",
    entidadId: escuelaId,
    escuelaId,
    motivo: nombre,
  });

  const buf = await wb.xlsx.writeBuffer();
  return { filename: `${nombre}.xlsx`, buffer: Buffer.from(buf) };
}
