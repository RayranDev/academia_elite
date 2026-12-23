import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/session";
import { limitarRuta } from "@/lib/rate-limit-http";
import { DomainError } from "@/lib/errors";
import { exportarAuditoria } from "@/services/export-auditoria.service";
import { XLSX_MIME } from "@/lib/xlsx";
import { leerFiltrosAuditoria } from "@/lib/auditoria";
import { primerValor } from "@/lib/parametros-url";

/**
 * Descarga el AuditLog en Excel. Solo SUPER_ADMIN; acepta los mismos
 * filtros que la pantalla y `?escuelaId=` para acotar a una escuela. El servicio aplica el guard de rol.
 */
export async function GET(req: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return new NextResponse(null, { status: 401 });
  const bloqueo = await limitarRuta(`export:${ctx.userId}`, 10, 60_000);
  if (bloqueo) return bloqueo;
  const params = new URL(req.url).searchParams;
  try {
    const { filename, buffer } = await exportarAuditoria(ctx, {
      ...leerFiltrosAuditoria((clave) => params.getAll(clave)),
      escuelaId: primerValor(params.getAll("escuelaId")),
    });
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": XLSX_MIME,
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    if (e instanceof DomainError) return new NextResponse(null, { status: 404 });
    throw e;
  }
}
