import { rutaDeExportacion } from "@/lib/export-http";
import { exportarEvaluaciones } from "@/services/export-evaluaciones.service";

/**
 * Descarga el reporte de evaluaciones/OVR de todos los jugadores de la escuela
 * en Excel. Solo ESCUELA_ADMIN y SUPER_ADMIN. El servicio aplica rol/tenant.
 *
 * Uso: GET /api/evaluaciones-export
 *      GET /api/evaluaciones-export?escuelaId=<id>   (SUPER_ADMIN)
 */
export const GET = rutaDeExportacion((ctx, params) =>
  exportarEvaluaciones(ctx, params.get("escuelaId") ?? undefined),
);
