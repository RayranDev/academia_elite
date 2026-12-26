import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthContext } from "@/lib/auth/context";
import {
  PASOS,
  resumirRecorridos,
  siguientePaso,
  type PasosHechos,
  type Recorrido,
} from "@/lib/primeros-pasos";

const { obtenerEscuela, marcarPrimeraCartaVista, repo } = vi.hoisted(() => ({
  obtenerEscuela: vi.fn(),
  marcarPrimeraCartaVista: vi.fn(async () => undefined),
  repo: {
    hayListaPasada: vi.fn(),
    hayDatosBasicos: vi.fn(),
    escuelasCreadasDesde: vi.fn(),
    primerasFechasPorEscuela: vi.fn(),
  },
}));
vi.mock("@/repositories/escuela.repository", () => ({ obtenerEscuela, marcarPrimeraCartaVista }));
vi.mock("@/repositories/primeros-pasos.repository", () => repo);

import {
  medirPrimerosPasos,
  obtenerPrimerosPasos,
  registrarCartaVista,
} from "@/services/primeros-pasos.service";

const ctx = (rol: AuthContext["rol"], escuelaId: string | null = "esc1") =>
  ({ userId: "u1", rol, escuelaId }) as AuthContext;
const hasta = (n: number) =>
  Object.fromEntries(PASOS.map((p, i) => [p, i < n])) as PasosHechos;
const dia = (n: number) => new Date(Date.UTC(2027, 0, 1 + n));

beforeEach(() => vi.clearAllMocks());

describe("el próximo paso", () => {
  it("es el primero sin hacer, aunque haya otros hechos después", () => {
    expect(siguientePaso(hasta(0))).toBe("CATEGORIA");
    expect(siguientePaso({ ...hasta(6), LISTA: false })).toBe("LISTA");
    expect(siguientePaso(hasta(6))).toBeNull();
  });
});

describe("el resumen de las escuelas nuevas", () => {
  const recorrido = (n: number, ultimo: Date | null = null): Recorrido => ({
    creadaEn: dia(0),
    hechos: hasta(n),
    fechas: [null, ultimo],
  });

  it("separa a tiempo, más tarde, en curso y trabadas", () => {
    const completas = [recorrido(6, dia(7)), recorrido(6, new Date(dia(7).getTime() + 1))];
    expect(resumirRecorridos(completas, dia(30).getTime())).toMatchObject({
      total: 2,
      enMeta: 1,
      despues: 1,
      enCurso: 0,
      trabadas: 0,
    });
    const abiertas = [recorrido(2), recorrido(4)];
    expect(resumirRecorridos(abiertas, dia(3).getTime())).toMatchObject({ enCurso: 2, trabadas: 0 });
    const r = resumirRecorridos(abiertas, dia(8).getTime());
    expect(r).toMatchObject({ enCurso: 0, trabadas: 2 });
    expect(r.pendientes).toMatchObject({ JUGADORES: 1, EVALUACION: 1, FAMILIA: 0 });
  });
});

describe("la guía de la escuela", () => {
  it("dice qué falta en una escuela recién creada", async () => {
    obtenerEscuela.mockResolvedValue({ primeraCartaVistaEn: null });
    repo.hayListaPasada.mockResolvedValue(false);
    repo.hayDatosBasicos.mockResolvedValue({
      categoria: true,
      entrenador: false,
      jugador: false,
      evaluacion: false,
    });
    const hechos = await obtenerPrimerosPasos(ctx("ESCUELA_ADMIN"));
    expect(hechos).toEqual(hasta(1));
  });

  it("desaparece al completarse y no vuelve a consultar lo ya supuesto", async () => {
    obtenerEscuela.mockResolvedValue({ primeraCartaVistaEn: dia(3) });
    repo.hayListaPasada.mockResolvedValue(true);
    expect(await obtenerPrimerosPasos(ctx("ESCUELA_ADMIN"))).toBeNull();
    expect(repo.hayDatosBasicos).not.toHaveBeenCalled();
  });

  it("es solo de la dirección", async () => {
    await expect(obtenerPrimerosPasos(ctx("DT"))).rejects.toThrow();
    await expect(obtenerPrimerosPasos(ctx("JUGADOR"))).rejects.toThrow();
  });
});

describe("la carta vista", () => {
  it("la registra solo una familia, y en su escuela", async () => {
    await registrarCartaVista(ctx("JUGADOR"));
    expect(marcarPrimeraCartaVista).toHaveBeenCalledExactlyOnceWith("esc1");
    await expect(registrarCartaVista(ctx("ESCUELA_ADMIN"))).rejects.toThrow();
    expect(marcarPrimeraCartaVista).toHaveBeenCalledTimes(1);
  });
});

describe("la medición", () => {
  it("es solo del súper admin y devuelve conteos, sin nombres ni ids", async () => {
    await expect(medirPrimerosPasos(ctx("ESCUELA_ADMIN"))).rejects.toThrow();

    const hace = (d: number) => new Date(Date.now() - d * 24 * 60 * 60 * 1000);
    repo.escuelasCreadasDesde.mockResolvedValue([
      { id: "completa", createdAt: hace(20), primeraCartaVistaEn: hace(15) },
      { id: "vacia", createdAt: hace(20), primeraCartaVistaEn: null },
    ]);
    repo.primerasFechasPorEscuela.mockResolvedValue({
      categorias: new Set(["completa"]),
      entrenadores: new Map([["completa", hace(19)]]),
      jugadores: new Map([["completa", hace(19)]]),
      listas: new Map([["completa", hace(16)]]),
      evaluaciones: new Map([["completa", hace(16)]]),
    });
    const r = await medirPrimerosPasos(ctx("SUPER_ADMIN", null));
    expect(r).toMatchObject({ total: 2, enMeta: 1, trabadas: 1 });
    expect(r.pendientes.CATEGORIA).toBe(1);
    expect(JSON.stringify(r)).not.toMatch(/completa|vacia/);
  });

  it("sin escuelas nuevas no consulta nada más", async () => {
    repo.escuelasCreadasDesde.mockResolvedValue([]);
    expect((await medirPrimerosPasos(ctx("SUPER_ADMIN", null))).total).toBe(0);
    expect(repo.primerasFechasPorEscuela).not.toHaveBeenCalled();
  });
});
