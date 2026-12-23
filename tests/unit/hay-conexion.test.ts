import { afterEach, describe, expect, it, vi } from "vitest";
import { hayConexion } from "@/lib/hay-conexion";
import * as latido from "@/app/api/latido/route";

const conRed = (onLine: boolean, pedido: () => Promise<unknown>) => {
  const fetchFalso = vi.fn(pedido);
  vi.stubGlobal("navigator", { onLine });
  vi.stubGlobal("fetch", fetchFalso);
  return fetchFalso;
};

afterEach(() => vi.unstubAllGlobals());

describe("/api/latido", () => {
  it("contesta el servidor en cada pedido, sin cuerpo ni datos", async () => {
    expect(latido.dynamic).toBe("force-dynamic");
    const respuesta = latido.HEAD();
    expect(respuesta.status).toBe(204);
    expect(respuesta.headers.get("Cache-Control")).toBe("no-store");
    expect(await respuesta.text()).toBe("");
  });
});

describe("hayConexion", () => {
  it("pregunta al servidor, no a un archivo estático", async () => {
    const pedido = conRed(true, async () => ({ ok: true }));
    expect(await hayConexion()).toBe(true);
    expect(pedido).toHaveBeenCalledWith(
      "/api/latido",
      expect.objectContaining({ method: "HEAD", cache: "no-store" }),
    );
  });

  it("sin red ni siquiera pregunta", async () => {
    const pedido = conRed(false, async () => ({ ok: true }));
    expect(await hayConexion()).toBe(false);
    expect(pedido).not.toHaveBeenCalled();
  });

  it("con señal mala (el pedido falla o vence) o el servidor caído, no", async () => {
    conRed(true, async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(await hayConexion()).toBe(false);
    conRed(true, async () => ({ ok: false }));
    expect(await hayConexion()).toBe(false);
  });
});
