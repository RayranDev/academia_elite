import { rutaDeExportacion } from "@/lib/export-http";
import { exportarAsistencia } from "@/services/export-asistencia.service";

/**
 * Descarga la asistencia en Excel como matriz (una hoja por categoría). Escuela
 * (su tenant) o Súper Admin (con `?escuelaId=` y sesión de soporte). El servicio
 * aplica rol/tenant y audita la descarga (datos de menores).
 */
export const GET = rutaDeExportacion((ctx, params) =>
  exportarAsistencia(ctx, {
    escuelaId: params.get("escuelaId") ?? undefined,
  }),
);
