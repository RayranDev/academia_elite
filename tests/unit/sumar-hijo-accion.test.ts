/**
 * Frontera de "sumar otro hijo": sesión + Zod. La escuela nunca viene del cliente:
 * el formulario solo manda el código y la declaración.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  ctx: { userId: "fam", rol: "JUGADOR", escuelaId: "e1" },
  solicitar: vi.fn(),
  cancelar: vi.fn(),
}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": "10.9.9.9" }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ requireAuthContext: async () => m.ctx }));
vi.mock("@/services/vinculo.service", () => ({
  solicitarVinculoDeOtroHijo: m.solicitar,
  cancelarSolicitudDeOtroHijo: m.cancelar,
}));

import { cancelarSolicitudDeHijoAction, sumarOtroHijoAction } from "@/actions/vinculo.actions";
import { sumarHijoSchema } from "@/lib/validators/registro";
import { ValidationError } from "@/lib/errors";

const form = (campos: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(campos)) fd.set(k, v);
  return fd;
};

beforeEach(() => {
  vi.clearAllMocks();
  m.solicitar.mockResolvedValue({ mensaje: "Solicitud enviada." });
});

describe("sumarOtroHijoAction", () => {
  it("pasa al servicio el código normalizado y la conexión", async () => {
    const res = await sumarOtroHijoAction(
      form({ codigoJugador: " abcd1234 ", declaraAcudiente: "on" }),
    );
    expect(res).toEqual({ ok: true, data: { mensaje: "Solicitud enviada." } });
    expect(m.solicitar).toHaveBeenCalledWith(m.ctx, { codigoJugador: "ABCD1234" }, "10.9.9.9");
  });

  it("sin la declaración no llega al servicio", async () => {
    const res = await sumarOtroHijoAction(form({ codigoJugador: "ABCD1234" }));
    expect(res.ok).toBe(false);
    expect(m.solicitar).not.toHaveBeenCalled();
  });

  it("ignora una escuela enviada por el cliente", async () => {
    await sumarOtroHijoAction(
      form({ codigoJugador: "ABCD1234", declaraAcudiente: "on", escuelaId: "otra", codigoEscuela: "ESC-X" }),
    );
    expect(m.solicitar.mock.calls[0][1]).toEqual({ codigoJugador: "ABCD1234" });
  });

  it("devuelve el error del servicio tal cual, sin lanzar", async () => {
    m.solicitar.mockRejectedValue(new ValidationError("Demasiados intentos. Inténtalo más tarde."));
    const res = await sumarOtroHijoAction(form({ codigoJugador: "ABCD1234", declaraAcudiente: "on" }));
    expect(res).toEqual({ ok: false, error: "Demasiados intentos. Inténtalo más tarde." });
  });
});

describe("sumarHijoSchema", () => {
  it("exige un código razonable y la declaración", () => {
    expect(sumarHijoSchema.safeParse({ codigoJugador: "AB", declaraAcudiente: "on" }).success).toBe(false);
    expect(sumarHijoSchema.safeParse({ codigoJugador: "A".repeat(13), declaraAcudiente: "on" }).success).toBe(false);
    expect(sumarHijoSchema.safeParse({ codigoJugador: "ABCD1234", declaraAcudiente: "off" }).success).toBe(false);
    expect(sumarHijoSchema.safeParse({ codigoJugador: "<b>ABCD</b>", declaraAcudiente: "on" }).success).toBe(false);
    expect(sumarHijoSchema.safeParse({ codigoJugador: "ABCD1234", declaraAcudiente: "on" }).success).toBe(true);
  });
});

describe("cancelarSolicitudDeHijoAction", () => {
  it("pasa al servicio solo el código normalizado de la sesión", async () => {
    m.cancelar.mockResolvedValue({ mensaje: "Cancelaste tu solicitud." });
    const res = await cancelarSolicitudDeHijoAction(form({ codigoJugador: " bbbb2222 ", escuelaId: "otra" }));
    expect(res).toEqual({ ok: true, data: { mensaje: "Cancelaste tu solicitud." } });
    expect(m.cancelar).toHaveBeenCalledWith(m.ctx, { codigoJugador: "BBBB2222" });
  });

  it("un código con forma inválida no llega al servicio", async () => {
    const res = await cancelarSolicitudDeHijoAction(form({ codigoJugador: "x; drop" }));
    expect(res.ok).toBe(false);
    expect(m.cancelar).not.toHaveBeenCalled();
  });

  it("devuelve el error del servicio sin lanzar", async () => {
    m.cancelar.mockRejectedValue(new ValidationError("Esa solicitud ya no está pendiente."));
    const res = await cancelarSolicitudDeHijoAction(form({ codigoJugador: "BBBB2222" }));
    expect(res).toEqual({ ok: false, error: "Esa solicitud ya no está pendiente." });
  });
});
