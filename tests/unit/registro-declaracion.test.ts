/**
 * Quien registra o vincula a un menor declara ser su acudiente, y quien reclama un
 * jugador que YA existe queda «por confirmar» por la dirección de la escuela.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => {
  const tx = {
    codigoInvitacion: { findUnique: vi.fn(), update: vi.fn() },
    user: { create: vi.fn(), updateMany: vi.fn() },
    tokenAuth: { updateMany: vi.fn() },
    jugador: { findFirst: vi.fn(), create: vi.fn(), updateMany: vi.fn() },
    auditLog: { create: vi.fn() },
    notificacion: { createMany: vi.fn() },
  };
  return {
    tx,
    revertida: { valor: false },
    escuela: { buscarEscuelaPorSlugOCodigoRef: vi.fn(), emailExisteGlobal: vi.fn() },
    jugadores: { obtenerJugadorPorCodigo: vi.fn() },
    codigos: { obtenerCodigoPorValor: vi.fn() },
    personal: { listarPersonalDeJugador: vi.fn(), buscarCuentaPorCorreo: vi.fn() },
    verificar: vi.fn(async (clave: string, hash: string) => hash === `hash:${clave}`),
    tope: vi.fn(async () => ({ ok: true })),
  };
});

vi.mock("@/lib/db", () => ({
  db: {
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      try {
        return await fn(m.tx);
      } catch (e) {
        m.revertida.valor = true;
        throw e;
      }
    },
  },
}));
vi.mock("@/lib/auth/password", async (original) => ({
  ...(await original<typeof import("@/lib/auth/password")>()),
  hashPassword: async () => "hash",
  verifyPassword: m.verificar,
}));
vi.mock("@/repositories/escuela.repository", () => m.escuela);
vi.mock("@/repositories/jugador.repository", () => m.jugadores);
vi.mock("@/repositories/codigo.repository", () => m.codigos);
vi.mock("@/repositories/user.repository", () => m.personal);
vi.mock("@/lib/rate-limit", () => ({ rateLimit: m.tope }));

import { registroSchema, vincularHijoSchema } from "@/lib/validators/registro";
import { registrarConCodigo, registrarPadreYVincular } from "@/services/registro.service";
import { DECLARACION_ACUDIENTE_VERSION } from "@/lib/legal";
import { firmarPruebaDeClave, pruebaDeClaveValida } from "@/lib/auth/prueba-de-clave";

const registro = {
  codigo: "ABCD1234",
  padreNombre: "Marta Ruiz",
  padreEmail: "marta@familia.co",
  password: "ClaveSegura#1",
  confirmacion: "ClaveSegura#1",
  jugadorNombre: "Samuel",
  jugadorApellido: "Ruiz",
  fechaNacimiento: "2015-03-01",
  posicion: "DEL",
  declaraAcudiente: "on",
  aceptaTerminos: "on",
};
const vinculo = {
  codigoEscuela: "ESC-AAAAA",
  codigoJugador: "JUG123",
  padreNombre: "Marta Ruiz",
  padreEmail: "marta@familia.co",
  password: "ClaveSegura#1",
  confirmacion: "ClaveSegura#1",
  declaraAcudiente: "on",
  aceptaTerminos: "on",
};

beforeEach(() => {
  vi.clearAllMocks();
  m.revertida.valor = false;
  m.escuela.buscarEscuelaPorSlugOCodigoRef.mockResolvedValue({ id: "esc-1", activa: true });
  m.escuela.emailExisteGlobal.mockResolvedValue(false);
  m.jugadores.obtenerJugadorPorCodigo.mockResolvedValue({
    id: "jug-1",
    nombre: "Samuel",
    apellido: "Ruiz",
    categoriaId: "cat-1",
    padreUserId: null,
  });
  m.codigos.obtenerCodigoPorValor.mockResolvedValue({
    id: "cod-1",
    escuelaId: "esc-1",
    categoriaId: "cat-1",
    escuela: { activa: true },
    activo: true,
    usos: 0,
    usosMaximos: 5,
    expiraEn: new Date(Date.now() + 86_400_000),
  });
  m.personal.listarPersonalDeJugador.mockResolvedValue([
    { id: "admin-1", rol: "ESCUELA_ADMIN" },
    { id: "dt-1", rol: "DT" },
  ]);
  m.tx.codigoInvitacion.findUnique.mockResolvedValue({ usos: 0, usosMaximos: 5, activo: true });
  m.tx.user.create.mockResolvedValue({ id: "padre-nuevo" });
  m.tx.user.updateMany.mockResolvedValue({ count: 1 });
  m.personal.buscarCuentaPorCorreo.mockResolvedValue(null);
  m.tope.mockResolvedValue({ ok: true });
  vi.stubEnv("AUTH_SECRET", "secreto-de-prueba");
  m.tx.jugador.findFirst.mockResolvedValue({ padreUserId: null });
  m.tx.jugador.updateMany.mockResolvedValue({ count: 1 });
});

describe.each([
  ["registro con código", registroSchema, registro],
  ["vinculación a un hijo", vincularHijoSchema, vinculo],
])("%s: declaración de acudiente", (_nombre, schema, valido) => {
  it("acepta con la declaración y los términos", () => {
    expect(schema.safeParse(valido).success).toBe(true);
  });

  it.each(["declaraAcudiente", "aceptaTerminos"])("sin %s se rechaza", (campo) => {
    const sin: Record<string, unknown> = { ...valido };
    delete sin[campo];
    expect(schema.safeParse(sin).success).toBe(false);
    expect(schema.safeParse({ ...valido, [campo]: "off" }).success).toBe(false);
  });
});

describe("la declaración queda guardada con fecha y versión", () => {
  const conDeclaracion = {
    data: expect.objectContaining({
      declaracionAcudienteEn: expect.any(Date),
      declaracionAcudienteVersion: DECLARACION_ACUDIENTE_VERSION,
    }),
  };

  it("al registrar un hijo nuevo, que además queda confirmado", async () => {
    await registrarConCodigo(registroSchema.parse(registro));
    expect(m.tx.user.create).toHaveBeenCalledWith(conDeclaracion);
    const jugador = m.tx.jugador.create.mock.calls[0][0].data;
    expect(jugador.vinculoPorConfirmarDesde).toBeUndefined();
    expect(m.tx.notificacion.createMany).not.toHaveBeenCalled();
  });

  it("al vincular un hijo que ya existe", async () => {
    await registrarPadreYVincular(vincularHijoSchema.parse(vinculo));
    expect(m.tx.user.create).toHaveBeenCalledWith(conDeclaracion);
  });
});

describe("reclamar un jugador que ya existe", () => {
  const reclamar = () => registrarPadreYVincular(vincularHijoSchema.parse(vinculo));

  it("queda por confirmar, y solo si nadie más lo tomó", async () => {
    await reclamar();
    expect(m.tx.jugador.updateMany).toHaveBeenCalledWith({
      where: { id: "jug-1", escuelaId: "esc-1", padreUserId: null },
      data: {
        padreUserId: "padre-nuevo",
        vinculoPorConfirmarDesde: expect.any(Date),
        vinculoInscritoPorId: null,
      },
    });
  });

  it("deja rastro y avisa a la dirección, no al entrenador", async () => {
    await reclamar();
    expect(m.tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        accion: "SOLICITAR_VINCULO",
        actorId: "padre-nuevo",
        entidadId: "jug-1",
        escuelaId: "esc-1",
      }),
    });
    const avisos = m.tx.notificacion.createMany.mock.calls[0][0].data;
    expect(avisos.map((a: { userId: string }) => a.userId)).toEqual(["admin-1"]);
    expect(avisos[0]).toMatchObject({
      titulo: "Vínculo por confirmar",
      url: "/escuela/jugadores",
    });
  });

  it("si otra cuenta lo tomó en el medio, no queda ninguna cuenta", async () => {
    m.tx.jugador.updateMany.mockResolvedValue({ count: 0 });
    await expect(reclamar()).rejects.toThrow("ya tiene un padre/tutor");
    expect(m.revertida.valor).toBe(true);
    expect(m.tx.notificacion.createMany).not.toHaveBeenCalled();
  });
});

describe("volver a intentar tras un rechazo", () => {
  const YA_EXISTE = "Ya existe una cuenta con ese email.";
  const rechazada = {
    id: "fam-rechazada",
    escuelaId: "esc-1",
    rol: "JUGADOR",
    activo: false,
    desactivadaPorRechazoEn: new Date(),
    passwordHash: "hash:ClaveSegura#1",
  };
  const reclamar = () => registrarPadreYVincular(vincularHijoSchema.parse(vinculo));

  beforeEach(() => m.personal.buscarCuentaPorCorreo.mockResolvedValue(rechazada));

  it("mismo correo y contraseña: reusa la cuenta y deja otro vínculo por confirmar", async () => {
    await reclamar();
    expect(m.tx.user.create).not.toHaveBeenCalled();
    const { where, data } = m.tx.user.updateMany.mock.calls[0][0];
    expect(where).toEqual({
      id: "fam-rechazada",
      escuelaId: "esc-1",
      rol: "JUGADOR",
      activo: false,
      desactivadaPorRechazoEn: { not: null },
      // La contraseña que se leyó: si el dueño del correo la recuperó en el medio,
      // la escritura no coincide y no pisa la contraseña nueva.
      passwordHash: "hash:ClaveSegura#1",
    });
    expect(data).toMatchObject({
      activo: true,
      desactivadaPorRechazoEn: null,
      nombre: "Marta Ruiz",
      declaracionAcudienteEn: expect.any(Date),
      declaracionAcudienteVersion: DECLARACION_ACUDIENTE_VERSION,
    });
    // Misma contraseña con hash nuevo: las sesiones de antes del rechazo no
    // vuelven. La verificación del correo no se toca.
    expect(data).toHaveProperty("passwordHash", "hash");
    expect(data).not.toHaveProperty("emailVerificado");
    expect(m.tx.tokenAuth.updateMany).toHaveBeenCalledWith({
      where: { userId: "fam-rechazada", usadoEn: null },
      data: { usadoEn: expect.any(Date) },
    });
    expect(m.tx.jugador.updateMany).toHaveBeenCalledWith({
      where: { id: "jug-1", escuelaId: "esc-1", padreUserId: null },
      data: {
        padreUserId: "fam-rechazada",
        vinculoPorConfirmarDesde: expect.any(Date),
        vinculoInscritoPorId: null,
      },
    });
    expect(m.tx.notificacion.createMany).toHaveBeenCalled();
  });

  it.each([
    ["contraseña equivocada", { passwordHash: "hash:Otra#2026" }],
    ["desactivada por otro motivo", { desactivadaPorRechazoEn: null }],
    ["cuenta activa", { activo: true, desactivadaPorRechazoEn: null }],
    ["de otra escuela", { escuelaId: "esc-2" }],
    ["de otro rol", { rol: "DT" }],
  ])("%s: la misma respuesta de siempre y no se escribe nada", async (_n, cambio) => {
    m.personal.buscarCuentaPorCorreo.mockResolvedValue({ ...rechazada, ...cambio });
    await expect(reclamar()).rejects.toThrow(YA_EXISTE);
    expect(m.tx.user.create).not.toHaveBeenCalled();
    expect(m.tx.user.updateMany).not.toHaveBeenCalled();
    expect(m.tx.jugador.updateMany).not.toHaveBeenCalled();
    // Toda cuenta existente tarda lo mismo: la contraseña se compara siempre.
    expect(m.verificar).toHaveBeenCalledTimes(1);
  });

  it("si el dueño recuperó la contraseña en el medio, no se la pisa", async () => {
    // La escritura condicional por el hash leído no encuentra la cuenta.
    m.tx.user.updateMany.mockImplementation(
      async ({ where }: { where: { passwordHash: string } }) => ({
        count: where.passwordHash === "hash:Recuperada#2026" ? 1 : 0,
      }),
    );
    await expect(reclamar()).rejects.toThrow(YA_EXISTE);
    expect(m.revertida.valor).toBe(true);
    expect(m.tx.tokenAuth.updateMany).not.toHaveBeenCalled();
    expect(m.tx.jugador.updateMany).not.toHaveBeenCalled();
    expect(m.tx.auditLog.create).not.toHaveBeenCalled();
  });

  it("si la reactivaron o desactivaron en el medio, se deshace todo", async () => {
    m.tx.user.updateMany.mockResolvedValue({ count: 0 });
    await expect(reclamar()).rejects.toThrow(YA_EXISTE);
    expect(m.revertida.valor).toBe(true);
    expect(m.tx.jugador.updateMany).not.toHaveBeenCalled();
    expect(m.tx.notificacion.createMany).not.toHaveBeenCalled();
  });
});

describe("tope del reintento", () => {
  const rechazada = {
    id: "fam-rechazada",
    escuelaId: "esc-1",
    rol: "JUGADOR",
    activo: false,
    desactivadaPorRechazoEn: new Date(),
    passwordHash: "hash:ClaveSegura#1",
  };
  const reclamar = (prueba?: string, clave = "ClaveSegura#1") =>
    registrarPadreYVincular(
      vincularHijoSchema.parse({ ...vinculo, password: clave, confirmacion: clave }),
      prueba,
    );

  beforeEach(() => m.personal.buscarCuentaPorCorreo.mockResolvedValue(rechazada));

  it("se gasta solo al probar una clave contra una cuenta que se puede reusar", async () => {
    await reclamar();
    expect(m.tope).toHaveBeenCalledTimes(1);
    expect(String((m.tope.mock.calls as unknown as string[][])[0][0])).toContain("fam-rechazada");
  });

  it.each([
    ["sin un código de jugador válido", () => m.jugadores.obtenerJugadorPorCodigo.mockResolvedValue(null)],
    ["con una cuenta que no se puede reusar", () =>
      m.personal.buscarCuentaPorCorreo.mockResolvedValue({ ...rechazada, activo: true })],
    ["con un correo sin cuenta", () => m.personal.buscarCuentaPorCorreo.mockResolvedValue(null)],
  ])("%s no se gasta", async (_n, preparar) => {
    preparar();
    await reclamar().catch(() => {});
    expect(m.tope).not.toHaveBeenCalled();
  });

  it("agotado, ni la clave correcta entra desde un navegador cualquiera", async () => {
    m.tope.mockResolvedValue({ ok: false });
    await expect(reclamar()).rejects.toThrow("Ya existe una cuenta con ese email.");
    expect(m.tx.user.updateMany).not.toHaveBeenCalled();
  });

  it("agotado por terceros, quien ya probó su clave o su buzón entra igual", async () => {
    m.tope.mockResolvedValue({ ok: false });
    const prueba = firmarPruebaDeClave("fam-rechazada", "hash:ClaveSegura#1")!;
    await reclamar(prueba);
    expect(m.tope).not.toHaveBeenCalled();
    expect(m.tx.user.updateMany).toHaveBeenCalled();
  });

  it.each([
    ["inventada", "abc123"],
    ["de otra cuenta", "otra-cuenta"],
    ["de una contraseña anterior", "vieja"],
  ])("una prueba %s no salta el tope", async (_n, caso) => {
    m.tope.mockResolvedValue({ ok: false });
    const prueba =
      caso === "otra-cuenta"
        ? firmarPruebaDeClave("fam-otra", "hash:ClaveSegura#1")!
        : caso === "vieja"
          ? firmarPruebaDeClave("fam-rechazada", "hash:Anterior#1")!
          : caso;
    await expect(reclamar(prueba)).rejects.toThrow("Ya existe una cuenta");
  });

  it("con prueba, la clave equivocada sigue sin entrar", async () => {
    const prueba = firmarPruebaDeClave("fam-rechazada", "hash:ClaveSegura#1")!;
    await expect(reclamar(prueba, "Otra#Clave2026")).rejects.toThrow("Ya existe una cuenta");
    expect(m.tx.user.updateMany).not.toHaveBeenCalled();
  });

  it("quien queda registrado se lleva la prueba de su clave nueva", async () => {
    const res = await reclamar();
    expect(pruebaDeClaveValida(res.pruebaDeClave, "fam-rechazada", "hash")).toBe(true);
  });
});
