import { afterEach, describe, expect, it, vi } from "vitest";
import { correoEnConsola } from "@/lib/email/salida-consola";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  vi.restoreAllMocks();
});

describe("correo sin clave de envío", () => {
  it("solo se escribe en consola fuera de producción, o si se pide a propósito", () => {
    expect(correoEnConsola({ NODE_ENV: "development" })).toBe(true);
    expect(correoEnConsola({ NODE_ENV: "production" })).toBe(false);
    expect(correoEnConsola({ NODE_ENV: "production", EMAIL_EN_CONSOLA: "" })).toBe(false);
    expect(correoEnConsola({ NODE_ENV: "production", EMAIL_EN_CONSOLA: "1" })).toBe(true);
  });

  it("en producción el código y el destinatario no llegan al log", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("EMAIL_EN_CONSOLA", "");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const { enviarEmail } = await import("@/lib/email/resend");
    await enviarEmail({
      to: "familia@demo.app",
      subject: "Tu código",
      html: "<b>123456</b>",
      text: "123456",
    });
    expect(info).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/123456|familia@/);
  });
});
