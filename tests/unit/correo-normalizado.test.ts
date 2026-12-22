import { describe, it, expect } from "vitest";
import { mismoBuzon, normalizarCorreo } from "@/lib/correo-normalizado";

describe("normalizarCorreo", () => {
  it("minúsculas y sin espacios", () => {
    expect(normalizarCorreo("  Ana.Perez@Ejemplo.CO ")).toBe("ana.perez@ejemplo.co");
  });

  it("quita la etiqueta +algo de la parte local", () => {
    expect(normalizarCorreo("ana+hijo@ejemplo.co")).toBe("ana@ejemplo.co");
    expect(normalizarCorreo("ana+a+b@ejemplo.co")).toBe("ana@ejemplo.co");
  });

  it("en Gmail ignora los puntos y unifica googlemail.com", () => {
    expect(normalizarCorreo("a.n.a@gmail.com")).toBe("ana@gmail.com");
    expect(normalizarCorreo("A.NA+x@GoogleMail.com")).toBe("ana@gmail.com");
  });

  it("fuera de Gmail los puntos sí cuentan", () => {
    expect(normalizarCorreo("a.na@ejemplo.co")).toBe("a.na@ejemplo.co");
    expect(normalizarCorreo("ana@ejemplo.co")).not.toBe(normalizarCorreo("a.na@ejemplo.co"));
  });

  it("no revienta con entradas raras", () => {
    expect(normalizarCorreo("")).toBe("");
    expect(normalizarCorreo("sin-arroba")).toBe("sin-arroba");
    expect(normalizarCorreo("@dominio.co")).toBe("@dominio.co");
    expect(normalizarCorreo("+solo@dominio.co")).toBe("+solo@dominio.co");
  });
});

describe("mismoBuzon", () => {
  it("reconoce las variantes del mismo buzón", () => {
    expect(mismoBuzon("dt@demo.app", "DT@demo.app")).toBe(true);
    expect(mismoBuzon("dt@demo.app", "dt+familia@demo.app")).toBe(true);
    expect(mismoBuzon("mi.correo@gmail.com", "micorreo+x@googlemail.com")).toBe(true);
  });

  it("dos correos distintos no coinciden", () => {
    expect(mismoBuzon("dt@demo.app", "otro@demo.app")).toBe(false);
    expect(mismoBuzon("dt@demo.app", "dt@otro.app")).toBe(false);
  });
});
