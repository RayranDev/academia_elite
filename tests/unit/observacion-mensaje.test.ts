import { describe, expect, it, vi } from "vitest";

const crear = vi.fn();
vi.mock("@/lib/auth/session", () => ({ requireAuthContext: vi.fn(async () => ({})) }));
vi.mock("@/services/sesion.service", () => ({ crearObservacion: crear }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

describe("crearObservacionAction", () => {
  it("tells why the text was rejected instead of a generic error", async () => {
    const { crearObservacionAction } = await import("@/actions/sesion.actions");
    const resultado = await crearObservacionAction({
      jugadorId: "j1",
      texto: "<b>hola</b>",
      visiblePadre: true,
    });
    expect(resultado).toEqual({ ok: false, error: "No se permite contenido HTML ni scripts." });
    expect(crear).not.toHaveBeenCalled();
  });
});
