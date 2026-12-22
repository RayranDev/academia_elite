import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Escuela desactivada (`Escuela.activa = false`): su administración, sus DTs y
 * sus familias pierden el acceso — no entran por ningún método, las sesiones
 * abiertas dejan de valer y los códigos públicos no crean cuentas. El
 * SUPER_ADMIN (sin escuela) no se ve afectado. Se mockea la base, Auth.js y lo
 * externo; repositorios, servicios, guards y `authorize` corren de verdad.
 */
const { capturado, auth, signIn, redirect, mundo, db, registro, sesionActivaDe, token } =
  vi.hoisted(() => {
    const mundo = {
      activa: true,
      escuelaId: "esc1" as string | null,
      rol: "ESCUELA_ADMIN",
    };
    const cuenta = () => ({
      id: "u1",
      email: "cuenta@escuela.co",
      nombre: "Cuenta",
      rol: mundo.rol,
      escuelaId: mundo.escuelaId,
      activo: true,
      bloqueado: false,
      emailVerificado: true,
      passwordHash: "$2a$12$hashVigente",
      escuela: mundo.escuelaId ? { activa: mundo.activa } : null,
    });
    return {
      capturado: { providers: [] as ProviderCapturado[] },
      auth: vi.fn(),
      signIn: vi.fn(),
      // Igual que Next: redirect() no retorna, interrumpe lanzando.
      redirect: vi.fn((destino: string) => {
        throw new Error(`REDIRECT:${destino}`);
      }),
      mundo,
      db: {
        user: {
          findUnique: vi.fn(async ({ where }: { where: { email?: string } }) =>
            where.email && where.email !== "cuenta@escuela.co" ? null : cuenta(),
          ),
          // A quién avisar de un vínculo por confirmar.
          findMany: vi.fn(async () => []),
        },
        entrenador: { findUnique: vi.fn(async () => ({ id: "dt1" })) },
        jugador: { findUnique: vi.fn(async () => ({ id: "ju1" })) },
        codigoInvitacion: {
          findUnique: vi.fn(async () => ({
            id: "cod1",
            escuelaId: "esc1",
            categoriaId: "cat1",
            activo: true,
            usos: 0,
            usosMaximos: 5,
            expiraEn: new Date(Date.now() + 86_400_000),
            escuela: { activa: mundo.activa },
          })),
        },
        escuela: {
          findFirst: vi.fn(async () => ({ id: "esc1", activa: mundo.activa })),
        },
      },
      registro: {
        crearPadreYJugadorConCodigo: vi.fn(async () => ({ ok: true })),
        vincularPadreAJugador: vi.fn(async () => ({ ok: true })),
      },
      sesionActivaDe: vi.fn(),
      token: {
        buscarTokenVigenteDe: vi.fn(),
        marcarTokenUsado: vi.fn(),
        incrementarIntentos: vi.fn(),
        invalidarTokensDe: vi.fn(),
        crearTokenAuth: vi.fn(),
      },
    };
  });

type ProviderCapturado = {
  id?: string;
  authorize: (
    credentials: Record<string, unknown>,
    request: Request,
  ) => Promise<Record<string, unknown> | null>;
};

vi.mock("next-auth", () => {
  class AuthError extends Error {}
  class CredentialsSignin extends AuthError {
    code = "credentials";
  }
  return {
    default: (config: { providers: ProviderCapturado[] }) => {
      capturado.providers = config.providers;
      return { handlers: {}, auth, signIn, signOut: vi.fn() };
    },
    AuthError,
    CredentialsSignin,
  };
});
vi.mock("next-auth/providers/credentials", () => ({
  default: (opciones: ProviderCapturado) => opciones,
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/db", () => ({ db }));
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: vi.fn(async () => ({ ok: true, remaining: 1, retryAfterMs: 0 })),
}));
vi.mock("@/lib/auth/password", () => ({
  verifyPassword: vi.fn(async (clave: string) => clave === "correcta"),
  hashPassword: vi.fn(async () => "$2a$12$nuevo"),
}));
vi.mock("@/services/email.service", () => ({ enviarOtp: vi.fn() }));
vi.mock("@/repositories/token-auth.repository", () => token);
vi.mock("@/repositories/soporte.repository", () => ({ sesionActivaDe }));
vi.mock("@/repositories/registro.repository", () => registro);
vi.mock("@/repositories/jugador.repository", () => ({
  obtenerJugadorPorCodigo: vi.fn(async () => ({ id: "ju1", padreUserId: null })),
}));

import { CredentialsSignin } from "next-auth";
import { huellaDePassword } from "@/lib/auth/huella-password";
import { hashToken } from "@/lib/tokens";
import {
  getAuthContext,
  requireAuthContext,
  requirePanelUser,
} from "@/lib/auth/session";
import { loginAction } from "@/actions/auth.actions";
import { ingresarConOtpAction } from "@/actions/otp.actions";
import { registrarConCodigo, registrarPadreYVincular } from "@/services/registro.service";
import "@/auth";

function proveedor(id: string): ProviderCapturado {
  const p = capturado.providers.find((x) => (x.id ?? "credentials") === id);
  if (!p) throw new Error(`provider ${id} no registrado`);
  return p;
}

const peticion = () => new Request("http://localhost/api/auth/callback/credentials");
const porPassword = (password = "correcta") =>
  proveedor("credentials").authorize(
    { email: "cuenta@escuela.co", password },
    peticion(),
  );
const porOtp = (codigo = "123456") =>
  proveedor("otp").authorize({ email: "cuenta@escuela.co", codigo }, peticion());

function formulario(campos: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(campos)) fd.set(k, v);
  return fd;
}

const ROLES_DE_ESCUELA = ["ESCUELA_ADMIN", "DT", "JUGADOR"];

beforeEach(() => {
  vi.clearAllMocks();
  mundo.activa = true;
  mundo.escuelaId = "esc1";
  mundo.rol = "ESCUELA_ADMIN";
  auth.mockImplementation(async () => ({
    user: {
      id: "u1",
      rol: mundo.rol,
      escuelaId: mundo.escuelaId,
      huellaPassword: huellaDePassword("$2a$12$hashVigente"),
    },
  }));
  // Como Auth.js con `redirect: false`: corre `authorize` y propaga su error.
  signIn.mockImplementation(async (id: string, datos: Record<string, unknown>) => {
    const user = await proveedor(id).authorize(datos, peticion());
    if (!user) throw new CredentialsSignin();
  });
  sesionActivaDe.mockResolvedValue(null);
  token.buscarTokenVigenteDe.mockResolvedValue({
    id: "t1",
    intentos: 0,
    tokenHash: hashToken("u1:123456"),
  });
});

describe("ingreso con la escuela inactiva", () => {
  it.each(ROLES_DE_ESCUELA)("%s no entra con contraseña", async (rol) => {
    mundo.rol = rol;
    mundo.activa = false;
    await expect(porPassword()).rejects.toMatchObject({ code: "escuela_inactiva" });
  });

  it("no entra con código por correo", async () => {
    mundo.activa = false;
    await expect(porOtp()).rejects.toMatchObject({ code: "escuela_inactiva" });
  });

  it("con contraseña incorrecta la respuesta es la genérica: no revela nada", async () => {
    mundo.activa = false;
    await expect(porPassword("mala")).resolves.toBeNull();
  });

  it("con código incorrecto la respuesta es la genérica", async () => {
    mundo.activa = false;
    await expect(porOtp("000000")).resolves.toBeNull();
  });

  it("la pantalla de login explica el motivo a quien sí acertó la clave", async () => {
    mundo.activa = false;
    const res = await loginAction(
      undefined,
      formulario({ email: "cuenta@escuela.co", password: "correcta" }),
    );
    expect(res).toMatchObject({
      ok: false,
      error: expect.stringMatching(/escuela está inactiva/i),
    });
    const mala = await loginAction(
      undefined,
      formulario({ email: "cuenta@escuela.co", password: "mala" }),
    );
    expect(mala).toEqual({ ok: false, error: "Credenciales inválidas." });
  });

  it("la pantalla de ingreso con código también explica el motivo", async () => {
    mundo.activa = false;
    const res = await ingresarConOtpAction(
      undefined,
      formulario({ email: "cuenta@escuela.co", codigo: "123456" }),
    );
    expect(res).toMatchObject({
      ok: false,
      error: expect.stringMatching(/escuela está inactiva/i),
    });
  });

  it("el SUPER_ADMIN (sin escuela) entra normalmente", async () => {
    mundo.rol = "SUPER_ADMIN";
    mundo.escuelaId = null;
    mundo.activa = false;
    await expect(porPassword()).resolves.toMatchObject({ id: "u1" });
    await expect(porOtp()).resolves.toMatchObject({ id: "u1" });
  });
});

describe("sesiones abiertas cuando la escuela se desactiva", () => {
  it.each(ROLES_DE_ESCUELA)("%s: getAuthContext (la puerta de /api) devuelve null", async (rol) => {
    mundo.rol = rol;
    mundo.activa = false;
    await expect(getAuthContext()).resolves.toBeNull();
  });

  it("páginas y acciones van a /api/salir (limpia la cookie, sin bucle)", async () => {
    mundo.activa = false;
    await expect(requireAuthContext()).rejects.toThrow("REDIRECT:/api/salir");
    await expect(requirePanelUser("ESCUELA_ADMIN")).rejects.toThrow("REDIRECT:/api/salir");
  });

  it("una familia bloqueada tampoco conserva el acceso limitado", async () => {
    mundo.rol = "JUGADOR";
    mundo.activa = false;
    await expect(
      requirePanelUser("JUGADOR", { permitirBloqueado: true }),
    ).rejects.toThrow("REDIRECT:/api/salir");
  });

  it("al reactivar la escuela, la sesión y el ingreso vuelven sin más pasos", async () => {
    mundo.activa = false;
    await expect(getAuthContext()).resolves.toBeNull();
    mundo.activa = true;
    await expect(getAuthContext()).resolves.toMatchObject({ escuelaId: "esc1" });
    await expect(porPassword()).resolves.toMatchObject({ id: "u1" });
  });

  it("el SUPER_ADMIN conserva su sesión de soporte sobre una escuela inactiva", async () => {
    mundo.rol = "SUPER_ADMIN";
    mundo.escuelaId = null;
    mundo.activa = false;
    sesionActivaDe.mockResolvedValue({
      id: "s1",
      escuelaId: "esc1",
      soloLectura: true,
      motivo: "Revisión",
    });
    await expect(getAuthContext()).resolves.toMatchObject({
      rol: "SUPER_ADMIN",
      soporte: { escuelaId: "esc1" },
    });
  });
});

describe("registro público con códigos de una escuela inactiva", () => {
  const conCodigo = {
    codigo: "ABCD1234",
    padreEmail: "nueva@familia.co",
    password: "ClaveSegura#1",
    padreNombre: "Padre",
    jugadorNombre: "Hijo",
    jugadorApellido: "Uno",
    fechaNacimiento: new Date("2015-01-01"),
    posicion: "DEL",
  } as unknown as Parameters<typeof registrarConCodigo>[0];
  const vinculo = {
    codigoEscuela: "ESC-AAAAA",
    codigoJugador: "JUG123",
    padreEmail: "nueva@familia.co",
    password: "ClaveSegura#1",
    padreNombre: "Padre",
  } as unknown as Parameters<typeof registrarPadreYVincular>[0];

  it("rechaza el código de invitación y no crea nada", async () => {
    mundo.activa = false;
    await expect(registrarConCodigo(conCodigo)).rejects.toThrow(
      "Código inválido, agotado o caducado.",
    );
    expect(registro.crearPadreYJugadorConCodigo).not.toHaveBeenCalled();
  });

  it("rechaza vincular un hijo y no crea nada", async () => {
    mundo.activa = false;
    await expect(registrarPadreYVincular(vinculo)).rejects.toThrow(
      "No encontramos esa escuela.",
    );
    expect(registro.vincularPadreAJugador).not.toHaveBeenCalled();
  });

  it("con la escuela activa ambos caminos siguen funcionando", async () => {
    await registrarConCodigo(conCodigo);
    await registrarPadreYVincular(vinculo);
    expect(registro.crearPadreYJugadorConCodigo).toHaveBeenCalledOnce();
    expect(registro.vincularPadreAJugador).toHaveBeenCalledOnce();
  });
});
