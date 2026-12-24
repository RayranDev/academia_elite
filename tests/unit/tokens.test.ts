import { describe, it, expect } from "vitest";
import { generarOtp, hashToken, mismoHash } from "@/lib/tokens";

describe("generarOtp", () => {
  it("siempre devuelve 6 dígitos (con padding)", () => {
    for (let i = 0; i < 500; i++) {
      const otp = generarOtp();
      expect(otp).toMatch(/^\d{6}$/);
    }
  });
});

describe("mismoHash", () => {
  it("compara por contenido y no falla con largos distintos", () => {
    expect(mismoHash(hashToken("a"), hashToken("a"))).toBe(true);
    expect(mismoHash(hashToken("a"), hashToken("b"))).toBe(false);
    expect(mismoHash(hashToken("a"), "corto")).toBe(false);
  });
});

describe("hashToken", () => {
  it("es determinista: mismo token -> mismo hash", () => {
    const t = generarOtp();
    expect(hashToken(t)).toBe(hashToken(t));
  });

  it("tokens distintos -> hashes distintos", () => {
    expect(hashToken("a")).not.toBe(hashToken("b"));
  });

  it("devuelve SHA-256 en hex (64 chars)", () => {
    expect(hashToken("x")).toMatch(/^[0-9a-f]{64}$/);
  });

  it("no expone el token original", () => {
    const t = "codigo-de-prueba";
    expect(hashToken(t)).not.toContain(t);
  });
});
