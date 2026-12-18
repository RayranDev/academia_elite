import { describe, it, expect } from "vitest";
import {
  membresiaSchema,
  cobrarCuotaSchema,
  cobrarCuotaDesdeFormData,
  anularCobroSchema,
  anularCobroDesdeFormData,
  MEDIOS_PAGO,
} from "@/lib/validators/membresia";

// Validadores de cobranza (Track A · A.0). El módulo de dinero es el que
// sostiene a la escuela: lo que entra por el borde tiene que estar acotado.

const base = {
  jugadorId: "jug_1",
  periodo: "2026-06",
  conceptoId: "cpt_mensualidad",
};

describe("membresiaSchema", () => {
  it("acepta un cobro mínimo", () => {
    const r = membresiaSchema.safeParse(base);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.conceptoId).toBe("cpt_mensualidad");
      expect(r.data.monto).toBeNull();
      expect(r.data.descuento).toBeNull();
    }
  });

  it("exige el período en formato AAAA-MM", () => {
    expect(membresiaSchema.safeParse({ ...base, periodo: "junio" }).success).toBe(false);
    expect(membresiaSchema.safeParse({ ...base, periodo: "2026-6" }).success).toBe(false);
    expect(membresiaSchema.safeParse({ ...base, periodo: "2026-06" }).success).toBe(true);
  });

  it("convierte el campo vacío del formulario en null, no en 0", () => {
    const r = membresiaSchema.safeParse({ ...base, monto: "", descuento: "" });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.monto).toBeNull();
      expect(r.data.descuento).toBeNull();
    }
  });

  it("conserva un monto de 0 como 0 (una beca total es un cobro válido)", () => {
    const r = membresiaSchema.safeParse({ ...base, monto: "0" });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.monto).toBe(0);
  });

  it("rechaza montos negativos", () => {
    expect(membresiaSchema.safeParse({ ...base, monto: "-1" }).success).toBe(false);
  });

  // El concepto dejó de ser un enum de la plataforma: es un id del catálogo de
  // la escuela. Zod solo exige que venga; que sea DEL TENANT lo verifica
  // `resolverConceptoDelTenant` en el servicio, que sí puede ir a la base.
  it("exige el concepto pero no lo valida contra una lista fija", () => {
    expect(membresiaSchema.safeParse({ ...base, conceptoId: "" }).success).toBe(false);
    const { conceptoId: _omitido, ...sinConcepto } = base;
    expect(membresiaSchema.safeParse(sinConcepto).success).toBe(false);
    expect(
      membresiaSchema.safeParse({ ...base, conceptoId: "cpt_torneo_bogota" }).success,
    ).toBe(true);
  });
});

function fd(campos: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.append(k, v);
  return f;
}

describe("cobrarCuotaSchema", () => {
  const cobro = { membresiaId: "mem_1", medioPago: "NEQUI", netoEsperado: "45000" };

  it("el FormData de la tabla pasa el schema con sus datos", () => {
    const r = cobrarCuotaSchema.safeParse(
      cobrarCuotaDesdeFormData(fd({ ...cobro, referenciaPago: "  TRF-99812  " })),
    );
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.medioPago).toBe("NEQUI");
      expect(r.data.referenciaPago).toBe("TRF-99812");
    }
  });

  it("sin medio ni referencia queda en null (beca total: no entra plata)", () => {
    const r = cobrarCuotaSchema.safeParse(
      cobrarCuotaDesdeFormData(fd({ membresiaId: "mem_1", netoEsperado: "0" })),
    );
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.medioPago).toBeNull();
      expect(r.data.referenciaPago).toBeNull();
    }
  });

  it("acepta cada medio de pago de la unión", () => {
    for (const m of MEDIOS_PAGO) {
      expect(cobrarCuotaSchema.safeParse({ ...cobro, medioPago: m }).success).toBe(true);
    }
  });

  it("rechaza un medio de pago fuera de la unión", () => {
    expect(cobrarCuotaSchema.safeParse({ ...cobro, medioPago: "CRIPTO" }).success).toBe(false);
  });

  it("sanitiza y limita la referencia: es texto libre del usuario", () => {
    for (const referenciaPago of ["<script>alert(1)</script>", "x".repeat(61)]) {
      expect(cobrarCuotaSchema.safeParse({ ...cobro, referenciaPago }).success).toBe(false);
    }
  });
});

describe("anularCobroSchema", () => {
  it("el FormData de la tabla pasa el schema", () => {
    const r = anularCobroSchema.safeParse(
      anularCobroDesdeFormData(fd({ membresiaId: "mem_1", motivo: "Se cargó dos veces" })),
    );
    expect(r.success).toBe(true);
  });

  it("exige un motivo real", () => {
    for (const motivo of ["", "  ", "no"]) {
      expect(anularCobroSchema.safeParse({ membresiaId: "mem_1", motivo }).success).toBe(false);
    }
  });
});
