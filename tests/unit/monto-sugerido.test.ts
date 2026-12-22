import { describe, it, expect } from "vitest";
import {
  montoTrasMarcar,
  redondearPesos,
  totalDeCuotasMarcadas,
} from "@/lib/monto-sugerido";

const cuotas = [
  { id: "a", neto: 50000 },
  { id: "b", neto: 1.1 },
  { id: "c", neto: 2.2 },
  { id: "d", neto: 0.1 },
];

describe("totalDeCuotasMarcadas", () => {
  it("suma solo las cuotas marcadas", () => {
    expect(totalDeCuotasMarcadas(cuotas, new Set(["a"]))).toBe(50000);
    expect(totalDeCuotasMarcadas(cuotas, new Set())).toBe(0);
  });

  it("redondea a 2 decimales (sin 3.3000000000000003)", () => {
    expect(1.1 + 2.2).not.toBe(3.3);
    expect(totalDeCuotasMarcadas(cuotas, new Set(["b", "c"]))).toBe(3.3);
    expect(redondearPesos(0.1 + 0.2)).toBe(0.3);
  });
});

describe("montoTrasMarcar", () => {
  it("campo vacío: se llena con la suma de las cuotas marcadas", () => {
    expect(
      montoTrasMarcar({ montoActual: "", editadoPorLaPersona: false, totalNuevo: 50000 }),
    ).toBe("50000");
  });

  it("varias cuotas: el valor sugerido sigue al total y queda redondeado", () => {
    const total = totalDeCuotasMarcadas(cuotas, new Set(["b", "c"]));
    expect(
      montoTrasMarcar({ montoActual: "50000", editadoPorLaPersona: false, totalNuevo: total }),
    ).toBe("3.3");
  });

  it("un monto escrito a mano nunca se pisa", () => {
    expect(
      montoTrasMarcar({ montoActual: "30000", editadoPorLaPersona: true, totalNuevo: 50000 }),
    ).toBe("30000");
  });

  it("si la persona borró el campo, vuelve a sugerirse", () => {
    expect(
      montoTrasMarcar({ montoActual: "", editadoPorLaPersona: true, totalNuevo: 50000 }),
    ).toBe("50000");
  });

  it("al desmarcar todo, el campo sugerido queda vacío", () => {
    expect(
      montoTrasMarcar({ montoActual: "50000", editadoPorLaPersona: false, totalNuevo: 0 }),
    ).toBe("");
  });
});
