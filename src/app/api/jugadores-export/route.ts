import { rutaDeExportacion } from "@/lib/export-http";
import { exportarJugadores } from "@/services/export-jugadores.service";

/**
 * Descarga el total de jugadores en Excel. DT (sus categorías), Escuela (su
 * tenant) o Súper Admin (con `?escuelaId=`). El servicio aplica rol/tenant.
 */
export const GET = rutaDeExportacion((ctx, params) =>
  exportarJugadores(ctx, params.get("escuelaId") ?? undefined),
);
