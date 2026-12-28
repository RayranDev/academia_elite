import { rutaDeExportacion } from "@/lib/export-http";
import { exportarReporte } from "@/services/export-reportes.service";

/**
 * Descarga un reporte contable en Excel (`?tipo=caja|cartera|cuenta`). El
 * servicio aplica rol y tenant, y audita la descarga.
 */
export const GET = rutaDeExportacion((ctx, params) =>
  exportarReporte(ctx, {
    tipo: params.get("tipo") ?? undefined,
    mes: params.get("mes") ?? undefined,
    jugadorId: params.get("jugadorId") ?? undefined,
  }),
);
