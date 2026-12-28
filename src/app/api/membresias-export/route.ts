import { rutaDeExportacion } from "@/lib/export-http";
import { exportarMembresias } from "@/services/export-membresias.service";

/**
 * Descarga la cobranza (cuotas / mora) en Excel. Escuela (su tenant) o Súper
 * Admin (con `?escuelaId=` y sesión de soporte). Filtros opcionales
 * `?estado=` y `?periodo=`. El servicio aplica rol/tenant y audita la descarga.
 */
export const GET = rutaDeExportacion((ctx, params) =>
  exportarMembresias(ctx, {
    escuelaId: params.get("escuelaId") ?? undefined,
    estado: params.get("estado") ?? undefined,
    periodo: params.get("periodo") ?? undefined,
  }),
);
