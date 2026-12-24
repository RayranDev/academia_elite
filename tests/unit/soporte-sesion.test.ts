import { beforeEach, describe, expect, it, vi } from "vitest";
import { MINUTOS_SOPORTE, inicioMinimoSoporte, venceSoporte } from "@/lib/soporte";
import { iniciarSoporteSchema } from "@/lib/validators/soporte";

const findFirst = vi.fn();
const updateMany = vi.fn();
const create = vi.fn();
vi.mock("@/lib/db", () => ({ db: { soporteSesion: { findFirst, updateMany, create } } }));

const repo = await import("@/repositories/soporte.repository");

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ now: new Date("2026-12-24T15:00:00Z") });
  return () => vi.useRealTimers();
});

describe("la sesión de soporte vence sola", () => {
  it("dura 60 minutos desde que se inició", () => {
    expect(MINUTOS_SOPORTE).toBe(60);
    expect(venceSoporte(new Date("2026-12-24T14:30:00Z")).toISOString()).toBe(
      "2026-12-24T15:30:00.000Z",
    );
    expect(inicioMinimoSoporte().toISOString()).toBe("2026-12-24T14:00:00.000Z");
  });

  it("una sesión vencida no da acceso, no se amplía a escritura y no se reescribe", async () => {
    const vigente = {
      superAdminId: "sa",
      finalizadaEn: null,
      iniciadaEn: { gt: new Date("2026-12-24T14:00:00Z") },
    };
    await repo.sesionActivaDe("sa");
    expect(findFirst.mock.calls[0][0].where).toEqual(vigente);
    await repo.cerrarSesionesAbiertas("sa");
    await repo.finalizarSesion("s1", "sa");
    await repo.habilitarEscritura("s1", "sa");
    expect(updateMany.mock.calls.map(([q]) => q.where)).toEqual([
      vigente,
      { id: "s1", ...vigente },
      { id: "s1", ...vigente },
    ]);
  });
});

describe("la sesión nace en solo lectura", () => {
  it("el formulario no puede pedir escritura", () => {
    const datos = iniciarSoporteSchema.parse({
      escuelaId: "e1",
      motivo: "ticket 42",
      soloLectura: false,
    });
    expect(datos).toEqual({ escuelaId: "e1", motivo: "ticket 42" });
  });
});
