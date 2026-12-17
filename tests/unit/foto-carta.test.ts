import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: {} }));

import { fotoCartaUrl } from "@/services/jugador.service";

describe("foto en la carta del jugador", () => {
  const jugador = { id: "j1", fotoUrl: "abc.webp", consentimientoFoto: true };

  it("sale por la ruta protegida, nunca por la clave de almacenamiento", () => {
    expect(fotoCartaUrl(jugador)).toBe("/api/archivos/foto/j1?v=abc.webp");
  });

  it("sin consentimiento no hay foto", () => {
    expect(fotoCartaUrl({ ...jugador, consentimientoFoto: false })).toBeNull();
  });
});
