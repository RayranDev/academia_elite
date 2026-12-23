/**
 * El estado «Caducado» de un anuncio se decide en el servidor: calculado en el
 * componente, el reloj del navegador podía dar otro resultado al hidratar.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { AuthContext } from "@/lib/auth/context";

const m = vi.hoisted(() => ({ findMany: vi.fn(async (): Promise<unknown> => []) }));
vi.mock("@/lib/db", () => ({ db: { anuncio: { findMany: m.findMany } } }));

import { listarAnuncios } from "@/services/mensaje.service";

const ctx = { userId: "u1", rol: "ESCUELA_ADMIN", escuelaId: "e1" } as AuthContext;
const vence = new Date("2026-08-13T04:59:59.999Z"); // fin del 12 de agosto en Colombia
const anuncio = (caducaEn: Date | null) => ({
  id: "a1",
  categoriaId: null,
  autorId: null,
  autorRol: "ESCUELA_ADMIN",
  titulo: "Aviso",
  cuerpo: "Texto",
  visibleJugador: true,
  fijado: false,
  caducaEn,
  createdAt: new Date("2026-08-01T12:00:00Z"),
});

describe("anuncios vencidos", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const caducadoA = async (ahora: string, caducaEn: Date | null) => {
    vi.setSystemTime(new Date(ahora));
    m.findMany.mockResolvedValue([anuncio(caducaEn)]);
    return (await listarAnuncios(ctx))[0].caducado;
  };

  it("sigue vigente durante todo su último día en Colombia", async () => {
    expect(await caducadoA("2026-08-13T04:30:00Z", vence)).toBe(false);
  });

  it("caduca al empezar el día siguiente", async () => {
    expect(await caducadoA("2026-08-13T05:00:00Z", vence)).toBe(true);
  });

  it("sin vencimiento no caduca", async () => {
    expect(await caducadoA("2030-01-01T00:00:00Z", null)).toBe(false);
  });
});
