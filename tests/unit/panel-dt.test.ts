import { expect, it } from "vitest";
import { jugadoresParaEvaluar } from "@/lib/panel-dt";

const AHORA = Date.parse("2026-12-26T12:00:00Z");
const jugador = (id: string, ultimaEvaluacion: string | null, vencida = false) => ({
  id,
  nombre: id,
  apellido: "Ruiz",
  categoriaNombre: "Sub-12",
  ultimaEvaluacion,
  vencida,
});

it("separa a quien nunca fue evaluado y ordena las vencidas por antigüedad", () => {
  const { sinEvaluar, vencidas } = jugadoresParaEvaluar(
    [
      jugador("reciente", "2026-11-20T12:00:00Z", true),
      jugador("nuevo", null),
      jugador("vieja", "2026-09-01T12:00:00Z", true),
      jugador("alDia", "2026-12-20T12:00:00Z"),
    ],
    AHORA,
  );
  expect(sinEvaluar.map((j) => [j.id, j.diasDesdeEvaluacion])).toEqual([["nuevo", null]]);
  expect(vencidas.map((j) => [j.id, j.diasDesdeEvaluacion])).toEqual([
    ["vieja", 116],
    ["reciente", 36],
  ]);
});
