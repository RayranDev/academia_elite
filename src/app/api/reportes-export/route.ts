import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/session";
import { limitarRuta } from "@/lib/rate-limit-http";
import { DomainError } from "@/lib/errors";
import { exportarReporte } from "@/services/export-reportes.service";
import { XLSX_MIME } from "@/lib/xlsx";

/**
 * Descarga un reporte contable en Excel (`?tipo=caja|cartera|cuenta`). El
 * servicio aplica rol y tenant, y audita la descarga.
 */
export async function GET(req: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return new NextResponse(null, { status: 401 });
  const bloqueo = await limitarRuta(`export:${ctx.userId}`, 10, 60_000);
  if (bloqueo) return bloqueo;
  const sp = new URL(req.url).searchParams;
  try {
    const { filename, buffer } = await exportarReporte(ctx, {
      tipo: sp.get("tipo") ?? undefined,
      mes: sp.get("mes") ?? undefined,
      jugadorId: sp.get("jugadorId") ?? undefined,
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
