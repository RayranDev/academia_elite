import type { AuthContext } from "@/lib/auth/context";
import { requirePermiso } from "@/lib/auth/guards";
import ExcelJS from "exceljs";
import { hoyISO, instanteEscuelaTexto, rangoDeFiltro } from "@/lib/fecha-calendario";
import { protegerCelda } from "@/lib/xlsx";
import { listarAuditGlobal } from "@/repositories/audit.repository";
import { registrarAuditoria, type FiltrosAuditoria } from "@/services/audit.service";

/**
 * Exporta el AuditLog a Excel (solo SUPER_ADMIN), con los filtros de la pantalla.
 * Lee del repositorio directo para incluir `actorId` (trazabilidad real), que el
 * DTO de la UI omite. Las celdas con texto libre (`motivo`) se protegen contra
 * inyección de fórmulas (CSV/Excel injection).
 */

const CABECERAS = [
  "Fecha",
  "Acción",
  "Entidad",
  "Entidad ID",
  "Actor (rol)",
  "Actor ID",
  "Escuela ID",
  "Motivo",
] as const;

// Límite alto para que el export sea útil como histórico (la UI muestra 200).
const TOPE_EXPORT = 5000;

export async function exportarAuditoria(
  ctx: AuthContext,
  { escuelaId, accion, entidad, actorRol, desde, hasta }: FiltrosAuditoria = {},
): Promise<{ filename: string; buffer: Buffer }> {
  requirePermiso(ctx, "VER_AUDITORIA");

  // Registrar quién descargó el log (§5.1). El propio export queda trazado.
  // Con qué filtros, sin sus valores: alcanza para saber si fue parcial.
  const usados = Object.entries({ accion, entidad, rol: actorRol, desde, hasta })
    .filter(([, valor]) => valor)
    .map(([nombre]) => nombre);
  await registrarAuditoria(ctx, {
    accion: "EXPORT_AUDITORIA",
    entidad: "AuditLog",
    entidadId: escuelaId ?? "*",
    escuelaId: escuelaId ?? null,
    motivo: usados.length > 0 ? `Con filtros: ${usados.join(", ")}` : null,
  });

  const { rows } = await listarAuditGlobal({
    escuelaId,
    accion,
    entidad,
    actorRol,
    ...rangoDeFiltro(desde, hasta),
    take: TOPE_EXPORT,
  });

  const wb = new ExcelJS.Workbook();
  wb.creator = "Academia Élite";
  wb.created = new Date();
  const ws = wb.addWorksheet("Auditoría");
  ws.addRow([...CABECERAS]);
  ws.getRow(1).font = { bold: true };
  for (const r of rows) {
    ws.addRow([
      instanteEscuelaTexto(r.createdAt),
      r.accion,
      r.entidad,
      r.entidadId,
      r.actorRol,
      r.actorId,
      r.escuelaId ?? "",
      protegerCelda(r.motivo ?? ""),
    ]);
  }
  ws.columns.forEach((c) => {
    c.width = 20;
  });

  const buf = await wb.xlsx.writeBuffer();
  const fecha = hoyISO().replace(/-/g, "");
  return {
    filename: `auditoria-${fecha}.xlsx`,
    buffer: Buffer.from(buf),
  };
}
