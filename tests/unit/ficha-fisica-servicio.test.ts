import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Estatura, peso y lesiones. Se mockea SOLO el cliente Prisma (y el alcance del
 * DT): repositorios y servicio corren de verdad, así se prueban roles, tenant,
 * consentimiento de salud y auditoría tal como se ejecutan.
 */
const { db } = vi.hoisted(() => {
  const vacio = () => vi.fn(async () => [] as unknown[]);
  const uno = () => vi.fn(async () => ({ count: 1 }));
  return {
    db: {
      jugador: {
        findFirst: vi.fn(async () => null as unknown),
        findMany: vacio(),
        updateMany: uno(),
      },
      medicionCorporal: {
        findMany: vacio(),
        create: vi.fn(async () => ({ id: "m1" })),
        deleteMany: uno(),
      },
      lesionJugador: {
        findMany: vacio(),
        findFirst: vi.fn(async () => null as unknown),
        create: vi.fn(async () => ({ id: "l1" })),
        updateMany: uno(),
        deleteMany: uno(),
      },
      auditLog: { create: vi.fn(async () => ({})) },
      user: {
        findUnique: vi.fn(async (_a: unknown) => ({ id: "u-fam", emailVerificado: true })),
      },
    },
  };
});

vi.mock("@/lib/db", () => ({ db }));
vi.mock("@/services/dt-scope", () => ({
  categoriasDelDt: vi.fn(async () => ({
    escuelaId: "esc1",
    entrenadorId: "dt1",
    categoriaIds: ["cat1"],
  })),
}));

import type { AuthContext } from "@/lib/auth/context";
import {
  ForbiddenError,
  NotFoundError,
  TenantMismatchError,
  ValidationError,
} from "@/lib/errors";
import {
  actualizarPieHabil,
  eliminarLesion,
  eliminarMedicion,
  obtenerFichaFisica,
  registrarLesion,
  registrarMedicion,
  registrarRegresoDeLesion,
} from "@/services/ficha-fisica.service";

const dt: AuthContext = { userId: "u-dt", rol: "DT", escuelaId: "esc1", entrenadorId: "dt1" };
const escuela: AuthContext = { userId: "u-esc", rol: "ESCUELA_ADMIN", escuelaId: "esc1" };
const familia: AuthContext = { userId: "u-fam", rol: "JUGADOR", escuelaId: "esc1" };
const sinSoporte: AuthContext = { userId: "u-sa", rol: "SUPER_ADMIN", escuelaId: null };
const soporte = (soloLectura: boolean, escuelaId = "esc1"): AuthContext => ({
  ...sinSoporte,
  soporte: { sesionId: "s1", escuelaId, soloLectura, motivo: "Pedido de la escuela" },
});

const jugador = (extra: Record<string, unknown> = {}) => ({
  id: "j1",
  escuelaId: "esc1",
  categoriaId: "cat1",
  nombre: "Lucas",
  apellido: "García",
  estado: "ACTIVO",
  pieHabil: "DERECHO",
  autorizaDatosSalud: true,
  saludDecididaPorFamiliaEn: new Date("2026-11-01T00:00:00.000Z"),
  vinculoPorConfirmarDesde: null,
  fechaNacimiento: new Date("2014-03-10T00:00:00.000Z"),
  padreUserId: "u-fam",
  cuentaUserId: null,
  categoria: { id: "cat1", nombre: "Sub-12" },
  stats: [],
  ...extra,
});

const medicion = {
  jugadorId: "j1",
  fecha: new Date("2026-12-01T00:00:00.000Z"),
  estaturaCm: 145,
  pesoKg: null,
};
const lesion = {
  jugadorId: "j1",
  zona: "TOBILLO" as const,
  descripcion: "Esguince",
  fechaInicio: new Date("2026-12-01T00:00:00.000Z"),
  fechaRegreso: null,
};

/** Todas las escrituras del módulo, para probar que un rechazo no toca nada. */
const escrituras = () => [
  db.medicionCorporal.create,
  db.medicionCorporal.deleteMany,
  db.lesionJugador.create,
  db.lesionJugador.updateMany,
  db.lesionJugador.deleteMany,
  db.jugador.updateMany,
  db.auditLog.create,
];
const nadaEscrito = () => {
  for (const m of escrituras()) expect(m).not.toHaveBeenCalled();
};

const todasLasEscrituras = (ctx: AuthContext) => [
  () => registrarMedicion(ctx, medicion),
  () => eliminarMedicion(ctx, "j1", "m1"),
  () => registrarLesion(ctx, lesion),
  () =>
    registrarRegresoDeLesion(ctx, {
      jugadorId: "j1",
      lesionId: "l1",
      fechaRegreso: new Date("2026-12-10T00:00:00.000Z"),
    }),
  () => eliminarLesion(ctx, "j1", "l1"),
];

const auditorias = () =>
  (db.auditLog.create.mock.calls as unknown as [{ data: Record<string, unknown> }][]).map(
    (c) => c[0].data,
  );

beforeEach(() => {
  vi.clearAllMocks();
  db.jugador.findFirst.mockResolvedValue(jugador());
  db.jugador.findMany.mockResolvedValue([jugador()]);
  db.lesionJugador.findFirst.mockResolvedValue({
    id: "l1",
    fechaInicio: lesion.fechaInicio,
    fechaRegreso: null,
  });
});

describe("quién puede", () => {
  it("el DT registra en sus categorías y queda auditado sin valores", async () => {
    await registrarMedicion(dt, medicion);
    expect(db.medicionCorporal.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        escuelaId: "esc1",
        jugadorId: "j1",
        estaturaCm: 145,
        registradaPorId: "u-dt",
      }),
    });
    expect(auditorias()).toEqual([
      expect.objectContaining({
        accion: "REGISTRAR_MEDICION",
        entidad: "Jugador",
        entidadId: "j1",
        escuelaId: "esc1",
      }),
    ]);
    expect(JSON.stringify(auditorias())).not.toContain("145");
  });

  it("cada escritura deja su entrada de auditoría", async () => {
    for (const escribir of todasLasEscrituras(escuela)) await escribir();
    expect(auditorias().map((a) => a.accion)).toEqual([
      "REGISTRAR_MEDICION",
      "ELIMINAR_MEDICION",
      "REGISTRAR_LESION",
      "REGISTRAR_REGRESO_LESION",
      "ELIMINAR_LESION",
    ]);
    expect(JSON.stringify(auditorias())).not.toContain("Esguince");
  });

  it("el DT no toca jugadores de otra categoría", async () => {
    db.jugador.findFirst.mockResolvedValue(jugador({ categoriaId: "otra" }));
    for (const escribir of todasLasEscrituras(dt)) {
      await expect(escribir()).rejects.toBeInstanceOf(NotFoundError);
    }
    await expect(obtenerFichaFisica(dt, "j1")).rejects.toBeInstanceOf(NotFoundError);
    nadaEscrito();
  });

  it("un jugador de otra escuela no existe: la búsqueda va acotada por tenant", async () => {
    db.jugador.findFirst.mockResolvedValue(null);
    await expect(registrarMedicion(escuela, medicion)).rejects.toBeInstanceOf(NotFoundError);
    expect(db.jugador.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "j1", escuelaId: "esc1" } }),
    );
    nadaEscrito();
  });

  it("un jugador eliminado no se lee ni se escribe", async () => {
    db.jugador.findFirst.mockResolvedValue(jugador({ estado: "ELIMINADO" }));
    await expect(registrarMedicion(escuela, medicion)).rejects.toBeInstanceOf(NotFoundError);
    await expect(obtenerFichaFisica(escuela, "j1")).rejects.toBeInstanceOf(NotFoundError);
    nadaEscrito();
  });

  it("la familia no toca el pie hábil ni escribe sobre un jugador ajeno", async () => {
    await expect(actualizarPieHabil(familia, "j1", "AMBOS")).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    db.jugador.findMany.mockResolvedValue([]);
    for (const escribir of todasLasEscrituras(familia)) {
      await expect(escribir()).rejects.toBeInstanceOf(TenantMismatchError);
    }
    nadaEscrito();
  });

  it("la familia lee a su hijo y a ningún otro", async () => {
    await expect(obtenerFichaFisica(familia, "j1")).resolves.toMatchObject({ jugadorId: "j1" });
    await expect(obtenerFichaFisica(familia, "ajeno")).rejects.toBeInstanceOf(
      TenantMismatchError,
    );
    // Leer lo propio no genera auditoría.
    expect(db.auditLog.create).not.toHaveBeenCalled();
  });

});

describe("sesión de soporte del Súper Admin", () => {
  it("sin sesión no lee ni escribe", async () => {
    await expect(obtenerFichaFisica(sinSoporte, "j1")).rejects.toBeInstanceOf(ForbiddenError);
    for (const escribir of todasLasEscrituras(sinSoporte)) {
      await expect(escribir()).rejects.toBeInstanceOf(ForbiddenError);
    }
    nadaEscrito();
  });

  it("en solo lectura lee (auditado) pero no escribe", async () => {
    for (const escribir of todasLasEscrituras(soporte(true))) {
      await expect(escribir()).rejects.toBeInstanceOf(ForbiddenError);
    }
    await expect(actualizarPieHabil(soporte(true), "j1", "AMBOS")).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    nadaEscrito();
    await obtenerFichaFisica(soporte(true), "j1");
    expect(auditorias().map((a) => a.accion)).toEqual(["LEER_SALUD_JUGADOR"]);
  });

  it("habilitada, escribe y audita el motivo de la sesión", async () => {
    await registrarMedicion(soporte(false), medicion);
    expect(auditorias()[0]).toMatchObject({
      actorRol: "SUPER_ADMIN",
      motivo: "Pedido de la escuela",
    });
  });

  it("sin motivo no escribe", async () => {
    const ctx = soporte(false);
    ctx.soporte!.motivo = "  ";
    await expect(registrarMedicion(ctx, medicion)).rejects.toBeInstanceOf(ValidationError);
    nadaEscrito();
  });
});

describe("consentimiento de datos de salud", () => {
  beforeEach(() => {
    db.jugador.findFirst.mockResolvedValue(jugador({ autorizaDatosSalud: false }));
  });

  it("sin autorización no se guarda ni se borra nada", async () => {
    for (const escribir of todasLasEscrituras(escuela)) {
      await expect(escribir()).rejects.toThrow("La familia no ha autorizado");
    }
    nadaEscrito();
  });

  it("lo que registró la escuela sin decisión de la familia tampoco vale", async () => {
    db.jugador.findFirst.mockResolvedValue(jugador({ saludDecididaPorFamiliaEn: null }));
    for (const escribir of todasLasEscrituras(escuela)) {
      await expect(escribir()).rejects.toThrow("La familia no ha autorizado");
    }
    await expect(obtenerFichaFisica(dt, "j1")).resolves.toMatchObject({
      saludAutorizada: false,
      mediciones: [],
    });
    expect(db.medicionCorporal.findMany).not.toHaveBeenCalled();
    nadaEscrito();
  });

  it("sin autorización no se muestra nada, aunque haya datos guardados", async () => {
    const ficha = await obtenerFichaFisica(dt, "j1");
    expect(ficha).toMatchObject({
      saludAutorizada: false,
      // El pie hábil no es dato de salud.
      pieHabil: "DERECHO",
      estatura: null,
      peso: null,
      mediciones: [],
      lesiones: { activas: [], pasadas: [] },
    });
    // Ni siquiera se consultan.
    expect(db.medicionCorporal.findMany).not.toHaveBeenCalled();
    expect(db.lesionJugador.findMany).not.toHaveBeenCalled();
  });

  it("el pie hábil se puede cambiar igual", async () => {
    await actualizarPieHabil(dt, "j1", "AMBOS");
    expect(db.jugador.updateMany).toHaveBeenCalledWith({
      where: { id: "j1", escuelaId: "esc1" },
      data: { pieHabil: "AMBOS" },
    });
    expect(auditorias()[0]).toMatchObject({ accion: "EDITAR_PIE_HABIL" });
  });
});

describe("lectura", () => {
  beforeEach(() => {
    db.medicionCorporal.findMany.mockResolvedValue([
      { id: "m2", fecha: new Date("2026-12-01T00:00:00.000Z"), estaturaCm: 145, pesoKg: 38 },
      { id: "m1", fecha: new Date("2026-01-01T00:00:00.000Z"), estaturaCm: 139, pesoKg: null },
    ]);
    db.lesionJugador.findMany.mockResolvedValue([
      {
        id: "l1",
        zona: "TOBILLO",
        descripcion: "Esguince",
        fechaInicio: new Date("2026-12-01T00:00:00.000Z"),
        fechaRegreso: null,
      },
    ]);
  });

  it("arma el resumen y acota las consultas por escuela y jugador", async () => {
    const ficha = await obtenerFichaFisica(dt, "j1");
    expect(ficha.estatura).toMatchObject({ actual: 145, cambio: 6 });
    expect(ficha.peso).toMatchObject({ actual: 38, cambio: null });
    expect(ficha.mediciones.map((m) => m.id)).toEqual(["m2", "m1"]);
    expect(ficha.lesiones.activas).toHaveLength(1);
    for (const consulta of [db.medicionCorporal.findMany, db.lesionJugador.findMany]) {
      expect(consulta).toHaveBeenCalledWith(
        expect.objectContaining({ where: { escuelaId: "esc1", jugadorId: "j1" } }),
      );
    }
    // La vista del DT es incidental: no se audita cada apertura.
    expect(db.auditLog.create).not.toHaveBeenCalled();
  });

  it("la lectura de la escuela queda auditada", async () => {
    await obtenerFichaFisica(escuela, "j1");
    expect(auditorias().map((a) => a.accion)).toEqual(["LEER_SALUD_JUGADOR"]);
  });
});

describe("reglas de las fechas y correcciones", () => {
  it("nada puede ser anterior al nacimiento", async () => {
    const antes = new Date("2014-03-09T00:00:00.000Z");
    await expect(registrarMedicion(dt, { ...medicion, fecha: antes })).rejects.toThrow(
      "anterior al nacimiento",
    );
    await expect(registrarLesion(dt, { ...lesion, fechaInicio: antes })).rejects.toThrow(
      "anterior al nacimiento",
    );
    nadaEscrito();
  });

  it("una sola medición por día", async () => {
    db.medicionCorporal.create.mockRejectedValueOnce(
      Object.assign(new Error("unique"), { code: "P2002" }),
    );
    await expect(registrarMedicion(dt, medicion)).rejects.toThrow("Ya hay una medición");
    expect(db.auditLog.create).not.toHaveBeenCalled();
  });

  it("el regreso no puede ser anterior al inicio de esa lesión", async () => {
    await expect(
      registrarRegresoDeLesion(dt, {
        jugadorId: "j1",
        lesionId: "l1",
        fechaRegreso: new Date("2026-11-30T00:00:00.000Z"),
      }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(db.lesionJugador.updateMany).not.toHaveBeenCalled();
  });

  it("borrar algo que no es de ese jugador no existe y no se audita", async () => {
    db.medicionCorporal.deleteMany.mockResolvedValueOnce({ count: 0 });
    await expect(eliminarMedicion(dt, "j1", "de-otro")).rejects.toBeInstanceOf(NotFoundError);
    expect(db.medicionCorporal.deleteMany).toHaveBeenCalledWith({
      where: { id: "de-otro", escuelaId: "esc1", jugadorId: "j1" },
    });
    expect(db.auditLog.create).not.toHaveBeenCalled();
  });
});
