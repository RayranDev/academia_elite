/**
 * Selector de hijo en el panel de la familia: la elección viene del navegador
 * (cookie), así que NUNCA se confía en ella. Solo vale si el jugador es de la
 * cuenta y su vínculo está confirmado (`listarHijos` ya lo filtra); cualquier
 * otro valor cae al primer hijo, sin delatar si ese id existe.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({ listarHijos: vi.fn() }));
vi.mock("@/repositories/jugador.repository", () => ({ listarHijos: m.listarHijos }));

import type { AuthContext } from "@/lib/auth/context";
import { ForbiddenError } from "@/lib/errors";
import { resolverHijoActivo } from "@/services/hijo-activo.service";

const familia: AuthContext = { userId: "fam", rol: "JUGADOR", escuelaId: "e1" };
const hijo = (id: string, nombre: string, extra: Record<string, unknown> = {}) => ({
  id,
  nombre,
  apellido: "Ruiz",
  escuelaId: "e1",
  categoria: { nombre: "Sub-12" },
  ...extra,
});

beforeEach(() => {
  vi.clearAllMocks();
  m.listarHijos.mockResolvedValue([hijo("a", "Ana"), hijo("b", "Beto")]);
});

describe("resolverHijoActivo", () => {
  it("respeta la elección cuando es de la cuenta", async () => {
    const r = await resolverHijoActivo(familia, "b");
    expect(r?.activoId).toBe("b");
    expect(r?.hijos.map((h) => h.id)).toEqual(["a", "b"]);
  });

  it("sin elección usa el primer hijo", async () => {
    expect((await resolverHijoActivo(familia))?.activoId).toBe("a");
    expect((await resolverHijoActivo(familia, null))?.activoId).toBe("a");
    expect((await resolverHijoActivo(familia, ""))?.activoId).toBe("a");
  });

  it("un id ajeno, inexistente o viejo cae al primero y responde igual", async () => {
    const ajeno = await resolverHijoActivo(familia, "jugador-de-otra-familia");
    const inexistente = await resolverHijoActivo(familia, "no-existe");
    expect(ajeno).toEqual(inexistente);
    expect(ajeno?.activoId).toBe("a");
  });

  it("un hijo con vínculo por confirmar no está: listarHijos no lo trae y no se puede elegir", async () => {
    m.listarHijos.mockResolvedValue([hijo("a", "Ana")]);
    const r = await resolverHijoActivo(familia, "b");
    expect(r?.activoId).toBe("a");
    expect(r?.hijos).toHaveLength(1);
  });

  it("sin hijos confirmados devuelve null", async () => {
    m.listarHijos.mockResolvedValue([]);
    expect(await resolverHijoActivo(familia, "a")).toBeNull();
  });

  it("solo la familia (rol JUGADOR) tiene hijo activo", async () => {
    await expect(
      resolverHijoActivo({ userId: "dt", rol: "DT", escuelaId: "e1" }, "a"),
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(m.listarHijos).not.toHaveBeenCalled();
  });

  it("consulta solo los hijos del usuario de la sesión", async () => {
    await resolverHijoActivo(familia, "b");
    expect(m.listarHijos).toHaveBeenCalledWith("fam");
  });

  it("el selector no expone nada más que lo necesario para elegir", async () => {
    const r = await resolverHijoActivo(familia, "a");
    expect(Object.keys(r!.hijos[0]).sort()).toEqual(["apellido", "categoriaNombre", "id", "nombre"]);
  });
});

describe("datos inconsistentes: nunca dejan a la familia afuera", () => {
  it("si el primer hijo es de otra escuela, se ignora y cae a uno válido sin lanzar", async () => {
    m.listarHijos.mockResolvedValue([
      hijo("x", "Ajeno", { escuelaId: "otra" }),
      hijo("a", "Ana"),
    ]);
    const r = await resolverHijoActivo(familia);
    expect(r?.activoId).toBe("a");
    expect(r?.hijos.map((h) => h.id)).toEqual(["a"]);
  });

  it("no se puede elegir (ni por cookie) un hijo de otra escuela", async () => {
    m.listarHijos.mockResolvedValue([hijo("x", "Ajeno", { escuelaId: "otra" }), hijo("a", "Ana")]);
    expect((await resolverHijoActivo(familia, "x"))?.activoId).toBe("a");
  });

  it("si todos son de otra escuela devuelve null en vez de lanzar", async () => {
    m.listarHijos.mockResolvedValue([hijo("x", "Ajeno", { escuelaId: "otra" })]);
    await expect(resolverHijoActivo(familia, "x")).resolves.toBeNull();
  });
});
