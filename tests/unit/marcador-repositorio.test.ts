/** El marcador en vivo no escribe nada si el evento no es de la escuela. */
import { describe, it, expect, vi, beforeEach } from "vitest";

const { tx } = vi.hoisted(() => ({
  tx: {
    evento: { findFirst: vi.fn(), updateMany: vi.fn() },
    estadisticaPartido: { findUnique: vi.fn(), upsert: vi.fn() },
  },
}));
vi.mock("@/lib/db", () => ({
  db: { $transaction: (fn: (t: typeof tx) => unknown) => fn(tx) },
}));

import { ajustarGolVivo, ajustarPenal } from "@/repositories/evento.repository";

const base = { escuelaId: "esc1", eventoId: "ev1", esLocal: true, esRival: false, delta: 1 };

beforeEach(() => vi.clearAllMocks());

describe("marcador en vivo", () => {
  it("con un evento de otra escuela no toca marcador ni estadísticas", async () => {
    tx.evento.findFirst.mockResolvedValue(null);

    expect(await ajustarGolVivo({ ...base, anotadorId: "j1", asistenteId: "j2" })).toBeNull();
    expect(await ajustarPenal(base)).toBeNull();

    for (const [consulta] of tx.evento.findFirst.mock.calls) {
      expect(consulta.where).toEqual({ id: "ev1", escuelaId: "esc1" });
    }
    expect(tx.evento.updateMany).not.toHaveBeenCalled();
    expect(tx.estadisticaPartido.upsert).not.toHaveBeenCalled();
  });

  it("con un evento propio sin goles cargados arranca de cero y suma al anotador", async () => {
    tx.evento.findFirst.mockResolvedValue({ resultadoLocal: null, resultadoVisitante: null });
    tx.estadisticaPartido.findUnique.mockResolvedValue(null);

    expect(await ajustarGolVivo({ ...base, anotadorId: "j1" })).toEqual({ local: 1, visitante: 0 });
    expect(tx.estadisticaPartido.upsert).toHaveBeenCalledTimes(1);
  });
});
