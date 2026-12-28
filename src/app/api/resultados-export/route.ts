import { rutaDeExportacion } from "@/lib/export-http";
import { exportarResultados } from "@/services/export-resultados.service";

/**
 * Descarga los resultados de partidos en Excel (partidos + stats individuales).
 * Escuela (su tenant) o Súper Admin (con `?escuelaId=` y sesión de soporte). El
 * servicio aplica rol/tenant y audita la descarga.
 */
export const GET = rutaDeExportacion((ctx, params) =>
  exportarResultados(ctx, {
    escuelaId: params.get("escuelaId") ?? undefined,
  }),
);
