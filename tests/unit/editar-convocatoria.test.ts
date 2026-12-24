/**
 * Sumar o quitar convocados de un evento ya creado: hasta cuándo se puede, quién
 * entra, qué se protege y a qué familias se avisa.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => {
  const consulta = () => vi.fn(async (..._args: unknown[]): Promise<unknown> => []);
  return {
    categoriasDelDt: vi.fn(),
    eventoFindFirst: consulta(),
    eventoUpdateMany: consulta(),
    jugadorFindMany: consulta(),
    convocadoFindMany: consulta(),
    convocadoDeleteMany: consulta(),
    convocadoCreateMany: consulta(),
    asistenciaFindMany: consulta(),
    estadisticaFindMany: consulta(),
    notificar: consulta(),
  };
});
vi.mock("@/lib/db", () => {
  const db = {
    evento: { findFirst: m.eventoFindFirst, updateMany: m.eventoUpdateMany },
    jugador: { findMany: m.jugadorFindMany },
    jugadorConvocado: {
      findMany: m.convocadoFindMany,
      deleteMany: m.convocadoDeleteMany,
      createMany: m.convocadoCreateMany,
    },
    asistencia: { findMany: m.asistenciaFindMany },
    estadisticaPartido: { findMany: m.estadisticaFindMany },
    $transaction: async (fn: (tx: unknown) => unknown) => fn(db),
  };
  return { db };
});
vi.mock("@/services/dt-scope", () => ({ categoriasDelDt: m.categoriasDelDt }));
vi.mock("@/services/notificacion.service", () => ({ notificar: m.notificar }));

import type { AuthContext } from "@/lib/auth/context";
import { EventoCanceladoError, NotFoundError, ValidationError } from "@/lib/errors";
import {
  avisoFueraDeConvocatoria,
  convocatoriaEditable,
  mensajeConvocatoriaGuardada,
} from "@/lib/eventos/convocatoria";
import { editarConvocatoriaSchema } from "@/lib/validators/evento";
import { editarConvocatoriaDt } from "@/services/evento.service";

const dt: AuthContext = { userId: "u-dt", rol: "DT", escuelaId: "e1" };
const manana = new Date(Date.now() + 86_400_000);
const evento = {
  id: "ev1",
  escuelaId: "e1",
  categoriaId: "c1",
  tipo: "PARTIDO",
  titulo: "Fecha 3",
  cancelado: false,
  inicio: manana,
  fin: manana,
  convocados: [
    { jugadorId: "ana", jugador: { nombre: "Ana", apellido: "Ruiz" } },
    { jugadorId: "leo", jugador: { nombre: "Leo", apellido: "Paz" } },
  ],
  asistencias: [],
  estadisticas: [],
};
const familias: Record<string, object> = {
  ana: { nombre: "Ana", apellido: "Ruiz", padreUserId: "f-ana", cuentaUserId: null, vinculoPorConfirmarDesde: null },
  leo: { nombre: "Leo", apellido: "Paz", padreUserId: "f-leo", cuentaUserId: null, vinculoPorConfirmarDesde: null },
  sol: { nombre: "Sol", apellido: "Gil", padreUserId: "f-sol", cuentaUserId: null, vinculoPorConfirmarDesde: null },
  // Vínculo sin confirmar: esa cuenta todavía no puede recibir nada del jugador.
  tom: { nombre: "Tom", apellido: "Rey", padreUserId: "f-tom", cuentaUserId: null, vinculoPorConfirmarDesde: new Date() },
};
let activos: string[];

const editar = (agregar: string[], quitar: string[]) =>
  editarConvocatoriaDt(dt, { eventoId: "ev1", agregar, quitar });
const avisos = () =>
  m.notificar.mock.calls.map(([cuentas, a]) => ({
    cuentas,
    ...(a as { titulo: string; cuerpo: string; url: string }),
  }));
const sinEscrituras = () => {
  expect(m.convocadoDeleteMany).not.toHaveBeenCalled();
  expect(m.convocadoCreateMany).not.toHaveBeenCalled();
  expect(m.notificar).not.toHaveBeenCalled();
};

beforeEach(() => {
  vi.clearAllMocks();
  activos = ["ana", "leo", "sol", "tom"];
  m.categoriasDelDt.mockResolvedValue({ escuelaId: "e1", categoriaIds: ["c1"], entrenadorId: "t1" });
  m.eventoFindFirst.mockResolvedValue(evento);
  m.eventoUpdateMany.mockResolvedValue({ count: 1 });
  m.convocadoFindMany.mockResolvedValue([{ jugadorId: "ana" }, { jugadorId: "leo" }]);
  m.asistenciaFindMany.mockResolvedValue([]);
  m.estadisticaFindMany.mockResolvedValue([]);
  m.jugadorFindMany.mockImplementation(async (args) => {
    const { where } = args as { where: { id: { in: string[] }; estado?: string } };
    const ids = where.id.in.filter((id) => !where.estado || activos.includes(id));
    return ids.map((id) => ({ id, ...familias[id] }));
  });
});

describe("hasta cuándo se puede editar", () => {
  const base = {
    tipo: "PARTIDO" as const,
    cancelado: false,
    periodo: "NO_INICIADO" as const,
    sesionIniciadaAt: null,
    sesionCerradaAt: null,
    inicio: new Date("2026-12-26T15:00:00Z"),
  };
  const antes = new Date("2026-12-26T14:59:00Z");

  it("antes de la hora de inicio, en partidos y entrenamientos", () => {
    expect(convocatoriaEditable(base, antes)).toBe(true);
    expect(convocatoriaEditable({ ...base, tipo: "ENTRENAMIENTO" }, antes)).toBe(true);
  });

  it.each([
    ["cancelado", { cancelado: true }],
    ["sesión abierta", { sesionIniciadaAt: antes }],
    ["sesión cerrada", { sesionCerradaAt: antes }],
    ["en juego", { periodo: "PRIMER_TIEMPO" as const }],
    ["evaluación", { tipo: "EVALUACION" as const }],
  ])("no con: %s", (_caso, cambio) => {
    expect(convocatoriaEditable({ ...base, ...cambio }, antes)).toBe(false);
  });

  it("no desde la hora de inicio en punto", () => {
    expect(convocatoriaEditable(base, base.inicio)).toBe(false);
  });

  it("la misma regla viaja en la escritura, dentro de la escuela", async () => {
    await editar(["sol"], []);
    expect((m.eventoUpdateMany.mock.calls[0]![0] as { where: object }).where).toEqual({
      id: "ev1",
      escuelaId: "e1",
      cancelado: false,
      periodo: "NO_INICIADO",
      sesionIniciadaAt: null,
      sesionCerradaAt: null,
      inicio: { gt: expect.any(Date) },
    });
  });

  it("si empezó mientras el entrenador elegía, no cambia nada ni avisa", async () => {
    m.eventoUpdateMany.mockResolvedValue({ count: 0 });
    await expect(editar(["sol"], ["ana"])).rejects.toThrow("antes de que empiece");
    sinEscrituras();
  });
});

describe("quién entra y quién sale", () => {
  it("toca solo a quienes cambian: los demás conservan su respuesta", async () => {
    const r = await editar(["sol"], ["ana"]);
    expect(r).toEqual({ agregados: 1, quitados: 1, sinAviso: [] });
    expect(m.convocadoDeleteMany).toHaveBeenCalledExactlyOnceWith({
      where: { eventoId: "ev1", jugadorId: { in: ["ana"] } },
    });
    expect(m.convocadoCreateMany).toHaveBeenCalledExactlyOnceWith({
      data: [{ eventoId: "ev1", jugadorId: "sol" }],
      skipDuplicates: true,
    });
  });

  it("agregar a quien ya estaba no reinicia su respuesta ni repite el aviso", async () => {
    expect(await editar(["ana"], [])).toEqual({ agregados: 0, quitados: 0, sinAviso: [] });
    sinEscrituras();
  });

  it("un jugador de otra categoría, de otra escuela o inactivo no entra", async () => {
    activos = ["ana", "leo"];
    await expect(editar(["sol"], ["ana"])).rejects.toBeInstanceOf(ValidationError);
    expect((m.jugadorFindMany.mock.calls[0]![0] as { where: object }).where).toEqual({
      id: { in: ["sol"] },
      escuelaId: "e1",
      categoriaId: "c1",
      estado: "ACTIVO",
    });
    sinEscrituras();
  });

  it.each([
    ["asistencia", m.asistenciaFindMany],
    ["estadística", m.estadisticaFindMany],
  ])("con %s guardada no se quita a nadie, y dice a quién", async (_caso, consulta) => {
    consulta.mockResolvedValue([{ jugadorId: "ana" }]);
    await expect(editar(["sol"], ["ana", "leo"])).rejects.toThrow("No se puede quitar a Ana Ruiz");
    sinEscrituras();
  });

  it("no deja la convocatoria vacía, pero sí cambiarla entera", async () => {
    await expect(editar([], ["ana", "leo"])).rejects.toThrow("al menos un convocado");
    sinEscrituras();
    await expect(editar(["sol"], ["ana", "leo"])).resolves.toMatchObject({ quitados: 2 });
  });
});

describe("permisos", () => {
  it("un evento de otra categoría o de otra escuela no existe para el entrenador", async () => {
    m.eventoFindFirst.mockResolvedValue({ ...evento, categoriaId: "ajena" });
    await expect(editar(["sol"], [])).rejects.toBeInstanceOf(NotFoundError);
    m.eventoFindFirst.mockResolvedValue(null);
    await expect(editar(["sol"], [])).rejects.toBeInstanceOf(NotFoundError);
    expect(m.eventoUpdateMany).not.toHaveBeenCalled();
  });

  it("ni uno cancelado, ni uno sin convocatoria", async () => {
    m.eventoFindFirst.mockResolvedValue({ ...evento, cancelado: true });
    await expect(editar(["sol"], [])).rejects.toBeInstanceOf(EventoCanceladoError);
    m.eventoFindFirst.mockResolvedValue({ ...evento, tipo: "EVALUACION" });
    await expect(editar(["sol"], [])).rejects.toBeInstanceOf(ValidationError);
    expect(m.eventoUpdateMany).not.toHaveBeenCalled();
  });
});

describe("avisos", () => {
  it("cada familia recibe el suyo, con el nombre de su jugador", async () => {
    await editar(["sol"], ["ana"]);
    expect(avisos()).toEqual([
      expect.objectContaining({
        cuentas: ["f-sol"],
        titulo: "Nueva convocatoria",
        cuerpo: expect.stringContaining("Sol está en la convocatoria"),
        url: "/jugador/eventos/ev1",
      }),
      expect.objectContaining({
        cuentas: ["f-ana"],
        titulo: "Cambio en la convocatoria",
        cuerpo: expect.stringContaining("Ana no estará"),
        url: "/jugador/calendario",
      }),
    ]);
  });

  it("sin familia confirmada no avisa a esa cuenta y se lo dice al entrenador", async () => {
    expect(await editar(["tom"], [])).toEqual({ agregados: 1, quitados: 0, sinAviso: ["Tom Rey"] });
    expect(m.notificar).not.toHaveBeenCalled();
  });

  it("a quien sale se le habla con cuidado", () => {
    const { titulo, cuerpo } = avisoFueraDeConvocatoria("Ana", "Fecha 3");
    expect(`${titulo} ${cuerpo}`).not.toMatch(/quitad|eliminad|excluid|descartad|retirad/i);
  });
});

describe("mensaje al entrenador", () => {
  it.each([
    [{ agregados: 1, quitados: 0, sinAviso: [] }, "Convocatoria actualizada: entró 1 jugador. Avisamos a su familia."],
    [{ agregados: 1, quitados: 2, sinAviso: [] }, "Convocatoria actualizada: entró 1 jugador y salieron 2 jugadores. Avisamos a sus familias."],
    [{ agregados: 1, quitados: 0, sinAviso: ["Tom Rey"] }, "Convocatoria actualizada: entró 1 jugador. Sin familia con cuenta: Tom Rey. Avísale directamente."],
    [{ agregados: 2, quitados: 0, sinAviso: ["Tom Rey"] }, "Convocatoria actualizada: entraron 2 jugadores. Avisamos a las familias que tienen cuenta. Sin familia con cuenta: Tom Rey. Avísale directamente."],
    [{ agregados: 0, quitados: 0, sinAviso: [] }, "La convocatoria ya estaba así: no hubo cambios."],
  ])("%o", (r, texto) => {
    expect(mensajeConvocatoriaGuardada(r)).toBe(texto);
  });
});

describe("validación del formulario", () => {
  it("rechaza un envío sin cambios o contradictorio", () => {
    const ok = (agregar: string[], quitar: string[]) =>
      editarConvocatoriaSchema.safeParse({ eventoId: "ev1", agregar, quitar }).success;
    expect(ok(["a"], ["b"])).toBe(true);
    expect(ok([], [])).toBe(false);
    expect(ok(["a"], ["a"])).toBe(false);
  });
});
