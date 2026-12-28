import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/session";
import type { AuthContext } from "@/lib/auth/context";
import { DomainError } from "@/lib/errors";
import { limitarRuta } from "@/lib/rate-limit-http";
import { parametrosExportacionSchema } from "@/lib/validators/exportacion";
import { XLSX_MIME } from "@/lib/xlsx";

/**
 * La capa HTTP de toda descarga en Excel, en un solo lugar: sesión, tope de
 * pedidos, parámetros y cabeceras. El rol, el tenant y la auditoría los aplica el
 * servicio.
 *
 * Todo rechazo del dominio responde 404, también el de rol: es a propósito y
 * anterior a este archivo, para que una descarga nunca confirme qué existe
 * (lo comprueba `tests/e2e/10-reportes.spec.ts`).
 */
export function rutaDeExportacion(
  exportar: (
    ctx: AuthContext,
    params: URLSearchParams,
  ) => Promise<{ filename: string; buffer: ArrayBuffer | Uint8Array }>,
) {
  return async function GET(req: Request) {
    const ctx = await getAuthContext();
    if (!ctx) return new NextResponse(null, { status: 401 });
    const bloqueo = await limitarRuta(`export:${ctx.userId}`, 10, 60_000);
    if (bloqueo) return bloqueo;
    const params = new URL(req.url).searchParams;
    if (!parametrosExportacionSchema.safeParse([...params]).success) {
      return new NextResponse(null, { status: 400 });
    }
    try {
      const { filename, buffer } = await exportar(ctx, params);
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
  };
}
