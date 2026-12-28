import { rutaDeExportacion } from "@/lib/export-http";
import { exportarContactos } from "@/services/export-contactos.service";

/**
 * Descarga la nómina de contactos en Excel (acudiente, parentesco, teléfono,
 * email). Escuela (su tenant) o Súper Admin (con `?escuelaId=` y sesión de
 * soporte). El servicio aplica rol/tenant y audita la descarga (datos de menores).
 */
export const GET = rutaDeExportacion((ctx, params) =>
  exportarContactos(ctx, {
    escuelaId: params.get("escuelaId") ?? undefined,
  }),
);
