import { beforeEach, describe, expect, it, vi } from "vitest";

const listarHijos = vi.fn();
const obtenerJugador = vi.fn();
const listarEvaluaciones = vi.fn();
const asistencias = vi.fn();
const estadisticas = vi.fn();
const logros = vi.fn();
const objetivos = vi.fn();
const comentarios = vi.fn();
const categoriasDelDt = vi.fn();

vi.mock("@/repositories/jugador.repository", () => ({ listarHijos, obtenerJugador }));
vi.mock("@/repositories/evaluacion.repository", () => ({
  listarEvaluacionesJugador: listarEvaluaciones,
}));
vi.mock("@/repositories/escuela.repository", () => ({
  obtenerEscuela: vi.fn().mockResolvedValue({ nombre: "Escuela", logoUrl: null }),
}));
vi.mock("@/repositories/informe.repository", () => ({
  asistenciasEnRango: asistencias,
  estadisticasEnRango: estadisticas,
  logrosEnRango: logros,
  objetivosDelJugador: objetivos,
  comentariosVisiblesEnRango: comentarios,
}));
vi.mock("@/services/dt-scope", () => ({ categoriasDelDt }));
vi.mock("@/services/jugador.service", () => ({ fotoCartaUrl: () => null }));
vi.mock("@/lib/mappers/player-card", () => ({
  aPlayerCardData: (_j: unknown, stats: { ovr: number }) => ({ ovr: stats.ovr }),
}));

const { obtenerInforme } = await import("@/services/informe.service");

const familia = { userId: "u1", rol: "JUGADOR", escuelaId: "esc1" } as const;
const escuela = { userId: "u2", rol: "ESCUELA_ADMIN", escuelaId: "esc1" } as const;
const dt = { userId: "u3", rol: "DT", escuelaId: "esc1" } as const;

const jugador = {
  id: "j1",
  nombre: "Ana",
  apellido: "Prueba",
  posicion: "MED",
  categoriaId: "cat1",
  categoria: { id: "cat1", nombre: "Sub-12" },
};

function evaluacion(fecha: string, sprint: number, ovr: number) {
  const stats = { rit: ovr, tir: ovr, pas: ovr, reg: ovr, def: ovr, fis: ovr, men: ovr };
  return {
    fecha: new Date(fecha),
    sprint30mSeg: sprint,
    saltoVerticalCm: 30,
    agilidadIllinoisSeg: 18,
    resistenciaYoyoNivel: 10,
    controlBalon: 5,
    pase: 5,
    tiro: 5,
    regate: 5,
    actitud: 5,
    concentracion: 5,
    trabajoEquipo: 5,
    resiliencia: 5,
    observacionesPrivadas: "Nota interna de la evaluación",
    statsCalculados: { ...stats, ovr, nivel: "BRONCE" },
  };
}

const rango = { desde: "2026-04-01", hasta: "2026-10-31" };

beforeEach(() => {
  vi.clearAllMocks();
  listarHijos.mockResolvedValue([{ id: "j1", escuelaId: "esc1", nombre: "Ana", apellido: "P" }]);
  obtenerJugador.mockResolvedValue(jugador);
  categoriasDelDt.mockResolvedValue({ escuelaId: "esc1", categoriaIds: ["cat1"] });
  listarEvaluaciones.mockResolvedValue([
    evaluacion("2026-03-10T15:00:00Z", 5.4, 60),
    evaluacion("2026-09-10T15:00:00Z", 5.1, 66),
  ]);
  asistencias.mockResolvedValue([]);
  estadisticas.mockResolvedValue([]);
  logros.mockResolvedValue([]);
  objetivos.mockResolvedValue([]);
  comentarios.mockResolvedValue([]);
});

describe("quién puede ver el informe", () => {
  it("la familia solo ve a sus hijos", async () => {
    await expect(obtenerInforme(familia, "ajeno", rango)).rejects.toThrow("no encontrado");
    expect(obtenerJugador).not.toHaveBeenCalled();
    expect(listarEvaluaciones).not.toHaveBeenCalled();
  });

  it("el DT solo ve a los de sus categorías", async () => {
    categoriasDelDt.mockResolvedValue({ escuelaId: "esc1", categoriaIds: ["otra"] });
    await expect(obtenerInforme(dt, "j1", rango)).rejects.toThrow("no encontrado");
    expect(listarEvaluaciones).not.toHaveBeenCalled();
  });

  it("la escuela busca siempre dentro de la suya", async () => {
    obtenerJugador.mockResolvedValue(null);
    await expect(obtenerInforme(escuela, "j1", rango)).rejects.toThrow("no encontrado");
    expect(obtenerJugador).toHaveBeenCalledWith("esc1", "j1");
  });

  it("un jugador eliminado no tiene informe", async () => {
    obtenerJugador.mockResolvedValue({ ...jugador, estado: "ELIMINADO" });
    await expect(obtenerInforme(escuela, "j1", rango)).rejects.toThrow("no encontrado");
    expect(listarEvaluaciones).not.toHaveBeenCalled();
  });

  it("el super admin no tiene acceso", async () => {
    const admin = { userId: "a", rol: "SUPER_ADMIN", escuelaId: null } as const;
    await expect(obtenerInforme(admin, "j1", rango)).rejects.toThrow();
    expect(obtenerJugador).not.toHaveBeenCalled();
  });
});

describe("contenido del informe", () => {
  it("compara al jugador consigo mismo entre las dos evaluaciones", async () => {
    const informe = await obtenerInforme(familia, "j1", rango);
    expect(informe.cartaInicio?.dia).toBe("2026-03-10");
    expect(informe.cartaFin?.dia).toBe("2026-09-10");
    expect(informe.carta[0]).toMatchObject({ etiqueta: "OVR", antes: 60, ahora: 66, mejoro: true });
    expect(informe.fisicas[0]).toMatchObject({ antes: 5.4, ahora: 5.1, mejoro: true });
  });

  it("dice qué sumaron los logros y avisa si las dos cartas usaron otras reglas", async () => {
    const tabla = (max: number) => ({ min: 4, max, inverso: true });
    const reglas = (max: number) => ({
      posicion: "MED",
      rangos: {
        sprint30mSeg: tabla(max),
        saltoVerticalCm: tabla(max),
        agilidadIllinoisSeg: tabla(max),
        resistenciaYoyoNivel: tabla(max),
      },
      pesoMenEnOvr: 0.1,
      topeBonus: 3,
      umbrales: { plata: 65, oro: 75, heroe: 85 },
    });
    const con = (e: ReturnType<typeof evaluacion>, extra: object) => ({
      ...e,
      statsCalculados: { ...e.statsCalculados, versionFormula: "v1.1", bonusAplicado: 0, ...extra },
    });
    listarEvaluaciones.mockResolvedValue([
      con(evaluacion("2026-03-10T15:00:00Z", 5.4, 60), { reglas: reglas(7), bonusDetalle: [] }),
      con(evaluacion("2026-09-10T15:00:00Z", 5.1, 66), {
        reglas: reglas(6),
        bonusAplicado: 2,
        bonusDetalle: [{ stat: "PAS", valor: 2, sumado: 2, logro: "Goleador" }],
      }),
    ]);
    const informe = await obtenerInforme(familia, "j1", rango);
    expect(informe.cartaInicio?.bonus).toBeNull();
    expect(informe.cartaFin?.bonus).toBe("+2 en PAS");
    expect(informe.cambiosDeReglas).toEqual(["la tabla de las pruebas físicas"]);
  });

  it("nunca incluye las notas internas de la evaluación", async () => {
    const informe = await obtenerInforme(familia, "j1", rango);
    expect(JSON.stringify(informe)).not.toContain("Nota interna");
  });

  it("cuenta el rango por días de la escuela, con el último incluido", async () => {
    await obtenerInforme(familia, "j1", rango);
    expect(asistencias).toHaveBeenCalledWith(
      "esc1",
      "j1",
      new Date("2026-04-01T05:00:00.000Z"),
      new Date("2026-11-01T05:00:00.000Z"),
    );
  });

  it("separa entrenamientos de partidos y suma goles", async () => {
    asistencias.mockResolvedValue([
      { eventoId: "e1", presente: true, justificado: false, evento: { tipo: "ENTRENAMIENTO" } },
      { eventoId: "e2", presente: false, justificado: true, evento: { tipo: "ENTRENAMIENTO" } },
      { eventoId: "p1", presente: true, justificado: false, evento: { tipo: "PARTIDO" } },
      { eventoId: "x1", presente: false, justificado: true, evento: { tipo: "EVALUACION" } },
    ]);
    estadisticas.mockResolvedValue([
      { eventoId: "p1", goles: 2, asistencias: 0 },
      // Partido sin asistencia tomada: cuenta.
      { eventoId: "p2", goles: 1, asistencias: 1 },
    ]);
    const informe = await obtenerInforme(familia, "j1", rango);
    expect(informe.asistencia).toEqual({
      entrenamientos: { presentes: 1, total: 2 },
      partidos: { presentes: 1, total: 1 },
      justificadas: 1,
    });
    expect(informe.partidos).toEqual({ jugados: 2, goles: 3, asistencias: 1 });
  });

  it("no cuenta como jugado un partido al que faltó", async () => {
    asistencias.mockResolvedValue([
      { eventoId: "p1", presente: false, justificado: false, evento: { tipo: "PARTIDO" } },
    ]);
    estadisticas.mockResolvedValue([{ eventoId: "p1", goles: 0, asistencias: 0 }]);
    const informe = await obtenerInforme(familia, "j1", rango);
    expect(informe.partidos.jugados).toBe(0);
  });

  it("no da por cumplido un objetivo alcanzado después de su fecha límite", async () => {
    // El puntaje era 60 en marzo y recién en septiembre llegó a 66.
    objetivos.mockResolvedValue([
      { stat: "OVR", valorMeta: 65, fechaLimite: new Date("2026-05-01T00:00:00Z"), estado: "ACTIVO" },
    ]);
    const informe = await obtenerInforme(familia, "j1", rango);
    expect(informe.objetivos).toEqual([]);
  });

  it("no muestra objetivos vencidos sin cumplir", async () => {
    objetivos.mockResolvedValue([
      { stat: "OVR", valorMeta: 90, fechaLimite: new Date("2026-05-01T00:00:00Z"), estado: "ACTIVO" },
      { stat: "OVR", valorMeta: 55, fechaLimite: new Date("2026-05-01T00:00:00Z"), estado: "ACTIVO" },
    ]);
    const informe = await obtenerInforme(familia, "j1", rango);
    expect(informe.objetivos).toEqual([
      { stat: "OVR", meta: 55, actual: 60, hasta: "2026-05-01", cumplido: true },
    ]);
  });

  it("arma la historia de la media y de cada prueba, una por día y hasta el cierre", async () => {
    listarEvaluaciones.mockResolvedValue([
      evaluacion("2026-03-10T15:00:00Z", 5.4, 60),
      evaluacion("2026-09-10T15:00:00Z", 5.3, 64),
      // Se repitió el mismo día: vale la última.
      evaluacion("2026-09-10T20:00:00Z", 5.1, 66),
      evaluacion("2026-12-01T15:00:00Z", 4.9, 70),
    ]);
    const informe = await obtenerInforme(familia, "j1", rango);
    expect(informe.evolucion).toEqual([
      { dia: "2026-03-10", ovr: 60 },
      { dia: "2026-09-10", ovr: 66 },
    ]);
    expect(informe.fisicas[0]).toMatchObject({ serie: [5.4, 5.1], menorEsMejor: true });
  });
});
