import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Alta completa de jugador. Se mockea SOLO el cliente Prisma (y el alcance del
 * DT): los repositorios y el servicio corren de verdad, así los tests cubren la
 * orquestación real —roles, tenant, transacción, cuenta de familia, auditoría—
 * y no un doble.
 */
const { db } = vi.hoisted(() => {
  const db = {
    categoria: { count: vi.fn(async () => 1) },
    user: {
      findUnique: vi.fn(async () => null as { id: string } | null),
      findFirst: vi.fn(
        async () =>
          null as { id: string; nombre: string; activo: boolean; emailVerificado?: boolean } | null,
      ),
      create: vi.fn(async () => ({ id: "fam1" })),
      update: vi.fn(async () => ({ id: "famExistente" })),
      // Dirección de la escuela, a quien se avisa del vínculo por confirmar.
      findMany: vi.fn(async () => [{ id: "adm1", rol: "ESCUELA_ADMIN" }, { id: "dt9", rol: "DT" }]),
    },
    notificacion: { createMany: vi.fn(async () => ({ count: 1 })) },
    tokenAuth: { updateMany: vi.fn(async () => ({ count: 1 })) },
    jugador: {
      create: vi.fn(async () => ({ id: "jug1", codigoJugador: "ABC123" })),
      findMany: vi.fn(async () => [] as { id: string }[]),
      updateMany: vi.fn(async () => ({ count: 0 })),
    },
    auditLog: { create: vi.fn(async () => ({})) },
    $transaction: vi.fn(async (fn: (tx: unknown) => unknown) => fn(db)),
  };
  return { db };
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
import { ForbiddenError, ValidationError } from "@/lib/errors";
import { crearJugadorCompleto } from "@/services/alta-jugador.service";
import { altaJugadorSchema, altaJugadorDesdeFormData } from "@/lib/validators/alta-jugador";

const dt: AuthContext = { userId: "u-dt", rol: "DT", escuelaId: "esc1", entrenadorId: "dt1" };
const escuela: AuthContext = { userId: "u-esc", rol: "ESCUELA_ADMIN", escuelaId: "esc1" };
const soporte = (soloLectura: boolean): AuthContext => ({
  userId: "u-sa",
  rol: "SUPER_ADMIN",
  escuelaId: null,
  soporte: { sesionId: "s1", escuelaId: "esc1", soloLectura, motivo: "Alta asistida" },
});
const familia: AuthContext = { userId: "u-fam", rol: "JUGADOR", escuelaId: "esc1" };

function alta(campos: Record<string, string> = {}) {
  const fd = new FormData();
  const base = {
    nombre: "Lucas",
    apellido: "García",
    fechaNacimiento: "2014-03-10",
    posicion: "DEL",
    categoriaId: "cat1",
  };
  for (const [k, v] of Object.entries({ ...base, ...campos })) fd.append(k, v);
  const r = altaJugadorSchema.safeParse(altaJugadorDesdeFormData(fd));
  if (!r.success) throw new Error(JSON.stringify(r.error.issues));
  return r.data;
}

const ACUDIENTE = {
  acudienteNombre: "Rosa Pérez",
  acudienteEmail: "rosa@correo.com",
  acudienteAutoriza: "on",
};

const SALUD = {
  eps: "Sura",
  alergias: "Penicilina",
  numeroDocumento: "1023456789",
  contactoEmergenciaNombre: "Rosa Pérez",
  autorizaDatosSalud: "on",
};

interface ArgCrear {
  data: Record<string, unknown>;
}
const argDe = (mock: { mock: { calls: unknown[][] } }, n = 0) =>
  mock.mock.calls[n]?.[0] as unknown as ArgCrear;

beforeEach(() => {
  vi.clearAllMocks();
  db.categoria.count.mockResolvedValue(1);
  db.user.findUnique.mockResolvedValue(null);
  db.user.findFirst.mockResolvedValue(null);
});

/** El entrenador de la sesión (lo lee por id) y, aparte, si el correo ya existe. */
const COACH = { id: "u-dt", email: "dt@demo.app", nombre: "Mateo Entrenador" };
function conEntrenador(correoYaExiste: { id: string } | null = null) {
  db.user.findUnique.mockImplementation((async (args: { where: { id?: string } }) =>
    args.where.id ? COACH : correoYaExiste) as never);
}

describe("crearJugadorCompleto: permisos y tenant", () => {
  it("la familia no puede dar de alta", async () => {
    await expect(crearJugadorCompleto(familia, alta())).rejects.toBeInstanceOf(ForbiddenError);
    expect(db.jugador.create).not.toHaveBeenCalled();
  });

  it("el DT solo crea en sus categorías", async () => {
    await expect(crearJugadorCompleto(dt, alta({ categoriaId: "otra" }))).rejects.toThrow(
      "Esa categoría no está entre las tuyas.",
    );
    expect(db.jugador.create).not.toHaveBeenCalled();
  });

  it("la escuela solo crea en categorías de su escuela", async () => {
    db.categoria.count.mockResolvedValue(0);
    await expect(crearJugadorCompleto(escuela, alta())).rejects.toThrow(
      "Esa categoría no pertenece a la escuela.",
    );
    // La consulta de categorías va acotada por tenant.
    expect(db.categoria.count).toHaveBeenCalledWith({
      where: { escuelaId: "esc1", id: { in: ["cat1"] } },
    });
  });

  it("el Súper Admin sin sesión de soporte no escribe", async () => {
    const sinSesion: AuthContext = { userId: "u-sa", rol: "SUPER_ADMIN", escuelaId: null };
    await expect(crearJugadorCompleto(sinSesion, alta())).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("el Súper Admin con la sesión en solo lectura no escribe", async () => {
    await expect(crearJugadorCompleto(soporte(true), alta())).rejects.toBeInstanceOf(ForbiddenError);
    expect(db.jugador.create).not.toHaveBeenCalled();
  });

  it("el Súper Admin con sesión habilitada escribe en la escuela de la sesión y audita el motivo", async () => {
    await crearJugadorCompleto(soporte(false), alta());
    expect(argDe(db.jugador.create).data).toMatchObject({ escuelaId: "esc1" });
    const auditoria = argDe(db.auditLog.create).data;
    expect(auditoria).toMatchObject({ actorRol: "SUPER_ADMIN", accion: "CREAR_JUGADOR" });
    expect(String(auditoria.motivo)).toContain("Alta asistida");
  });
});

describe("crearJugadorCompleto: alta atómica", () => {
  it("crea el jugador ACTIVO, con código de vinculación, en una transacción", async () => {
    const r = await crearJugadorCompleto(escuela, alta());
    expect(db.$transaction).toHaveBeenCalledTimes(1);
    expect(argDe(db.jugador.create).data).toMatchObject({
      escuelaId: "esc1",
      estado: "ACTIVO",
      categoriaId: "cat1",
      nombre: "Lucas",
      padreUserId: null,
      cuentaUserId: null,
    });
    expect(r).toMatchObject({
      jugadorId: "jug1",
      nombreCompleto: "Lucas García",
      codigoJugador: "ABC123",
      fichaCargada: false,
      familia: null,
    });
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it("si falla el alta del jugador se propaga el error y no se audita nada", async () => {
    db.jugador.create.mockRejectedValueOnce(new Error("boom"));
    await expect(crearJugadorCompleto(escuela, alta(ACUDIENTE))).rejects.toThrow("boom");
    expect(db.auditLog.create).not.toHaveBeenCalled();
  });
});

describe("crearJugadorCompleto: la ficha no lleva datos de salud", () => {
  it.each([
    ["la escuela", escuela],
    ["el DT", dt],
  ])("%s no puede cargarlos ni autorizar, aunque el envío lo pida", async (_quien, ctx) => {
    await crearJugadorCompleto(ctx, alta(SALUD));
    const data = argDe(db.jugador.create).data;
    for (const campo of ["eps", "alergias", "autorizaDatosSalud", "autorizacionDatosSaludEn"]) {
      expect(data).not.toHaveProperty(campo);
    }
    expect(data).toMatchObject({ contactoEmergenciaNombre: "Rosa Pérez" });
  });

  it("la escuela guarda el documento; el DT no", async () => {
    await crearJugadorCompleto(escuela, alta(SALUD));
    await crearJugadorCompleto(dt, alta(SALUD));
    expect(argDe(db.jugador.create, 0).data).toMatchObject({ numeroDocumento: "1023456789" });
    expect(argDe(db.jugador.create, 1).data).toMatchObject({ numeroDocumento: null });
  });
});

describe("crearJugadorCompleto: acudiente", () => {
  it("crea la cuenta de familia con contraseña temporal, que no se guarda en claro", async () => {
    const r = await crearJugadorCompleto(escuela, alta(ACUDIENTE));

    const user = argDe(db.user.create).data;
    expect(user).toMatchObject({
      escuelaId: "esc1",
      email: "rosa@correo.com",
      nombre: "Rosa Pérez",
      rol: "JUGADOR",
    });
    expect(r.familia).toMatchObject({ tipo: "CREADA", email: "rosa@correo.com" });
    if (r.familia?.tipo !== "CREADA") return;
    expect(r.familia.passwordTemporal.length).toBeGreaterThanOrEqual(12);
    // Se guarda el hash, nunca la contraseña.
    expect(user.passwordHash).not.toBe(r.familia.passwordTemporal);
    expect(String(user.passwordHash)).toMatch(/^\$2[aby]\$/);

    expect(argDe(db.jugador.create).data).toMatchObject({
      padreUserId: "fam1",
      cuentaUserId: "fam1",
    });
  });

  it("audita el alta y la cuenta, sin contraseña ni datos sensibles en el log", async () => {
    const r = await crearJugadorCompleto(escuela, alta({ ...ACUDIENTE, ...SALUD }));
    const llamadas = db.auditLog.create.mock.calls as unknown as unknown[][];
    const acciones = llamadas.map((c) => (c[0] as ArgCrear).data.accion);
    expect(acciones).toEqual(["CREAR_JUGADOR", "CREAR_CUENTA_FAMILIA"]);
    const log = JSON.stringify(llamadas);
    if (r.familia?.tipo === "CREADA") expect(log).not.toContain(r.familia.passwordTemporal);
    for (const valor of ["Sura", "Penicilina", "1023456789"]) expect(log).not.toContain(valor);
  });

  it("si ya existe la familia en la escuela (hermanos) vincula sin crear otra cuenta", async () => {
    const existente = {
      id: "famExistente",
      nombre: "Rosa Pérez",
      activo: true,
      emailVerificado: true,
    };
    // Dentro de la transacción se re-verifica la misma cuenta.
    db.user.findFirst.mockResolvedValueOnce(existente).mockResolvedValueOnce(existente);
    const r = await crearJugadorCompleto(escuela, alta(ACUDIENTE));
    expect(db.user.create).not.toHaveBeenCalled();
    expect(argDe(db.jugador.create).data).toMatchObject({
      padreUserId: "famExistente",
      cuentaUserId: null,
    });
    expect(r.familia).toEqual({
      tipo: "VINCULADA",
      email: "rosa@correo.com",
      nombre: "Rosa Pérez",
    });
    // Correo verificado: la cuenta es de quien dice; no se le toca nada.
    expect(db.user.update).not.toHaveBeenCalled();
    expect(db.tokenAuth.updateMany).not.toHaveBeenCalled();
    expect(db.jugador.updateMany).not.toHaveBeenCalled();
  });

  it("no vincula con una cuenta desactivada (p. ej. de un vínculo rechazado)", async () => {
    db.user.findFirst.mockResolvedValueOnce({ id: "f", nombre: "Rosa Pérez", activo: false });
    await expect(crearJugadorCompleto(escuela, alta(ACUDIENTE))).rejects.toThrow("desactivada");
    expect(db.jugador.create).not.toHaveBeenCalled();
  });

  it("un correo de otra escuela se rechaza sin revelar de quién es", async () => {
    db.user.findUnique.mockResolvedValue({ id: "ajena" });
    await expect(crearJugadorCompleto(escuela, alta(ACUDIENTE))).rejects.toThrow(
      "Ya existe una cuenta con ese correo.",
    );
    expect(db.jugador.create).not.toHaveBeenCalled();
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it.each([
    ["una familia de su escuela", { id: "f", nombre: "Rosa Pérez", activo: true }],
    ["una familia desactivada", { id: "f", nombre: "Rosa Pérez", activo: false }],
    ["una cuenta de otra escuela o rol", null],
  ])(
    "el entrenador no vincula %s: lo hace la administración, sin decir de quién es",
    async (_n, familiaDeLaEscuela) => {
      db.user.findFirst.mockResolvedValue(familiaDeLaEscuela);
      conEntrenador({ id: "existe" });
      await expect(crearJugadorCompleto(dt, alta(ACUDIENTE))).rejects.toThrow(
        "Ya existe una cuenta con ese correo. El alta de este jugador la debe hacer la administración de tu escuela.",
      );
      expect(db.jugador.create).not.toHaveBeenCalled();
      expect(db.user.create).not.toHaveBeenCalled();
      // Ni siquiera consulta la familia: no hay nombre que filtrar.
      expect(db.user.findFirst).not.toHaveBeenCalled();
    },
  );

  it("el entrenador sí crea la cuenta de un correo nuevo", async () => {
    conEntrenador();
    const r = await crearJugadorCompleto(dt, alta(ACUDIENTE));
    expect(r.familia?.tipo).toBe("CREADA");
  });

  it("la plataforma en soporte habilitado sí vincula una familia existente", async () => {
    const existente = {
      id: "famExistente",
      nombre: "Rosa Pérez",
      activo: true,
      emailVerificado: true,
    };
    db.user.findFirst.mockResolvedValueOnce(existente).mockResolvedValueOnce(existente);
    const r = await crearJugadorCompleto(soporte(false), alta(ACUDIENTE));
    expect(r.familia?.tipo).toBe("VINCULADA");
  });

  it("la búsqueda de la familia existente va acotada por escuela y rol", async () => {
    await crearJugadorCompleto(escuela, alta(ACUDIENTE));
    expect(db.user.findFirst).toHaveBeenCalledWith({
      where: { escuelaId: "esc1", email: "rosa@correo.com", rol: "JUGADOR" },
      select: { id: true, nombre: true, activo: true },
    });
  });

  it("una carrera por el mismo correo (restricción única) se informa como error de dominio", async () => {
    db.$transaction.mockRejectedValueOnce(Object.assign(new Error("unique"), { code: "P2002" }));
    await expect(crearJugadorCompleto(escuela, alta(ACUDIENTE))).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it("sin acudiente no se crea ninguna cuenta", async () => {
    await crearJugadorCompleto(escuela, alta());
    expect(db.user.create).not.toHaveBeenCalled();
    expect(db.user.findFirst).not.toHaveBeenCalled();
  });
});

/**
 * Con el correo sin verificar no se sabe quién tiene la contraseña (quien creó la
 * cuenta la vio): al sumarle un hijo se anula y se entrega una temporal nueva.
 */
/**
 * El alta del entrenador no da acceso: el vínculo de la cuenta que crea queda por
 * confirmar y lo decide la dirección. La de la escuela (o la plataforma en soporte)
 * sigue como siempre.
 */
describe("crearJugadorCompleto: vínculo por confirmar en el alta del entrenador", () => {
  it("el entrenador deja el vínculo por confirmar: solo acudiente, nunca cuenta propia", async () => {
    conEntrenador();
    const r = await crearJugadorCompleto(dt, alta(ACUDIENTE));
    expect(argDe(db.jugador.create).data).toMatchObject({
      padreUserId: "fam1",
      cuentaUserId: null,
      vinculoPorConfirmarDesde: expect.any(Date),
      vinculoInscritoPorId: "u-dt",
    });
    expect(r.familia).toMatchObject({ tipo: "CREADA", vinculoPorConfirmar: true });
  });

  it("avisa a la dirección (y a nadie más) en la misma transacción, con el nombre de quien inscribió", async () => {
    conEntrenador();
    await crearJugadorCompleto(dt, alta(ACUDIENTE));
    const avisos = argDe(db.notificacion.createMany).data as unknown as {
      userId: string;
      cuerpo: string;
      url: string;
    }[];
    expect(avisos.map((a) => a.userId)).toEqual(["adm1"]);
    expect(avisos[0].url).toBe("/escuela/jugadores");
    expect(avisos[0].cuerpo).toContain("Mateo Entrenador");
    // Sin datos de salud ni de contacto de la familia en el aviso.
    expect(avisos[0].cuerpo).not.toContain("rosa@correo.com");
  });

  it("el rastro del alta dice que el vínculo quedó por confirmar", async () => {
    conEntrenador();
    await crearJugadorCompleto(dt, alta(ACUDIENTE));
    const creacion = (db.auditLog.create.mock.calls as unknown as ArgCrear[][])
      .map((c) => c[0].data)
      .find((d) => d.accion === "CREAR_JUGADOR");
    expect(creacion?.motivo).toContain("vinculo=por confirmar");
  });

  it("la escuela da de alta como siempre: la cuenta es acudiente y cuenta propia, sin confirmación", async () => {
    const r = await crearJugadorCompleto(escuela, alta(ACUDIENTE));
    const data = argDe(db.jugador.create).data;
    expect(data).toMatchObject({ padreUserId: "fam1", cuentaUserId: "fam1" });
    expect(data).not.toHaveProperty("vinculoPorConfirmarDesde");
    expect(data).not.toHaveProperty("vinculoInscritoPorId");
    expect(db.notificacion.createMany).not.toHaveBeenCalled();
    expect(r.familia).toMatchObject({ tipo: "CREADA", vinculoPorConfirmar: false });
  });

  it("la plataforma en soporte tampoco pide confirmación", async () => {
    await crearJugadorCompleto(soporte(false), alta(ACUDIENTE));
    expect(argDe(db.jugador.create).data).not.toHaveProperty("vinculoPorConfirmarDesde");
  });

  it("sin acudiente el entrenador no crea ninguna cuenta ni vínculo", async () => {
    conEntrenador();
    await crearJugadorCompleto(dt, alta());
    expect(db.user.create).not.toHaveBeenCalled();
    expect(db.notificacion.createMany).not.toHaveBeenCalled();
  });

  it.each([
    "dt@demo.app",
    "DT@Demo.app",
    "dt+familia@demo.app",
    " dt+x@DEMO.app ",
  ])("el entrenador no puede inscribir con su propio correo (%s)", async (correo) => {
    conEntrenador();
    await expect(
      crearJugadorCompleto(dt, alta({ ...ACUDIENTE, acudienteEmail: correo })),
    ).rejects.toThrow("Ese correo no se puede usar para la familia. Escribe el correo del acudiente.");
    expect(db.user.create).not.toHaveBeenCalled();
    expect(db.jugador.create).not.toHaveBeenCalled();
  });

  it("también con las variantes de Gmail (puntos y googlemail.com)", async () => {
    db.user.findUnique.mockImplementation((async (args: { where: { id?: string } }) =>
      args.where.id ? { ...COACH, email: "mateo.dt@gmail.com" } : null) as never);
    await expect(
      crearJugadorCompleto(dt, alta({ ...ACUDIENTE, acudienteEmail: "mateodt+hijo@googlemail.com" })),
    ).rejects.toThrow("Ese correo no se puede usar para la familia");
    expect(db.jugador.create).not.toHaveBeenCalled();
  });

  it("el mensaje es el mismo para cualquier variante y no menciona al entrenador", async () => {
    conEntrenador();
    const mensajes = new Set<string>();
    for (const correo of ["dt@demo.app", "dt+a@demo.app"]) {
      await crearJugadorCompleto(dt, alta({ ...ACUDIENTE, acudienteEmail: correo })).catch((e) =>
        mensajes.add((e as Error).message),
      );
    }
    expect([...mensajes]).toHaveLength(1);
    expect([...mensajes][0]).not.toMatch(/entrenador|dt@/i);
  });

  it("la escuela no tiene esa restricción: puede usar cualquier correo del acudiente", async () => {
    const r = await crearJugadorCompleto(escuela, alta({ ...ACUDIENTE, acudienteEmail: "dt+x@demo.app" }));
    expect(r.familia?.tipo).toBe("CREADA");
  });
});

describe("vincular un hijo a una cuenta con el correo sin verificar", () => {
  const sinVerificar = {
    id: "famExistente",
    nombre: "Rosa Pérez",
    activo: true,
    emailVerificado: false,
  };
  const vincular = async (ctx: AuthContext) => {
    const r = await crearJugadorCompleto(ctx, alta(ACUDIENTE));
    if (r.familia?.tipo !== "VINCULADA") throw new Error("no vinculó");
    return r.familia;
  };
  const auditorias = () =>
    (db.auditLog.create.mock.calls as unknown as unknown[][]).map((c) => (c[0] as ArgCrear).data);

  beforeEach(() => db.user.findFirst.mockResolvedValue(sinVerificar));

  it.each([
    ["la escuela", escuela],
    ["la plataforma en soporte", soporte(false)],
  ])("%s: anula la anterior, cierra sesiones y códigos y entrega una temporal", async (_n, ctx) => {
    const familia = await vincular(ctx);
    expect(familia.passwordTemporal?.length).toBeGreaterThanOrEqual(12);

    const { where, data } = argDe(db.user.update) as unknown as {
      where: object;
      data: Record<string, unknown>;
    };
    expect(where).toEqual({ id: "famExistente" });
    expect(data).toEqual({
      passwordHash: expect.stringMatching(/^\$2[aby]\$/),
      debeCambiarClave: true,
      emailVerificado: false,
      emailVerificadoEn: null,
    });
    expect(data.passwordHash).not.toBe(familia.passwordTemporal);
    expect(db.tokenAuth.updateMany).toHaveBeenCalledWith({
      where: { userId: "famExistente", usadoEn: null },
      data: { usadoEn: expect.any(Date) },
    });

    const reinicio = auditorias().find((a) => a.accion === "RESET_PASSWORD_FAMILIA")!;
    expect(reinicio).toMatchObject({ actorId: ctx.userId, actorRol: ctx.rol, escuelaId: "esc1" });
    expect(String(reinicio.motivo)).toContain("correo sin verificar");
    expect(auditorias().map((a) => a.accion)).toContain("CREAR_JUGADOR");
    expect(JSON.stringify(auditorias())).not.toContain(familia.passwordTemporal);
  });

  it("vale lo que diga la cuenta dentro de la transacción", async () => {
    db.user.findFirst
      .mockResolvedValueOnce({ ...sinVerificar, emailVerificado: true })
      .mockResolvedValueOnce(sinVerificar);
    await expect(vincular(escuela)).resolves.toMatchObject({
      passwordTemporal: expect.any(String),
    });
  });

  const transaccion = () => {
    const tx = {
      user: { findFirst: vi.fn(async () => sinVerificar), update: vi.fn(async () => ({})) },
      tokenAuth: { updateMany: vi.fn(async () => ({ count: 0 })) },
      jugador: {
        create: vi.fn(async () => ({ id: "jug2", codigoJugador: "DEF456" })),
        findMany: vi.fn(async () => [] as { id: string }[]),
        updateMany: vi.fn(async () => ({ count: 0 })),
      },
      auditLog: { create: vi.fn(async () => ({})) },
    };
    db.$transaction.mockImplementationOnce(async (fn) => fn(tx));
    return tx;
  };

  it("se anula en la misma transacción que vincula, con su rastro", async () => {
    const tx = transaccion();
    await vincular(escuela);
    expect(tx.user.update).toHaveBeenCalled();
    expect(tx.tokenAuth.updateMany).toHaveBeenCalled();
    expect(tx.jugador.create).toHaveBeenCalled();
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ accion: "RESET_PASSWORD_FAMILIA", entidadId: "jug2" }),
    });
    expect(db.user.update).not.toHaveBeenCalled();
    expect(auditorias().map((a) => a.accion)).not.toContain("RESET_PASSWORD_FAMILIA");
  });

  it("las solicitudes pendientes de esa cuenta se descartan: no quedan para confirmar", async () => {
    const tx = transaccion();
    tx.jugador.findMany.mockResolvedValue([{ id: "ajeno" }]);
    tx.jugador.updateMany.mockResolvedValue({ count: 1 });

    await expect(vincular(escuela)).resolves.toMatchObject({ solicitudesDescartadas: 1 });

    const pendientes = {
      escuelaId: "esc1",
      padreUserId: "famExistente",
      vinculoPorConfirmarDesde: { not: null },
    };
    expect(tx.jugador.findMany).toHaveBeenCalledWith({ where: pendientes, select: { id: true } });
    expect(tx.jugador.updateMany).toHaveBeenCalledWith({
      where: { ...pendientes, id: { in: ["ajeno"] } },
      data: {
        padreUserId: null,
        vinculoPorConfirmarDesde: null,
        vinculoInscritoPorId: null,
        declaracionAcudienteEn: null,
        declaracionAcudienteVersion: null,
      },
    });
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ accion: "DESCARTAR_VINCULO", entidadId: "ajeno" }),
    });
  });
});
