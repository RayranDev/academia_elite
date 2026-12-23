/** Serie semanal: el último día elegido entra completo, en la hora de la escuela. */
import { describe, it, expect, vi, beforeEach } from "vitest";

const { crear } = vi.hoisted(() => ({
  crear: vi.fn(async (_args: unknown) => ({ id: "nuevo" })),
}));
vi.mock("@/lib/db", () => ({ db: { evento: { create: crear } } }));
vi.mock("@/services/dt-scope", () => ({
  categoriasDelDt: async () => ({ escuelaId: "e1", categoriaIds: ["c1"], entrenadorId: "t1" }),
}));

import type { AuthContext } from "@/lib/auth/context";
import { crearEventoDt } from "@/services/evento.service";
import { eventoSchema } from "@/lib/validators/evento";

const dt: AuthContext = { userId: "u-dt", rol: "DT", escuelaId: "e1" };

/** Los datos como llegan del formulario: el inicio es un instante y `hasta` un día. */
function serie(inicio: string, repetirHasta: string) {
  return eventoSchema.parse({
    categoriaId: "c1",
    tipo: "OTRO",
    titulo: "Reunión",
    inicio,
    fin: new Date(new Date(inicio).getTime() + 3_600_000).toISOString(),
    repetirSemanal: true,
    repetirHasta,
  });
}

const creados = () =>
  crear.mock.calls.map((c) => (c[0] as { data: { inicio: Date } }).data.inicio.toISOString());

beforeEach(() => vi.clearAllMocks());

describe("serie semanal hasta un día", () => {
  it.each([
    ["08:00", "2026-07-29T08:00:00-05:00"],
    ["19:00", "2026-07-29T19:00:00-05:00"],
    ["23:45", "2026-07-29T23:45:00-05:00"],
  ])("a las %s incluye el último día y no el siguiente", async (_hora, inicio) => {
    await crearEventoDt(dt, serie(inicio, "2026-08-12"));
    const primero = new Date(inicio).getTime();
    const semana = 7 * 24 * 3_600_000;
    expect(creados()).toEqual([0, 1, 2].map((n) => new Date(primero + n * semana).toISOString()));
  });

  it("el día anterior a la repetición no la incluye", async () => {
    await crearEventoDt(dt, serie("2026-07-29T19:00:00-05:00", "2026-08-11"));
    expect(creados()).toHaveLength(2);
  });

  it("acepta un año de semanas y rechaza más, sin crear nada", async () => {
    await crearEventoDt(dt, serie("2026-01-07T08:00:00-05:00", "2027-01-06"));
    expect(creados()).toHaveLength(53);
    crear.mockClear();
    await expect(
      crearEventoDt(dt, serie("2026-01-07T08:00:00-05:00", "2027-01-13")),
    ).rejects.toThrow("53 semanas");
    expect(crear).not.toHaveBeenCalled();
  });

  it("una fecha final anterior al evento da error en vez de no crear nada", async () => {
    await expect(
      crearEventoDt(dt, serie("2026-07-29T08:00:00-05:00", "2026-07-28")),
    ).rejects.toThrow("anterior al evento");
  });
});
