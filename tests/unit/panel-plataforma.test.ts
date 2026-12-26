import { describe, expect, it } from "vitest";
import {
  asuntosPorAtender,
  compararMitades,
  inicioDeActividad,
  SEMANAS_ACTIVIDAD,
  semanasDeActividad,
} from "@/lib/panel-plataforma";

// 21:00 en Colombia del 26 de diciembre; en UTC ya es 27.
const AHORA = new Date("2026-12-27T02:00:00Z");

describe("semanasDeActividad", () => {
  it("arma ocho semanas de siete días que terminan hoy, en el día de la escuela", () => {
    const semanas = semanasDeActividad([], AHORA);
    expect(semanas).toHaveLength(SEMANAS_ACTIVIDAD);
    expect(semanas[0].desde).toBe("2026-11-01");
    expect(semanas.at(-1)).toEqual({ desde: "2026-12-20", total: 0 });
  });

  it("cuenta cada evaluación en su semana, bordes incluidos", () => {
    const semanas = semanasDeActividad(
      [
        inicioDeActividad(AHORA),
        new Date("2026-12-20T04:59:59Z"), // 19 de diciembre, 23:59 en Colombia
        new Date("2026-12-20T05:00:00Z"), // 20 de diciembre, 00:00
        AHORA,
      ],
      AHORA,
    );
    expect(semanas.map((s) => s.total)).toEqual([1, 0, 0, 0, 0, 0, 1, 2]);
  });

  it("ignora lo que cae fuera del gráfico", () => {
    const antes = new Date(inicioDeActividad(AHORA).getTime() - 1);
    const semanas = semanasDeActividad([antes, new Date("2027-01-05T00:00:00Z")], AHORA);
    expect(semanas.every((s) => s.total === 0)).toBe(true);
  });
});

it("compararMitades separa lo reciente de lo anterior", () => {
  const semanas = [1, 2, 3, 4, 5, 6, 7, 8].map((total) => ({ desde: "2026-01-01", total }));
  expect(compararMitades(semanas)).toEqual({ anterior: 10, reciente: 26 });
});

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
