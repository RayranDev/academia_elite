import { rutaDeExportacion } from "@/lib/export-http";
import { exportarAuditoria } from "@/services/export-auditoria.service";
import { leerFiltrosAuditoria } from "@/lib/auditoria";
import { primerValor } from "@/lib/parametros-url";

/**
 * Descarga el AuditLog en Excel. Solo SUPER_ADMIN; acepta los mismos
 * filtros que la pantalla y `?escuelaId=` para acotar a una escuela. El servicio aplica el guard de rol.
 */
export const GET = rutaDeExportacion((ctx, params) =>
  exportarAuditoria(ctx, {
    ...leerFiltrosAuditoria((clave) => params.getAll(clave)),
    escuelaId: primerValor(params.getAll("escuelaId")),
  }),
);
