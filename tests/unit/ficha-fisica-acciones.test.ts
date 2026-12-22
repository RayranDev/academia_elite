import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Las acciones son la costura FormData → validador → servicio. Con `safeParse`
 * un campo renombrado pasa typecheck y lint y se guarda vacío: acá se prueba que
 * cada uno llega.
 */
const servicio = vi.hoisted(() => ({
  obtenerFichaFisica: vi.fn(),
  registrarMedicion: vi.fn(),
  eliminarMedicion: vi.fn(),
  registrarLesion: vi.fn(),
  registrarRegresoDeLesion: vi.fn(),
  eliminarLesion: vi.fn(),
  actualizarPieHabil: vi.fn(),
}));
const editarJugador = vi.hoisted(() => vi.fn());
const familia = vi.hoisted(() => ({
  actualizarAutorizacionSalud: vi.fn(),
  actualizarFichaMedicaFamilia: vi.fn(),
}));

// `gestion.actions` arrastra repositorios que crean el cliente al importarse.
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), unstable_cache: (f: unknown) => f }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/auth", () => ({ signOut: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({
  requireAuthContext: vi.fn(async () => ({ userId: "u", rol: "ESCUELA_ADMIN", escuelaId: "e" })),
}));
vi.mock("@/services/ficha-fisica.service", () => servicio);
vi.mock("@/services/gestion-jugadores.service", () => ({ editarJugador }));
vi.mock("@/services/salud-familia.service", () => familia);

import {
  actualizarPieHabilAction,
  eliminarLesionAction,
  eliminarMedicionAction,
  registrarLesionAction,
  registrarMedicionAction,
  registrarRegresoLesionAction,
} from "@/actions/ficha-fisica.actions";
import { editarJugadorAction } from "@/actions/gestion.actions";
import {
  actualizarAutorizacionSaludAction,
  actualizarFichaMedicaFamiliaAction,
} from "@/actions/salud-familia.actions";

function form(campos: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(campos)) fd.append(k, v);
  return fd;
}

beforeEach(() => vi.clearAllMocks());

describe("acciones de ficha física", () => {
  it("registrar medición", async () => {
    const r = await registrarMedicionAction(
      form({ jugadorId: "j1", fecha: "2026-01-05", estaturaCm: "140", pesoKg: "36,5" }),
    );
    expect(r).toEqual({ ok: true });
    expect(servicio.registrarMedicion).toHaveBeenCalledWith(expect.anything(), {
      jugadorId: "j1",
      fecha: new Date("2026-01-05T00:00:00.000Z"),
      estaturaCm: 140,
      pesoKg: 36.5,
    });
  });

  it("un dato inválido devuelve el mensaje y no llega al servicio", async () => {
    const r = await registrarMedicionAction(form({ jugadorId: "j1", fecha: "2026-01-05" }));
    expect(r).toEqual({ ok: false, error: "Escribe la estatura, el peso o ambos." });
    expect(servicio.registrarMedicion).not.toHaveBeenCalled();
  });

  it("registrar lesión y su regreso", async () => {
    await registrarLesionAction(
      form({
        jugadorId: "j1",
        zona: "PIE",
        descripcion: "Fascitis",
        fechaInicio: "2026-01-05",
        fechaRegreso: "2026-01-09",
      }),
    );
    expect(servicio.registrarLesion).toHaveBeenCalledWith(expect.anything(), {
      jugadorId: "j1",
      zona: "PIE",
      descripcion: "Fascitis",
      fechaInicio: new Date("2026-01-05T00:00:00.000Z"),
      fechaRegreso: new Date("2026-01-09T00:00:00.000Z"),
    });
    await registrarRegresoLesionAction(
      form({ jugadorId: "j1", lesionId: "l1", fechaRegreso: "2026-01-09" }),
    );
    expect(servicio.registrarRegresoDeLesion).toHaveBeenCalledWith(expect.anything(), {
      jugadorId: "j1",
      lesionId: "l1",
      fechaRegreso: new Date("2026-01-09T00:00:00.000Z"),
    });
  });

  it("borrar medición y lesión", async () => {
    await eliminarMedicionAction(form({ jugadorId: "j1", registroId: "m1" }));
    await eliminarLesionAction(form({ jugadorId: "j1", registroId: "l1" }));
    expect(servicio.eliminarMedicion).toHaveBeenCalledWith(expect.anything(), "j1", "m1");
    expect(servicio.eliminarLesion).toHaveBeenCalledWith(expect.anything(), "j1", "l1");
  });

  it("pie hábil", async () => {
    await actualizarPieHabilAction(form({ jugadorId: "j1", pieHabil: "IZQUIERDO" }));
    expect(servicio.actualizarPieHabil).toHaveBeenCalledWith(
      expect.anything(),
      "j1",
      "IZQUIERDO",
    );
  });

  it("editar jugador envía el pie hábil", async () => {
    const r = await editarJugadorAction(
      undefined,
      form({
        jugadorId: "j1",
        nombre: "Lucas",
        apellido: "García",
        fechaNacimiento: "2014-03-10",
        posicion: "DEL",
        categoriaId: "c1",
        pieHabil: "AMBOS",
      }),
    );
    expect(r).toEqual({ ok: true });
    expect(editarJugador).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ pieHabil: "AMBOS" }),
      undefined,
    );
  });
});

describe("acciones de salud de la familia", () => {
  it("autorizar y revocar", async () => {
    await actualizarAutorizacionSaludAction(form({ jugadorId: "j1", autoriza: "true" }));
    expect(familia.actualizarAutorizacionSalud).toHaveBeenLastCalledWith(
      expect.anything(),
      "j1",
      true,
    );
    await actualizarAutorizacionSaludAction(form({ jugadorId: "j1", autoriza: "false" }));
    expect(familia.actualizarAutorizacionSalud).toHaveBeenLastCalledWith(
      expect.anything(),
      "j1",
      false,
    );
  });

  it("sin decir qué se quiere, no se decide nada", async () => {
    const r = await actualizarAutorizacionSaludAction(form({ jugadorId: "j1" }));
    expect(r.ok).toBe(false);
    expect(familia.actualizarAutorizacionSalud).not.toHaveBeenCalled();
  });

  it("la ficha médica llega campo por campo", async () => {
    const r = await actualizarFichaMedicaFamiliaAction(
      form({
        jugadorId: "j1",
        eps: "Sura",
        rh: "O+",
        alergias: "Polen",
        condicionesMedicas: "Asma",
        aptoMedicoVence: "2027-01-31",
        contactoEmergenciaNombre: "rosa pérez",
        contactoEmergenciaTelefono: "3001234567",
        contactoEmergenciaParentesco: "Madre",
        huella: "h",
        numeroDocumento: "no debe pasar",
      }),
    );
    expect(r).toEqual({ ok: true });
    expect(familia.actualizarFichaMedicaFamilia).toHaveBeenCalledWith(expect.anything(), {
      jugadorId: "j1",
      eps: "Sura",
      rh: "O+",
      alergias: "Polen",
      condicionesMedicas: "Asma",
      aptoMedicoVence: new Date("2027-01-31T00:00:00.000Z"),
      contactoEmergenciaNombre: "Rosa Pérez",
      contactoEmergenciaTelefono: expect.stringContaining("3001234567"),
      contactoEmergenciaParentesco: "Madre",
      huella: "h",
    });
  });
});
