import { describe, expect, it } from "vitest";
import { asuntosPorAtender } from "@/lib/panel-plataforma";

describe("asuntosPorAtender", () => {
  it("pone primero lo más urgente y omite lo que está en cero", () => {
    expect(asuntosPorAtender({ RECONTACTAR: 2, NUEVO: 1, CONTACTADO: 9 }, 3)).toEqual([
      { asunto: "LEAD_NUEVO", cantidad: 1 },
      { asunto: "LEAD_RECONTACTAR", cantidad: 2 },
      { asunto: "ESCUELA_TRABADA", cantidad: 3 },
    ]);
  });

  it("queda vacío cuando nada espera", () => {
    expect(asuntosPorAtender({ CONVERTIDO: 4 }, 0)).toEqual([]);
  });
});
