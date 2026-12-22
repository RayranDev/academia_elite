import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Borrado del historial de salud de un menor, a pedido de la familia: solo el
 * Súper Admin, con sesión de soporte que permita escribir y motivo. La base es un
 * doble en memoria que respeta los `where`.
 */
const { db, datos } = vi.hoisted(() => {
  type Fila = Record<string, unknown>;
  const datos = {
    jugadores: [] as Fila[],
    mediciones: [] as Fila[],
    lesiones: [] as Fila[],
    audit: [] as Fila[],
  };
  const cumple = (fila: Fila, where: Fila) =>
    Object.entries(where).every(([k, v]) => fila[k] === v);
  const tabla = (filas: () => Fila[]) => ({
    findFirst: vi.fn(async ({ where }: { where: Fila }) => {
      const f = filas().find((x) => cumple(x, where));
      return f ? { ...f } : null;
    }),
    updateMany: vi.fn(async ({ where, data }: { where: Fila; data: Fila }) => {
      const afectadas = filas().filter((x) => cumple(x, where));
      afectadas.forEach((x) => Object.assign(x, data));
      return { count: afectadas.length };
    }),
    deleteMany: vi.fn(async ({ where }: { where: Fila }) => {
      const afectadas = filas().filter((x) => cumple(x, where));
      for (const f of afectadas) filas().splice(filas().indexOf(f), 1);
      return { count: afectadas.length };
    }),
  });
  const db = {
    jugador: tabla(() => datos.jugadores),
    medicionCorporal: tabla(() => datos.mediciones),
    lesionJugador: tabla(() => datos.lesiones),
    auditLog: {
      create: vi.fn(async ({ data }: { data: Fila }) => {
        datos.audit.push(data);
        return data;
      }),
    },
    // Transacción interactiva: si algo falla, todo vuelve a como estaba.
    $transaction: vi.fn(async (trabajo: (tx: unknown) => Promise<unknown>) => {
      const listas = Object.values(datos);
      const copia = listas.map((filas) => filas.map((f) => ({ ...f })));
      try {
        return await trabajo(db);
      } catch (e) {
        listas.forEach((filas, i) => filas.splice(0, filas.length, ...copia[i]));
        throw e;
      }
    }),
  };
  return { db, datos };
});

vi.mock("@/lib/db", () => ({ db }));

import type { AuthContext } from "@/lib/auth/context";
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/lib/errors";
import {
  eliminarHistorialDesdeFormData,
  eliminarHistorialSchema,
} from "@/lib/validators/ficha-fisica";
import { eliminarHistorialDeSalud } from "@/services/salud-borrado.service";

const soporte = (extra: Partial<NonNullable<AuthContext["soporte"]>> = {}): AuthContext => ({
  userId: "u-sa",
  rol: "SUPER_ADMIN",
  escuelaId: null,
  soporte: { sesionId: "s1", escuelaId: "esc1", soloLectura: false, motivo: "x", ...extra },
});

const MOTIVO = "La familia pidió borrar el historial";

beforeEach(() => {
  vi.clearAllMocks();
  datos.audit.length = 0;
  const jugador = {
    escuelaId: "esc1",
    autorizaDatosSalud: true,
    eps: "Sura",
    rh: "O+",
    alergias: "Penicilina",
    condicionesMedicas: "Asma",
    aptoMedicoVence: new Date("2027-01-31"),
    contactoEmergenciaNombre: "Rosa Pérez",
    contactoEmergenciaTelefono: "3001234567",
    pieHabil: "DERECHO",
  };
  datos.jugadores.splice(0, datos.jugadores.length, { ...jugador, id: "j1" }, { ...jugador, id: "j2" });
  datos.mediciones.splice(
    0,
    datos.mediciones.length,
    { id: "m1", jugadorId: "j1", escuelaId: "esc1", pesoKg: 40 },
    { id: "m2", jugadorId: "j2", escuelaId: "esc1", pesoKg: 41 },
  );
  datos.lesiones.splice(
    0,
    datos.lesiones.length,
    { id: "l1", jugadorId: "j1", escuelaId: "esc1", descripcion: "Esguince" },
    { id: "l2", jugadorId: "j2", escuelaId: "esc1", descripcion: "Golpe" },
  );
});

const borrar = (ctx: AuthContext, motivo = MOTIVO) => eliminarHistorialDeSalud(ctx, "j1", motivo);

const intacto = () => {
  expect(datos.jugadores[0].alergias).toBe("Penicilina");
  expect(datos.mediciones).toHaveLength(2);
  expect(datos.lesiones).toHaveLength(2);
  expect(datos.audit).toEqual([]);
};

describe("borrar el historial de salud", () => {
  it("borra ficha médica, medidas y lesiones de ese jugador, y solo eso", async () => {
    await borrar(soporte());
    expect(datos.jugadores[0]).toMatchObject({
      eps: null,
      rh: null,
      alergias: null,
      condicionesMedicas: null,
      aptoMedicoVence: null,
      // No son historial de salud.
      contactoEmergenciaNombre: "Rosa Pérez",
      contactoEmergenciaTelefono: "3001234567",
      pieHabil: "DERECHO",
      autorizaDatosSalud: true,
    });
    expect(datos.jugadores[1].alergias).toBe("Penicilina");
    expect(datos.mediciones.map((m) => m.id)).toEqual(["m2"]);
    expect(datos.lesiones.map((l) => l.id)).toEqual(["l2"]);
  });

  it("deja rastro con el motivo y sin contenido de salud", async () => {
    await borrar(soporte());
    expect(datos.audit).toEqual([
      expect.objectContaining({
        accion: "ELIMINAR_HISTORIAL_SALUD",
        actorRol: "SUPER_ADMIN",
        entidadId: "j1",
        escuelaId: "esc1",
        motivo: MOTIVO,
      }),
    ]);
    expect(JSON.stringify(datos.audit)).not.toMatch(/Penicilina|Asma|Sura|Esguince/);
  });

  it("si no puede dejar rastro, no borra nada", async () => {
    db.auditLog.create.mockRejectedValueOnce(new Error("sin base"));
    await expect(borrar(soporte())).rejects.toThrow("sin base");
    intacto();
  });

  it("borra también lo oculto por falta de autorización", async () => {
    datos.jugadores[0].autorizaDatosSalud = false;
    await borrar(soporte());
    expect(datos.jugadores[0].alergias).toBeNull();
  });

  it("nadie más que el Súper Admin, ni la escuela ni la familia", async () => {
    for (const rol of ["ESCUELA_ADMIN", "DT", "JUGADOR"] as const) {
      await expect(borrar({ userId: "u", rol, escuelaId: "esc1" })).rejects.toBeInstanceOf(
        ForbiddenError,
      );
    }
    intacto();
  });

  it("exige una sesión de soporte de ESA escuela, con escritura habilitada", async () => {
    await expect(
      borrar({ userId: "u-sa", rol: "SUPER_ADMIN", escuelaId: null }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    // La búsqueda va acotada a la escuela de la sesión: el jugador de otra escuela
    // ni siquiera se carga, y la respuesta es la misma que si no existiera.
    await expect(borrar(soporte({ escuelaId: "esc2" }))).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(borrar(soporte({ soloLectura: true }))).rejects.toThrow("solo lectura");
    intacto();
  });

  it("exige motivo", async () => {
    await expect(borrar(soporte(), "   ")).rejects.toBeInstanceOf(ValidationError);
    intacto();
  });

  it("de un jugador que no existe no dice nada más", async () => {
    await expect(eliminarHistorialDeSalud(soporte(), "nadie", MOTIVO)).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});

describe("el formulario exige confirmar", () => {
  const leer = (campos: Record<string, string>) => {
    const fd = new FormData();
    for (const [k, v] of Object.entries(campos)) fd.set(k, v);
    return eliminarHistorialSchema.safeParse(eliminarHistorialDesdeFormData(fd));
  };
  const base = { jugadorId: "j1", motivo: MOTIVO, confirmado: "on" };

  it("con motivo y confirmación explícita", () => {
    expect(leer(base).success).toBe(true);
  });

  it("sin la casilla, sin motivo o con HTML, no", () => {
    expect(leer({ jugadorId: "j1", motivo: MOTIVO }).success).toBe(false);
    expect(leer({ ...base, motivo: "a" }).success).toBe(false);
    expect(leer({ ...base, motivo: "<script>x</script>" }).success).toBe(false);
  });
});
