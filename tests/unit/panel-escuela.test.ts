import { describe, expect, it } from "vitest";
import { corteDeVencimiento, evaluacionVencida } from "@/lib/evaluacion";
import { periodoAnterior } from "@/lib/cobranza";
import { ASUNTOS_ESCUELA, asistenciaSemanal, asuntosDeEscuela } from "@/lib/panel-escuela";

const AHORA = new Date("2026-12-27T02:00:00Z");
const enCero = Object.fromEntries(ASUNTOS_ESCUELA.map((a) => [a, 0])) as Record<
  (typeof ASUNTOS_ESCUELA)[number],
  number
>;

describe("asuntosDeEscuela", () => {
  it("pone primero a la familia que espera y omite lo que está en cero", () => {
    expect(asuntosDeEscuela({ ...enCero, SIN_CARTA: 4, EN_MORA: 2, PAGO_POR_REVISAR: 1 })).toEqual([
      { asunto: "PAGO_POR_REVISAR", cantidad: 1 },
      { asunto: "EN_MORA", cantidad: 2 },
      { asunto: "SIN_CARTA", cantidad: 4 },
    ]);
  });

  it("queda vacío cuando nada espera", () => {
    expect(asuntosDeEscuela(enCero)).toEqual([]);
  });
});

describe("asistenciaSemanal", () => {
  it("una semana sin lista no es un 0 %, y una en la que nadie vino sí", () => {
    const { semanas } = asistenciaSemanal(
      [{ inicio: AHORA, presentes: 0, total: 10 }],
      AHORA,
    );
    expect(semanas.at(-1)?.porcentaje).toBe(0);
    expect(semanas[0].porcentaje).toBeNull();
  });

  it("pesa por marcas, no por evento, y compara las dos mitades", () => {
    const hace = (dias: number) => new Date(AHORA.getTime() - dias * 24 * 60 * 60 * 1000);
    const res = asistenciaSemanal(
      [
        { inicio: hace(1), presentes: 1, total: 2 },
        { inicio: hace(10), presentes: 18, total: 18 },
        { inicio: hace(40), presentes: 8, total: 10 },
      ],
      AHORA,
    );
    expect(res).toMatchObject({ reciente: 95, anterior: 80 });
  });

  it("sin ninguna lista no inventa porcentajes", () => {
    expect(asistenciaSemanal([], AHORA)).toMatchObject({ reciente: null, anterior: null });
  });
});

it("el corte de la consulta coincide con la regla de la carta vencida", () => {
  const corte = corteDeVencimiento(30, AHORA.getTime());
  expect(evaluacionVencida(corte, 30, AHORA.getTime())).toBe(false);
  expect(evaluacionVencida(new Date(corte.getTime() - 1), 30, AHORA.getTime())).toBe(true);
});

it("periodoAnterior cruza el año", () => {
  expect(periodoAnterior("2027-01")).toBe("2026-12");
  expect(periodoAnterior("2026-10")).toBe("2026-09");
});
