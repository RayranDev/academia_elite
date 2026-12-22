import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Una familia bloqueada solo puede VER sus autorizaciones y RETIRARLAS: nada
 * más de sus jugadores sale por esa pantalla, y por ahí nunca se otorga.
 */
const m = vi.hoisted(() => ({
  listarHijos: vi.fn(),
  requireAuthContext: vi.fn(),
  actualizarConsentimiento: vi.fn(),
  actualizarAutorizacionSalud: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("@/repositories/jugador.repository", () => ({ listarHijos: m.listarHijos }));
vi.mock("@/lib/auth/session", () => ({ requireAuthContext: m.requireAuthContext }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidatePath }));
vi.mock("@/services/foto.service", () => ({
  actualizarConsentimiento: m.actualizarConsentimiento,
}));
vi.mock("@/services/salud-familia.service", () => ({
  actualizarAutorizacionSalud: m.actualizarAutorizacionSalud,
}));

import type { AuthContext } from "@/lib/auth/context";
import { ForbiddenError } from "@/lib/errors";
import { obtenerPrivacidadDeMisJugadores } from "@/services/privacidad.service";
import {
  retirarAutorizacionFotoAction,
  retirarAutorizacionSaludBloqueadaAction,
} from "@/actions/privacidad.actions";

const familia: AuthContext = { userId: "u-fam", rol: "JUGADOR", escuelaId: "esc1" };
const form = (campos: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(campos)) fd.set(k, v);
  return fd;
};

beforeEach(() => {
  vi.clearAllMocks();
  m.requireAuthContext.mockResolvedValue(familia);
  m.listarHijos.mockResolvedValue([
    {
      id: "j1",
      escuelaId: "esc1",
      nombre: "Lucas",
      apellido: "García",
      consentimientoFoto: true,
      autorizaDatosSalud: false,
      alergias: "Penicilina",
      numeroDocumento: "123",
      fotoUrl: "x.webp",
    },
    { id: "j9", escuelaId: "otra", nombre: "Ana", apellido: "Ruiz" },
  ]);
});

describe("lo que muestra", () => {
  it("solo el nombre y qué está autorizado, de los hijos de su escuela", async () => {
    await expect(obtenerPrivacidadDeMisJugadores(familia)).resolves.toEqual([
      { jugadorId: "j1", nombre: "Lucas García", foto: true, salud: false },
    ]);
  });

  it("solo a la familia", async () => {
    await expect(
      obtenerPrivacidadDeMisJugadores({ ...familia, rol: "ESCUELA_ADMIN" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("retirar", () => {
  it("funciona bloqueada y siempre retira, venga lo que venga en el formulario", async () => {
    const datos = form({ jugadorId: "j1", consiente: "true", autoriza: "true" });
    await expect(retirarAutorizacionFotoAction(datos)).resolves.toEqual({ ok: true });
    await expect(retirarAutorizacionSaludBloqueadaAction(datos)).resolves.toEqual({ ok: true });
    expect(m.requireAuthContext).toHaveBeenCalledWith({ permitirBloqueado: true });
    expect(m.actualizarConsentimiento).toHaveBeenCalledWith(familia, "j1", false);
    expect(m.actualizarAutorizacionSalud).toHaveBeenCalledWith(familia, "j1", false);
  });

  it("sin jugador no hace nada", async () => {
    await expect(retirarAutorizacionFotoAction(form({}))).resolves.toMatchObject({ ok: false });
    expect(m.actualizarConsentimiento).not.toHaveBeenCalled();
  });
});
