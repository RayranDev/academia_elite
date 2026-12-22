/**
 * La escuela confirma o rechaza a quien se vinculó con un jugador que ya existía.
 * Servicio y repositorio reales sobre una base de mentira.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => {
  const jugador = { findMany: vi.fn(), findFirst: vi.fn(), count: vi.fn(), updateMany: vi.fn() };
  const tx = {
    jugador,
    user: { updateMany: vi.fn(), findMany: vi.fn() },
    auditLog: { create: vi.fn() },
    notificacion: { createMany: vi.fn() },
  };
  return { tx, jugador };
});
vi.mock("@/lib/db", () => ({
  db: {
    ...m.tx,
    $transaction: async (fn: (tx: unknown) => unknown) => fn(m.tx),
  },
}));

import type { AuthContext } from "@/lib/auth/context";
import {
  confirmarVinculo,
  contarVinculosPorConfirmar,
  listarVinculosPorConfirmar,
  obtenerMiEsperaDeVinculo,
  rechazarVinculo,
} from "@/services/vinculo.service";
import { listarHijos } from "@/repositories/jugador.repository";

const direccion: AuthContext = { userId: "adm", rol: "ESCUELA_ADMIN", escuelaId: "e1" };
const pendiente = {
  id: "jug-1",
  nombre: "Samuel",
  apellido: "Ruiz",
  padre: { emailVerificado: true },
};

const audit = () => m.tx.auditLog.create.mock.calls[0][0].data;
const avisos = () => m.tx.notificacion.createMany.mock.calls[0][0].data;

beforeEach(() => {
  vi.clearAllMocks();
  m.jugador.findFirst.mockResolvedValue(pendiente);
  m.jugador.findMany.mockResolvedValue([]);
  m.jugador.updateMany.mockResolvedValue({ count: 1 });
  m.jugador.count.mockResolvedValue(0);
  m.tx.user.updateMany.mockResolvedValue({ count: 1 });
  m.tx.user.findMany.mockResolvedValue([]);
});

describe("solo la dirección de la escuela decide", () => {
  it.each([
    ["DT", { userId: "dt", rol: "DT", escuelaId: "e1" }],
    ["la familia", { userId: "fam", rol: "JUGADOR", escuelaId: "e1" }],
    [
      "la plataforma, aun en soporte",
      {
        userId: "super",
        rol: "SUPER_ADMIN",
        escuelaId: null,
        soporte: { sesionId: "s", escuelaId: "e1", soloLectura: false, motivo: "x" },
      },
    ],
  ] as [string, AuthContext][])("%s no puede ver, confirmar ni rechazar", async (_n, ctx) => {
    await expect(listarVinculosPorConfirmar(ctx)).rejects.toThrow();
    await expect(contarVinculosPorConfirmar(ctx)).rejects.toThrow();
    await expect(confirmarVinculo(ctx, "jug-1", "fam")).rejects.toThrow();
    await expect(rechazarVinculo(ctx, "jug-1", "fam")).rejects.toThrow();
    expect(m.jugador.updateMany).not.toHaveBeenCalled();
    expect(m.jugador.findMany).not.toHaveBeenCalled();
  });

  it("solo sobre lo pendiente de SU escuela", async () => {
    m.jugador.findFirst.mockResolvedValue(null);
    await expect(confirmarVinculo(direccion, "jug-ajeno", "fam")).rejects.toThrow("ya no está pendiente");
    expect(m.jugador.findFirst.mock.calls[0][0].where).toMatchObject({
      escuelaId: "e1",
      padreUserId: "fam",
      vinculoPorConfirmarDesde: { not: null },
    });
    expect(m.jugador.updateMany).not.toHaveBeenCalled();
  });
});

describe("confirmar", () => {
  it("abre el vínculo, deja rastro y avisa a la familia", async () => {
    await confirmarVinculo(direccion, "jug-1", "fam");
    expect(m.jugador.updateMany.mock.calls[0][0]).toMatchObject({
      where: { id: "jug-1", escuelaId: "e1", padreUserId: "fam" },
      data: { vinculoPorConfirmarDesde: null, vinculoInscritoPorId: null },
    });
    expect(audit()).toMatchObject({ accion: "CONFIRMAR_VINCULO", actorId: "adm", escuelaId: "e1" });
    expect(avisos().map((a: { userId: string }) => a.userId)).toEqual(["fam"]);
  });

  it("sin el correo verificado no se confirma: nadie probó que ese correo sea suyo", async () => {
    m.jugador.findFirst.mockResolvedValue({ ...pendiente, padre: { emailVerificado: false } });
    await expect(confirmarVinculo(direccion, "jug-1", "fam")).rejects.toThrow("verificado su correo");
    expect(m.jugador.updateMany).not.toHaveBeenCalled();
    expect(m.tx.auditLog.create).not.toHaveBeenCalled();
  });

  it("la escritura también exige el correo verificado", async () => {
    await confirmarVinculo(direccion, "jug-1", "fam");
    expect(m.jugador.updateMany.mock.calls[0][0].where).toMatchObject({
      padre: { emailVerificado: true },
    });
  });

  it("la lista dice si el correo está verificado", async () => {
    const fila = (emailVerificado: boolean) => ({
      ...pendiente,
      vinculoPorConfirmarDesde: new Date(),
      categoria: { nombre: "Sub 11" },
      padre: { id: "fam", nombre: "Marta", email: "marta@x.co", emailVerificado },
    });
    m.jugador.findMany.mockResolvedValueOnce([fila(true), fila(false)]).mockResolvedValue([]);
    const lista = await listarVinculosPorConfirmar(direccion);
    expect(lista.map((p) => p.correoVerificado)).toEqual([true, false]);
  });

  it("dice quién inscribió al jugador cuando fue un entrenador, y nada si lo pidió la familia", async () => {
    const fila = (id: string, inscritoPor: string | null) => ({
      ...pendiente,
      id: `jug-${id}`,
      vinculoPorConfirmarDesde: new Date(),
      vinculoInscritoPorId: inscritoPor,
      categoria: { nombre: "Sub 11" },
      padre: { id, nombre: "Marta", email: `${id}@x.co`, emailVerificado: true },
    });
    m.jugador.findMany
      .mockResolvedValueOnce([fila("a", "dt-1"), fila("b", null), fila("c", "dt-fuera")])
      .mockResolvedValueOnce([]);
    m.tx.user.findMany.mockResolvedValue([{ id: "dt-1", nombre: "Mateo Entrenador" }]);
    const lista = await listarVinculosPorConfirmar(direccion);
    // Un id que no es de la escuela no se resuelve: se rotula sin nombre.
    expect(lista.map((p) => p.inscritoPorNombre)).toEqual([
      "Mateo Entrenador",
      null,
      "Un entrenador",
    ]);
    // La búsqueda de nombres va acotada a la escuela y a los ids de la lista.
    expect(m.tx.user.findMany.mock.calls[0][0].where).toEqual({
      escuelaId: "e1",
      id: { in: ["dt-1", "dt-fuera"] },
    });
  });

  it("la lista no expone datos de salud ni de contacto del jugador", async () => {
    m.jugador.findMany.mockResolvedValueOnce([
      {
        ...pendiente,
        vinculoPorConfirmarDesde: new Date(),
        vinculoInscritoPorId: "dt-1",
        categoria: { nombre: "Sub 11" },
        padre: { id: "fam", nombre: "Marta", email: "m@x.co", emailVerificado: true },
      },
    ]);
    const [fila] = await listarVinculosPorConfirmar(direccion);
    expect(Object.keys(fila).sort()).toEqual([
      "categoriaNombre",
      "correoVerificado",
      "cuentaExistente",
      "desde",
      "hijosConfirmados",
      "inscritoPorNombre",
      "jugadorId",
      "jugadorNombre",
      "solicitanteEmail",
      "solicitanteId",
      "solicitanteNombre",
    ]);
    const select = m.jugador.findMany.mock.calls[0][0].select;
    expect(select).not.toHaveProperty("eps");
    expect(select).not.toHaveProperty("alergias");
  });

  it("dice si quien pide ya era una cuenta con hijos confirmados, y cuáles", async () => {
    const fila = (id: string) => ({
      ...pendiente,
      id: `jug-${id}`,
      vinculoPorConfirmarDesde: new Date(),
      categoria: { nombre: "Sub 11" },
      padre: { id, nombre: "Marta", email: `${id}@x.co`, emailVerificado: true },
    });
    m.jugador.findMany
      .mockResolvedValueOnce([fila("fam-nueva"), fila("fam-vieja")])
      .mockResolvedValueOnce([{ padreUserId: "fam-vieja", nombre: "Ana", apellido: "Ruiz" }]);
    const lista = await listarVinculosPorConfirmar(direccion);
    expect(lista.map((p) => [p.cuentaExistente, p.hijosConfirmados])).toEqual([
      [false, []],
      [true, ["Ana Ruiz"]],
    ]);
  });

  it("rechazar a una cuenta existente que suma un hijo la deja activa con los que ya tenía", async () => {
    m.jugador.count.mockResolvedValue(1);
    await expect(rechazarVinculo(direccion, "jug-1", "fam")).resolves.toEqual({
      cuentaDesactivada: false,
    });
    expect(m.tx.user.updateMany).not.toHaveBeenCalled();
    expect(audit()).toMatchObject({ motivo: "cuenta activa (tiene otro jugador)" });
  });

  it("si cambió en el medio, no deja rastro ni aviso", async () => {
    m.jugador.updateMany.mockResolvedValue({ count: 0 });
    await expect(confirmarVinculo(direccion, "jug-1", "fam")).rejects.toThrow("ya no está pendiente");
    expect(m.tx.auditLog.create).not.toHaveBeenCalled();
    expect(m.tx.notificacion.createMany).not.toHaveBeenCalled();
  });
});

describe("rechazar", () => {
  it("quita el vínculo y desactiva, sin borrar, la cuenta que no tiene otro jugador", async () => {
    await expect(rechazarVinculo(direccion, "jug-1", "fam")).resolves.toEqual({
      cuentaDesactivada: true,
    });
    // La declaración era de ese acudiente: se va con el vínculo.
    expect(m.jugador.updateMany.mock.calls[0][0].data).toEqual({
      padreUserId: null,
      vinculoPorConfirmarDesde: null,
      vinculoInscritoPorId: null,
      declaracionAcudienteEn: null,
      declaracionAcudienteVersion: null,
    });
    // Solo una cuenta que estaba activa queda marcada: una desactivada por otro
    // motivo no puede volver por el formulario público.
    expect(m.tx.user.updateMany).toHaveBeenCalledWith({
      where: { id: "fam", escuelaId: "e1", rol: "JUGADOR", activo: true },
      data: { activo: false, desactivadaPorRechazoEn: expect.any(Date) },
    });
    expect(audit()).toMatchObject({ accion: "RECHAZAR_VINCULO", motivo: "cuenta desactivada" });
  });

  it("una cuenta ya desactivada por otro motivo no se anuncia como recuperable", async () => {
    m.tx.user.updateMany.mockResolvedValue({ count: 0 });
    await expect(rechazarVinculo(direccion, "jug-1", "fam")).resolves.toEqual({
      cuentaDesactivada: false,
    });
    expect(audit()).toMatchObject({ motivo: "cuenta que ya estaba desactivada" });
    expect(m.tx.notificacion.createMany).not.toHaveBeenCalled();
  });

  it("el rechazo no alcanza al correo sin verificar: se puede rechazar igual", async () => {
    m.jugador.findFirst.mockResolvedValue({ ...pendiente, padre: { emailVerificado: false } });
    await expect(rechazarVinculo(direccion, "jug-1", "fam")).resolves.toEqual({
      cuentaDesactivada: true,
    });
  });

  it("con otro hijo, la cuenta sigue y el aviso no nombra al menor", async () => {
    m.jugador.count.mockResolvedValue(1);
    await expect(rechazarVinculo(direccion, "jug-1", "fam")).resolves.toEqual({
      cuentaDesactivada: false,
    });
    expect(m.tx.user.updateMany).not.toHaveBeenCalled();
    expect(JSON.stringify(avisos())).not.toMatch(/Samuel|Ruiz/);
  });
});

describe("lo que ve quien espera", () => {
  it("solo la escuela y el código que escribió, nada del jugador", async () => {
    m.jugador.findMany.mockResolvedValue([
      { codigoJugador: "JUG123", escuela: { nombre: "Escuela Demo" }, vinculoInscritoPorId: null },
    ]);
    const ctx: AuthContext = { userId: "fam", rol: "JUGADOR", escuelaId: "e1" };
    await expect(obtenerMiEsperaDeVinculo(ctx)).resolves.toEqual({
      escuelaNombre: "Escuela Demo",
      codigos: ["JUG123"],
      porInscripcion: false,
    });
    // Solo el código, la escuela y si lo inscribió un entrenador: nada más del jugador.
    expect(Object.keys(m.jugador.findMany.mock.calls[0][0].select)).toEqual([
      "codigoJugador",
      "escuela",
      "vinculoInscritoPorId",
    ]);
  });

  it("de un vínculo que inscribió un entrenador no se le muestra el código a la familia", async () => {
    m.jugador.findMany.mockResolvedValue([
      { codigoJugador: "SECRETO1", escuela: { nombre: "Escuela Demo" }, vinculoInscritoPorId: "dt-1" },
    ]);
    const ctx: AuthContext = { userId: "fam", rol: "JUGADOR", escuelaId: "e1" };
    await expect(obtenerMiEsperaDeVinculo(ctx)).resolves.toEqual({
      escuelaNombre: "Escuela Demo",
      codigos: [],
      porInscripcion: true,
    });
  });

  it("los hijos de una cuenta nunca incluyen uno por confirmar", async () => {
    await listarHijos("fam");
    expect(m.jugador.findMany.mock.calls[0][0].where.OR).toContainEqual({
      padreUserId: "fam",
      vinculoPorConfirmarDesde: null,
    });
  });
});
