/** Las consultas de observaciones por evento filtran por escuela y, para la familia, por visiblePadre. */
import { describe, it, expect, vi, beforeEach } from "vitest";

const { findMany } = vi.hoisted(() => ({ findMany: vi.fn(async () => []) }));
vi.mock("@/lib/db", () => ({ db: { observacionJugador: { findMany } } }));

import {
  listarObservacionesDeEvento,
  listarObservacionesVisiblesDeEvento,
} from "@/repositories/observacion.repository";

beforeEach(() => vi.clearAllMocks());

describe("observaciones por evento", () => {
  it("la del DT filtra por escuela y evento y trae el nombre del jugador", async () => {
    await listarObservacionesDeEvento("esc1", "ev1");
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { escuelaId: "esc1", eventoId: "ev1" },
        include: { jugador: { select: { nombre: true, apellido: true } } },
      }),
    );
  });

  it("la de la familia exige visiblePadre y el jugador concreto", async () => {
    await listarObservacionesVisiblesDeEvento("esc1", "ev1", "j1");
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { escuelaId: "esc1", eventoId: "ev1", jugadorId: "j1", visiblePadre: true },
      }),
    );
  });
});
