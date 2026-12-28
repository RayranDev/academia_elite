/**
 * La carga por Excel acepta el pie hábil (opcional, al final). Un archivo de una
 * plantilla anterior, sin esa columna, sigue sirviendo.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({ filas: vi.fn(), crear: vi.fn() }));

vi.mock("@/lib/xlsx", async (original) => ({
  ...(await original<typeof import("@/lib/xlsx")>()),
  parseXlsx: m.filas,
}));
vi.mock("@/repositories/jugador.repository", () => ({
  crearJugadores: m.crear,
  jugadoresParaDuplicados: vi.fn(async () => []),
}));
vi.mock("@/repositories/categoria.repository", () => ({
  listarCategorias: vi.fn(async () => [{ id: "c1", nombre: "Sub-12" }]),
}));
vi.mock("@/repositories/escuela.repository", () => ({
  obtenerEscuela: vi.fn(async () => ({ id: "esc1", nombre: "Escuela", slug: "escuela" })),
}));
vi.mock("@/services/audit.service", () => ({ registrarAuditoria: vi.fn() }));

import { importarJugadores } from "@/services/importacion.service";

const ctx = { userId: "u1", rol: "ESCUELA_ADMIN" as const, escuelaId: "esc1" };
const CABECERAS = [
  "nombre", "apellido", "fechaNacimiento", "posicion", "dorsal", "categoria", "genero", "pieHabil",
];
const fila = (nombre: string, pie?: string) => [
  nombre, "García", "2014-03-15", "DEL", "9", "Sub-12", "M", ...(pie === undefined ? [] : [pie]),
];

beforeEach(() => {
  m.filas.mockReset();
  m.crear.mockReset();
});

describe("importarJugadores: pie hábil", () => {
  it("lo guarda sin distinguir mayúsculas y lo deja vacío si no se declara", async () => {
    m.filas.mockResolvedValue([CABECERAS, fila("Lucas", "izquierdo"), fila("Mateo", "")]);
    await importarJugadores(ctx, Buffer.from(""));
    const [, jugadores] = m.crear.mock.calls[0];
    expect(jugadores.map((j: { pieHabil: string | null }) => j.pieHabil)).toEqual(["IZQUIERDO", null]);
  });

  it("un valor desconocido es un error de esa fila, no se adivina", async () => {
    m.filas.mockResolvedValue([CABECERAS, fila("Lucas", "zurdo")]);
    const res = await importarJugadores(ctx, Buffer.from(""));
    expect(res.errores).toEqual([
      { fila: 2, mensaje: "Pie hábil: escribe DERECHO, IZQUIERDO o AMBOS." },
    ]);
    expect(m.crear).not.toHaveBeenCalled();
  });

  it("acepta un archivo de la plantilla anterior, sin la columna", async () => {
    m.filas.mockResolvedValue([CABECERAS.slice(0, 7), fila("Lucas")]);
    const res = await importarJugadores(ctx, Buffer.from(""));
    expect(res.creados).toBe(1);
  });
});
