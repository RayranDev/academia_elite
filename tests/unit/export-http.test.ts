import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError } from "@/lib/errors";

const getAuthContext = vi.fn();
const limitarRuta = vi.fn(async () => null as Response | null);
vi.mock("@/lib/auth/session", () => ({ getAuthContext }));
vi.mock("@/lib/rate-limit-http", () => ({ limitarRuta }));

const pedido = new Request("http://app.test/api/x-export?escuelaId=e1");

async function ruta(exportar: Parameters<typeof import("@/lib/export-http").rutaDeExportacion>[0]) {
  const { rutaDeExportacion } = await import("@/lib/export-http");
  return rutaDeExportacion(exportar);
}

describe("rutaDeExportacion", () => {
  beforeEach(() => {
    getAuthContext.mockReset().mockResolvedValue({ userId: "u1" });
    limitarRuta.mockReset().mockResolvedValue(null);
  });

  it("answers 401 without a session and never calls the service", async () => {
    getAuthContext.mockResolvedValue(null);
    const exportar = vi.fn();
    const respuesta = await (await ruta(exportar))(pedido);
    expect(respuesta.status).toBe(401);
    expect(exportar).not.toHaveBeenCalled();
  });

  it("limits requests per user before exporting", async () => {
    limitarRuta.mockResolvedValue(new Response(null, { status: 429 }));
    const exportar = vi.fn();
    expect((await (await ruta(exportar))(pedido)).status).toBe(429);
    expect(limitarRuta).toHaveBeenCalledWith("export:u1", 10, 60_000);
    expect(exportar).not.toHaveBeenCalled();
  });

  it("returns the file as a private download", async () => {
    const GET = await ruta(async (_ctx, params) => ({
      filename: `${params.get("escuelaId")}.xlsx`,
      buffer: new Uint8Array([1, 2]),
    }));
    const respuesta = await GET(pedido);
    expect(respuesta.status).toBe(200);
    expect(respuesta.headers.get("Content-Disposition")).toBe('attachment; filename="e1.xlsx"');
    expect(respuesta.headers.get("Cache-Control")).toBe("no-store");
  });

  it("hides a domain rejection behind a 404 and rethrows anything else", async () => {
    const rechazada = await ruta(async () => {
      throw new ForbiddenError();
    });
    expect((await rechazada(pedido)).status).toBe(404);
    const rota = await ruta(async () => {
      throw new Error("boom");
    });
    await expect(rota(pedido)).rejects.toThrow("boom");
  });
});

describe("download parameters are checked at the edge", () => {
  it("rejects an oversized value before running the export", async () => {
    getAuthContext.mockResolvedValue({ userId: "u1" });
    limitarRuta.mockResolvedValue(null);
    const exportar = vi.fn();
    const respuesta = await (await ruta(exportar))(
      new Request(`http://app.test/api/x-export?tipo=${"a".repeat(201)}`),
    );
    expect(respuesta.status).toBe(400);
    expect(exportar).not.toHaveBeenCalled();
  });
});
