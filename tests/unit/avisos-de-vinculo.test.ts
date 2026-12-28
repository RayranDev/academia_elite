/**
 * La familia se entera por correo de que la escuela confirmó su vínculo. El correo
 * no nombra al menor, y si falla, el vínculo sigue confirmado.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({ pendiente: vi.fn(), confirmar: vi.fn(), enviar: vi.fn() }));

vi.mock("@/repositories/vinculo.repository", () => ({
  obtenerVinculoPendiente: m.pendiente,
  confirmarVinculoPendiente: m.confirmar,
}));
vi.mock("@/repositories/escuela.repository", () => ({
  obtenerEscuela: vi.fn(async () => ({ id: "esc1", nombre: "Escuela Norte" })),
}));
vi.mock("@/repositories/jugador.repository", () => ({}));
vi.mock("@/repositories/user.repository", () => ({}));
vi.mock("@/services/notificacion.service", () => ({ armarNotificaciones: () => [] }));
vi.mock("@/services/audit.service", () => ({ registrarAuditoria: vi.fn() }));
vi.mock("@/lib/email/resend", () => ({ enviarEmail: m.enviar }));

import { confirmarVinculo } from "@/services/vinculo.service";

const ctx = { userId: "adm", rol: "ESCUELA_ADMIN" as const, escuelaId: "esc1" };

beforeEach(() => {
  vi.clearAllMocks();
  m.pendiente.mockResolvedValue({
    id: "j1",
    nombre: "Thiago",
    apellido: "Ruiz",
    padre: { nombre: "Marta", email: "marta@demo.app", emailVerificado: true },
  });
  m.confirmar.mockResolvedValue({ ok: true });
});

describe("confirmarVinculo: aviso por correo", () => {
  it("escribe a la familia sin nombrar al menor", async () => {
    await confirmarVinculo(ctx, "j1", "u1");
    const [correo] = m.enviar.mock.calls[0];
    expect(correo.to).toBe("marta@demo.app");
    expect(correo.subject).toContain("Escuela Norte");
    expect(`${correo.subject}${correo.text}${correo.html}`).not.toMatch(/Thiago|Ruiz/);
  });

  it("si el correo falla, la confirmación queda hecha", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    m.enviar.mockRejectedValue(new Error("sin servicio"));
    await expect(confirmarVinculo(ctx, "j1", "u1")).resolves.toBeUndefined();
    error.mockRestore();
  });
});
