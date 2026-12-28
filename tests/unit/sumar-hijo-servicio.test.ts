/**
 * Una cuenta de familia pide vincularse con OTRO jugador que ya existe, escribiendo
 * su código. Queda por confirmar y la escuela lo decide: nada del jugador se ve
 * antes. El código es un secreto enumerable, así que la respuesta ante un código
 * que no existe, que es de otra escuela o que ya tiene acudiente es una sola.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  listarHijos: vi.fn(),
  obtenerJugadorPorCodigo: vi.fn(),
  obtenerUserSeguro: vi.fn(),
  listarPersonalDeJugador: vi.fn(),
  listarEsperasDeCuenta: vi.fn(),
  solicitar: vi.fn(),
  cancelar: vi.fn(),
  rateLimit: vi.fn(),
}));
vi.mock("@/repositories/jugador.repository", () => ({
  listarHijos: m.listarHijos,
  obtenerJugadorPorCodigo: m.obtenerJugadorPorCodigo,
}));
vi.mock("@/repositories/user.repository", () => ({
  obtenerUserSeguro: m.obtenerUserSeguro,
  listarPersonalDeJugador: m.listarPersonalDeJugador,
}));
vi.mock("@/repositories/vinculo.repository", () => ({
  listarEsperasDeCuenta: m.listarEsperasDeCuenta,
  solicitarVinculoDeCuentaExistente: m.solicitar,
  cancelarSolicitudPropia: m.cancelar,
  confirmarVinculoPendiente: vi.fn(),
  contarVinculosPendientes: vi.fn(),
  listarVinculosPendientes: vi.fn(),
  listarHijosConfirmadosDeCuentas: vi.fn(),
  obtenerVinculoPendiente: vi.fn(),
  rechazarVinculoPendiente: vi.fn(),
}));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: m.rateLimit }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/services/audit.service", () => ({ registrarAuditoria: vi.fn() }));

import type { AuthContext } from "@/lib/auth/context";
import { DECLARACION_ACUDIENTE_VERSION } from "@/lib/legal";
import { ForbiddenError, ValidationError } from "@/lib/errors";
import {
  TOPE_PENDIENTES_POR_CUENTA,
  cancelarSolicitudDeOtroHijo,
  estadoParaSumarHijo,
  solicitarVinculoDeOtroHijo,
} from "@/services/vinculo.service";

const familia: AuthContext = { userId: "fam", rol: "JUGADOR", escuelaId: "e1" };
const IP = "10.0.0.1";
const hijoConfirmado = {
  id: "j1",
  estado: "ACTIVO",
  codigoJugador: "AAAA1111",
  padreUserId: "fam",
  cuentaUserId: null,
  vinculoPorConfirmarDesde: null,
};
const buscado = { id: "j2", nombre: "Beto", apellido: "Ruiz", categoriaId: "c1", codigoJugador: "BBBB2222" };

const pedir = (codigo = "BBBB2222", ip = IP) =>
  solicitarVinculoDeOtroHijo(familia, { codigoJugador: codigo }, ip);

beforeEach(() => {
  vi.clearAllMocks();
  m.rateLimit.mockResolvedValue({ ok: true, remaining: 4, retryAfterMs: 0 });
  m.obtenerUserSeguro.mockResolvedValue({ emailVerificado: true, nombre: "Laura" });
  m.listarHijos.mockResolvedValue([hijoConfirmado]);
  m.listarEsperasDeCuenta.mockResolvedValue([]);
  m.obtenerJugadorPorCodigo.mockResolvedValue(buscado);
  m.listarPersonalDeJugador.mockResolvedValue([
    { id: "adm", rol: "ESCUELA_ADMIN" },
    { id: "dt", rol: "DT" },
  ]);
  m.solicitar.mockResolvedValue({ ok: true });
});

describe("quién puede pedirlo", () => {
  it.each([
    ["el entrenador", { userId: "dt", rol: "DT", escuelaId: "e1" }],
    ["la dirección", { userId: "adm", rol: "ESCUELA_ADMIN", escuelaId: "e1" }],
    ["la plataforma", { userId: "sa", rol: "SUPER_ADMIN", escuelaId: null }],
  ] as [string, AuthContext][])("no %s", async (_n, ctx) => {
    await expect(
      solicitarVinculoDeOtroHijo(ctx, { codigoJugador: "BBBB2222" }, IP),
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(m.solicitar).not.toHaveBeenCalled();
  });

  it("exige el correo verificado", async () => {
    m.obtenerUserSeguro.mockResolvedValue({ emailVerificado: false, nombre: "Laura" });
    await expect(pedir()).rejects.toThrow(/verifica tu correo/i);
    expect(m.obtenerJugadorPorCodigo).not.toHaveBeenCalled();
    expect(m.solicitar).not.toHaveBeenCalled();
  });

  it("exige al menos un hijo ya confirmado como acudiente", async () => {
    m.listarHijos.mockResolvedValue([]);
    await expect(pedir()).rejects.toBeInstanceOf(ValidationError);
    expect(m.solicitar).not.toHaveBeenCalled();
  });

  it("un hijo que la escuela todavía no aprobó (PENDIENTE) no cuenta como hijo confirmado", async () => {
    // El auto-registro crea al hijo PENDIENTE con la cuenta como acudiente y sin marca
    // de vínculo por confirmar: solo la aprobación de la escuela lo vuelve un hijo real.
    m.listarHijos.mockResolvedValue([{ ...hijoConfirmado, estado: "PENDIENTE" }]);
    await expect(pedir()).rejects.toBeInstanceOf(ValidationError);
    expect(m.solicitar).not.toHaveBeenCalled();
    expect((await estadoParaSumarHijo(familia)).esAcudiente).toBe(false);
  });

  it("la cuenta propia de un jugador (no es su acudiente) tampoco puede", async () => {
    m.listarHijos.mockResolvedValue([{ ...hijoConfirmado, padreUserId: null, cuentaUserId: "fam" }]);
    await expect(pedir()).rejects.toBeInstanceOf(ValidationError);
    expect(m.solicitar).not.toHaveBeenCalled();
  });

  it("tiene un tope de solicitudes pendientes a la vez", async () => {
    m.listarEsperasDeCuenta.mockResolvedValue(
      Array.from({ length: TOPE_PENDIENTES_POR_CUENTA }, (_, i) => ({ codigoJugador: `X${i}` })),
    );
    await expect(pedir()).rejects.toThrow(/pendientes/i);
    expect(m.solicitar).not.toHaveBeenCalled();
  });
});

describe("el código es un secreto enumerable", () => {
  const NEUTRAL = /No pudimos enviar la solicitud/;

  it("un código desconocido, uno de otra escuela y uno ya vinculado a otra cuenta responden igual", async () => {
    // Desconocido o de otra escuela: la búsqueda va acotada a la escuela de la cuenta.
    m.obtenerJugadorPorCodigo.mockResolvedValue(null);
    m.solicitar.mockResolvedValue({ ok: false });
    const desconocido = await pedir("ZZZZ9999").catch((e: Error) => e);
    // Existe pero ya tiene acudiente: el servidor lo descubre al escribir.
    m.obtenerJugadorPorCodigo.mockResolvedValue(buscado);
    const yaVinculado = await pedir().catch((e: Error) => e);

    expect(desconocido).toBeInstanceOf(ValidationError);
    expect(yaVinculado).toBeInstanceOf(ValidationError);
    expect((desconocido as Error).message).toMatch(NEUTRAL);
    expect((yaVinculado as Error).message).toBe((desconocido as Error).message);
  });

  it("los tres casos hacen el mismo trabajo antes de responder (no se distinguen por el tiempo)", async () => {
    const trabajo = async (jugador: typeof buscado | null) => {
      vi.clearAllMocks();
      m.rateLimit.mockResolvedValue({ ok: true, remaining: 4, retryAfterMs: 0 });
      m.obtenerUserSeguro.mockResolvedValue({ emailVerificado: true, nombre: "Laura" });
      m.listarHijos.mockResolvedValue([hijoConfirmado]);
      m.listarEsperasDeCuenta.mockResolvedValue([]);
      m.listarPersonalDeJugador.mockResolvedValue([{ id: "adm", rol: "ESCUELA_ADMIN" }]);
      m.obtenerJugadorPorCodigo.mockResolvedValue(jugador);
      m.solicitar.mockResolvedValue({ ok: false });
      await pedir().catch(() => undefined);
      return [
        m.obtenerJugadorPorCodigo.mock.calls.length,
        m.listarPersonalDeJugador.mock.calls.length,
        m.solicitar.mock.calls.length,
      ];
    };
    const desconocido = await trabajo(null);
    const yaVinculado = await trabajo(buscado);
    expect(desconocido).toEqual([1, 1, 1]);
    expect(yaVinculado).toEqual(desconocido);
  });

  it("la búsqueda va acotada a la escuela de la cuenta, nunca a la que escriba el cliente", async () => {
    await pedir();
    expect(m.obtenerJugadorPorCodigo).toHaveBeenCalledWith("e1", "BBBB2222");
  });

  it("limita por cuenta y por conexión, y no consulta nada si se pasa", async () => {
    m.rateLimit.mockResolvedValueOnce({ ok: false, remaining: 0, retryAfterMs: 1000 });
    await expect(pedir()).rejects.toThrow(/Demasiados intentos/);
    expect(m.obtenerJugadorPorCodigo).not.toHaveBeenCalled();

    const claves = m.rateLimit.mock.calls.map((c) => c[0] as string);
    expect(claves.some((c) => c.includes("fam"))).toBe(true);

    m.rateLimit.mockClear();
    await pedir();
    const todas = m.rateLimit.mock.calls.map((c) => c[0] as string);
    expect(todas.some((c) => c.includes("fam"))).toBe(true);
    expect(todas.some((c) => c.includes(IP))).toBe(true);
  });

  it("un jugador que ya es de su cuenta, o que ya pidió, se le dice sin tocar la base", async () => {
    await expect(pedir("AAAA1111")).rejects.toThrow(/ya está en tu cuenta o ya lo pediste/i);
    m.listarEsperasDeCuenta.mockResolvedValue([{ codigoJugador: "BBBB2222" }]);
    await expect(pedir("BBBB2222")).rejects.toThrow(/ya está en tu cuenta o ya lo pediste/i);
    expect(m.solicitar).not.toHaveBeenCalled();
  });
});

describe("la solicitud", () => {
  it("queda por confirmar con la declaración del acudiente, su fecha y su versión", async () => {
    const res = await pedir();
    expect(res.mensaje).toMatch(/hasta que la escuela confirme/i);
    const datos = m.solicitar.mock.calls[0][0];
    expect(datos).toMatchObject({
      escuelaId: "e1",
      jugadorId: "j2",
      solicitanteId: "fam",
      declaracionVersion: DECLARACION_ACUDIENTE_VERSION,
    });
    expect(datos.declaracionEn).toBeInstanceOf(Date);
  });

  it("deja rastro en la auditoría", async () => {
    await pedir();
    expect(m.solicitar.mock.calls[0][0].auditoria).toMatchObject({
      actorId: "fam",
      actorRol: "JUGADOR",
      accion: "SOLICITAR_VINCULO",
      entidad: "Jugador",
      entidadId: "j2",
      escuelaId: "e1",
      motivo: "cuenta existente suma otro hijo",
    });
  });

  it("avisa a la dirección de la escuela y no al entrenador", async () => {
    await pedir();
    const avisos = m.solicitar.mock.calls[0][0].avisos as { userId: string; url: string; cuerpo: string }[];
    expect(avisos.map((a) => a.userId)).toEqual(["adm"]);
    expect(avisos[0].url).toBe("/escuela/jugadores");
    expect(avisos[0].cuerpo).toMatch(/ya tiene cuenta/i);
  });

  it("si la escuela no tiene dirección activa igual se registra la solicitud", async () => {
    m.listarPersonalDeJugador.mockResolvedValue([{ id: "dt", rol: "DT" }]);
    await pedir();
    expect(m.solicitar.mock.calls[0][0].avisos).toEqual([]);
  });
});

describe("estadoParaSumarHijo", () => {
  it("disponible con correo verificado, un hijo confirmado y cupo", async () => {
    const e = await estadoParaSumarHijo(familia);
    expect(e).toMatchObject({ esAcudiente: true, disponible: true, motivo: null, esperas: [] });
  });

  it("explica por qué no, sin ofrecer el formulario", async () => {
    m.obtenerUserSeguro.mockResolvedValue({ emailVerificado: false, nombre: "Laura" });
    const e = await estadoParaSumarHijo(familia);
    expect(e.disponible).toBe(false);
    expect(e.motivo).toMatch(/verifica tu correo/i);
  });

  it("lista los códigos que la propia cuenta pidió y esperan", async () => {
    m.listarEsperasDeCuenta.mockResolvedValue([{ codigoJugador: "BBBB2222" }]);
    expect((await estadoParaSumarHijo(familia)).esperas).toEqual(["BBBB2222"]);
  });

  it("una cuenta sin hijo confirmado como acudiente no ve el formulario", async () => {
    m.listarHijos.mockResolvedValue([]);
    const e = await estadoParaSumarHijo(familia);
    expect(e.disponible).toBe(false);
    expect(e.esAcudiente).toBe(false);
  });

  it("la cuenta propia de un jugador no es acudiente: no se le ofrece", async () => {
    m.listarHijos.mockResolvedValue([{ ...hijoConfirmado, padreUserId: null, cuentaUserId: "fam" }]);
    expect((await estadoParaSumarHijo(familia)).esAcudiente).toBe(false);
  });
});

describe("cancelar el propio pedido", () => {
  it("la familia retira su solicitud pendiente: libera el cupo y deja rastro", async () => {
    m.cancelar.mockResolvedValue({ ok: true });
    const res = await cancelarSolicitudDeOtroHijo(familia, { codigoJugador: "BBBB2222" });
    expect(res.mensaje).toMatch(/cancelaste/i);
    expect(m.cancelar.mock.calls[0][0]).toMatchObject({
      escuelaId: "e1",
      codigoJugador: "BBBB2222",
      solicitanteId: "fam",
      auditoria: {
        actorId: "fam",
        accion: "CANCELAR_VINCULO",
        entidad: "Jugador",
        escuelaId: "e1",
      },
    });
  });

  it("si ya no está pendiente (la escuela decidió antes) lo dice, sin tocar nada más", async () => {
    m.cancelar.mockResolvedValue({ ok: false });
    await expect(
      cancelarSolicitudDeOtroHijo(familia, { codigoJugador: "BBBB2222" }),
    ).rejects.toThrow(/ya no está pendiente/i);
  });

  it("tiene su propio tope por cuenta: agotado, no toca nada", async () => {
    m.rateLimit.mockResolvedValue({ ok: false });
    await expect(
      cancelarSolicitudDeOtroHijo(familia, { codigoJugador: "BBBB2222" }),
    ).rejects.toThrow(/demasiados intentos/i);
    expect(m.rateLimit.mock.calls[0][0]).toBe("cancelarhijo:cuenta:fam");
    expect(m.cancelar).not.toHaveBeenCalled();
  });

  it("solo la familia, y solo quien ya tiene un hijo confirmado (la primera solicitud no se cancela acá)", async () => {
    await expect(
      cancelarSolicitudDeOtroHijo({ userId: "dt", rol: "DT", escuelaId: "e1" }, { codigoJugador: "X" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    m.listarHijos.mockResolvedValue([]);
    await expect(
      cancelarSolicitudDeOtroHijo(familia, { codigoJugador: "BBBB2222" }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(m.cancelar).not.toHaveBeenCalled();
  });
});
