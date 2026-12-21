import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Prueba de consentimiento: la escuela y el DT pueden restablecer la clave de una
 * familia, verla y entrar como el acudiente. Por eso autorizar la foto exige un
 * correo verificado con un código enviado a ese buzón, y cualquier cambio hecho
 * por el personal (clave o correo) anula la verificación. Se mockea la base, el
 * correo y el almacenamiento; servicios, repositorios y guards corren de verdad.
 */
const { db, datos, correo } = vi.hoisted(() => {
  type Fila = Record<string, unknown>;
  const datos = {
    users: [] as Fila[],
    tokens: [] as Fila[],
    jugadores: [] as Fila[],
    audit: [] as Fila[],
  };
  const cumple = (fila: Fila, where: Fila): boolean =>
    Object.entries(where).every(([k, v]) => {
      if (v && typeof v === "object" && "gt" in v) {
        return (fila[k] as Date) > (v as { gt: Date }).gt;
      }
      return fila[k] === v;
    });
  const user = (where: Fila) => datos.users.find((u) => cumple(u, where)) ?? null;
  const conRelaciones = (j: Fila) => ({
    ...j,
    categoria: { id: "cat1", nombre: "Sub 12" },
    padre: user({ id: j.padreUserId }),
    cuentaUser: user({ id: j.cuentaUserId }),
  });
  let secuencia = 0;

  const db = {
    user: {
      findUnique: vi.fn(async ({ where }: { where: Fila }) => {
        const u = user(where);
        return u ? { ...u } : null;
      }),
      update: vi.fn(async ({ where, data }: { where: Fila; data: Fila }) =>
        Object.assign(user(where)!, data),
      ),
    },
    tokenAuth: {
      create: vi.fn(async ({ data }: { data: Fila }) => {
        const fila = {
          id: `t${++secuencia}`,
          intentos: 0,
          usadoEn: null,
          createdAt: new Date(secuencia),
          ...data,
        };
        datos.tokens.push(fila);
        return fila;
      }),
      findFirst: vi.fn(
        async ({ where }: { where: Fila }) =>
          [...datos.tokens].reverse().find((t) => cumple(t, where)) ?? null,
      ),
      update: vi.fn(async ({ where, data }: { where: Fila; data: Fila }) => {
        const fila = datos.tokens.find((t) => cumple(t, where))!;
        const intentos = data.intentos as { increment: number } | undefined;
        Object.assign(fila, data, {
          intentos: (fila.intentos as number) + (intentos?.increment ?? 0),
        });
        return fila;
      }),
      updateMany: vi.fn(async ({ where, data }: { where: Fila; data: Fila }) => {
        const filas = datos.tokens.filter((t) => cumple(t, where));
        filas.forEach((t) => Object.assign(t, data));
        return { count: filas.length };
      }),
    },
    jugador: {
      findFirst: vi.fn(async ({ where }: { where: Fila }) => {
        const j = datos.jugadores.find((x) => cumple(x, where));
        return j ? conRelaciones(j) : null;
      }),
      updateMany: vi.fn(async ({ where, data }: { where: Fila; data: Fila }) => {
        const filas = datos.jugadores.filter((j) => cumple(j, where));
        filas.forEach((j) => Object.assign(j, data));
        return { count: filas.length };
      }),
    },
    auditLog: {
      create: vi.fn(async ({ data }: { data: Fila }) => datos.audit.push(data)),
    },
  };

  const correo = {
    enviarVerificacion: vi.fn(),
    enviarSetPassword: vi.fn(),
    enviarRecuperacion: vi.fn(),
    enviarCodigoCambioEmail: vi.fn(),
    enviarOtp: vi.fn(),
  };

  return { db, datos, correo };
});

vi.mock("@/lib/db", () => ({ db }));
vi.mock("@/services/email.service", () => correo);
vi.mock("@/lib/auth/password", () => ({
  hashPassword: vi.fn(async (clave: string) => `hash:${clave}`),
  verifyPassword: vi.fn(async () => true),
  isCommonPassword: () => false,
  generarPasswordTemporal: () => "Temporal-123",
}));
vi.mock("@/lib/foto/process", () => ({
  detectarTipoImagen: vi.fn(),
  procesarFoto: vi.fn(),
}));
vi.mock("@/lib/foto/storage", () => ({
  guardarFoto: vi.fn(),
  borrarFoto: vi.fn(),
}));
vi.mock("@/repositories/entrenador.repository", async (original) => ({
  ...(await original<object>()),
  categoriaIdsDeEntrenador: vi.fn(async () => ["cat1"]),
}));

import type { AuthContext } from "@/lib/auth/context";
import { actualizarConsentimiento } from "@/services/foto.service";
import {
  resetPasswordFamilia,
  resetPasswordFamiliaDt,
} from "@/services/gestion-jugadores.service";
import {
  editarUsuarioAdmin,
  resetPasswordUsuarioAdmin,
} from "@/services/admin-usuarios.service";
import {
  solicitarCambioEmail,
  confirmarCambioEmail,
  obtenerMiCuenta,
} from "@/services/cuenta.service";
import {
  emitirSetPassword,
  fijarPasswordConCodigo,
  reenviarVerificacion,
  verificarMiEmailConCodigo,
} from "@/services/recuperacion.service";

const FAMILIA = "familia@correo.co";

const ctxFamilia: AuthContext = {
  userId: "fam1",
  rol: "JUGADOR",
  escuelaId: "esc1",
  jugadorId: "ju1",
};
const ctxEscuela: AuthContext = {
  userId: "adm1",
  rol: "ESCUELA_ADMIN",
  escuelaId: "esc1",
};
const ctxDt: AuthContext = {
  userId: "dtu1",
  rol: "DT",
  escuelaId: "esc1",
  entrenadorId: "dt1",
};
const ctxSuper: AuthContext = {
  userId: "sup1",
  rol: "SUPER_ADMIN",
  escuelaId: null,
  soporte: {
    sesionId: "s1",
    escuelaId: "esc1",
    soloLectura: false,
    motivo: "Ayuda con la cuenta",
  },
};

const cuenta = (id: string, rol: string, email: string) => ({
  id,
  email,
  nombre: id,
  telefono: null,
  rol,
  escuelaId: "esc1",
  activo: true,
  emailVerificado: true,
  emailVerificadoEn: new Date(),
  passwordHash: "hash:original",
});

const familia = () => datos.users.find((u) => u.id === "fam1")!;
const jugador = () => datos.jugadores[0];
const otorgar = () => actualizarConsentimiento(ctxFamilia, "ju1", true);
const revocar = () => actualizarConsentimiento(ctxFamilia, "ju1", false);
const ultimoCodigo = (envio: ReturnType<typeof vi.fn>, posicion: number) =>
  envio.mock.calls.at(-1)![posicion] as string;

beforeEach(() => {
  vi.clearAllMocks();
  datos.tokens.length = 0;
  datos.audit.length = 0;
  datos.users.splice(
    0,
    datos.users.length,
    cuenta("fam1", "JUGADOR", FAMILIA),
    cuenta("adm1", "ESCUELA_ADMIN", "admin@correo.co"),
    cuenta("dtu1", "DT", "dt@correo.co"),
  );
  datos.jugadores.splice(0, datos.jugadores.length, {
    id: "ju1",
    escuelaId: "esc1",
    categoriaId: "cat1",
    nombre: "Lucas",
    apellido: "García",
    estado: "ACTIVO",
    padreUserId: "fam1",
    cuentaUserId: "fam1",
    fotoUrl: "foto.webp",
    consentimientoFoto: false,
    consentimientoFotoFecha: null,
  });
});

describe("autorizar la foto exige el correo verificado", () => {
  it("sin verificar se rechaza y no escribe ni audita nada", async () => {
    familia().emailVerificado = false;
    await expect(otorgar()).rejects.toThrow(/verifica tu correo/i);
    expect(jugador().consentimientoFoto).toBe(false);
    expect(db.jugador.updateMany).not.toHaveBeenCalled();
    expect(datos.audit).toHaveLength(0);
  });

  it("si la cuenta no se puede leer, se rechaza (falla cerrado)", async () => {
    datos.users.length = 0;
    await expect(otorgar()).rejects.toThrow(/verifica tu correo/i);
    expect(jugador().consentimientoFoto).toBe(false);
  });

  it("revocar siempre se puede, aun sin verificar", async () => {
    familia().emailVerificado = false;
    jugador().consentimientoFoto = true;
    await revocar();
    expect(jugador().consentimientoFoto).toBe(false);
    expect(datos.audit.at(-1)).toMatchObject({ accion: "REVOCAR_CONSENTIMIENTO" });
  });

  it("tras confirmar el código enviado a su correo, se puede autorizar", async () => {
    familia().emailVerificado = false;
    await reenviarVerificacion("fam1");
    expect(correo.enviarVerificacion.mock.calls.at(-1)![0]).toBe(FAMILIA);
    await verificarMiEmailConCodigo("fam1", ultimoCodigo(correo.enviarVerificacion, 2));
    await otorgar();
    expect(jugador().consentimientoFoto).toBe(true);
    expect(datos.audit.at(-1)).toMatchObject({ accion: "OTORGAR_CONSENTIMIENTO" });
  });
});

describe("un restablecimiento hecho por el personal anula la verificación", () => {
  const casos = [
    ["la escuela", () => resetPasswordFamilia(ctxEscuela, "ju1")],
    ["el DT", () => resetPasswordFamiliaDt(ctxDt, "ju1")],
    [
      "el SUPER_ADMIN desde la ficha",
      () => resetPasswordFamilia(ctxSuper, "ju1", "Ayuda con la cuenta"),
    ],
    [
      "el SUPER_ADMIN desde usuarios",
      () => resetPasswordUsuarioAdmin(ctxSuper, "fam1"),
    ],
  ] as const;

  it.each(casos)("cuando lo hace %s", async (_quien, restablecer) => {
    await restablecer();
    expect(familia().passwordHash).toBe("hash:Temporal-123");
    expect(familia().emailVerificado).toBe(false);
    expect(familia().emailVerificadoEn).toBeNull();
    await expect(otorgar()).rejects.toThrow(/verifica tu correo/i);
  });

  it("no retira un consentimiento ya otorgado", async () => {
    jugador().consentimientoFoto = true;
    await resetPasswordFamilia(ctxEscuela, "ju1");
    expect(jugador().consentimientoFoto).toBe(true);
  });

  it("una cuenta que no es de familia conserva su verificación", async () => {
    await resetPasswordUsuarioAdmin(ctxSuper, "dtu1");
    expect(datos.users.find((u) => u.id === "dtu1")!.emailVerificado).toBe(true);
  });
});

describe("un cambio de correo anula lo probado con el anterior", () => {
  const editar = (email: string) =>
    editarUsuarioAdmin(ctxSuper, {
      userId: "fam1",
      nombre: "Familia",
      email,
      activo: true,
    });

  it("si lo cambia el personal, la cuenta queda sin verificar", async () => {
    await editar("otro@correo.co");
    expect(familia().email).toBe("otro@correo.co");
    expect(familia().emailVerificado).toBe(false);
    await expect(otorgar()).rejects.toThrow(/verifica tu correo/i);
  });

  it("editar sin cambiar el correo conserva la verificación", async () => {
    await editar(FAMILIA);
    expect(familia().emailVerificado).toBe(true);
  });

  it("un código de verificación enviado al correo anterior ya no sirve", async () => {
    familia().emailVerificado = false;
    await reenviarVerificacion("fam1");
    const codigo = ultimoCodigo(correo.enviarVerificacion, 2);
    await editar("otro@correo.co");
    await expect(verificarMiEmailConCodigo("fam1", codigo)).rejects.toThrow();
    expect(familia().emailVerificado).toBe(false);
  });

  it("un código de clave enviado al correo anterior no verifica el nuevo", async () => {
    await emitirSetPassword(FAMILIA, "https://ejemplo.co");
    const codigo = ultimoCodigo(correo.enviarSetPassword, 2);
    await editar("otro@correo.co");
    await expect(
      fijarPasswordConCodigo("otro@correo.co", codigo, "Nueva-clave-9"),
    ).rejects.toThrow();
    expect(familia().emailVerificado).toBe(false);
  });

  it("también cuando lo cambia el propio titular", async () => {
    await emitirSetPassword(FAMILIA, "https://ejemplo.co");
    const codigoViejo = ultimoCodigo(correo.enviarSetPassword, 2);
    await solicitarCambioEmail(ctxFamilia, "nuevo@correo.co");
    await confirmarCambioEmail(
      ctxFamilia,
      ultimoCodigo(correo.enviarCodigoCambioEmail, 1),
    );
    // El titular probó el buzón nuevo: queda verificado.
    expect(familia().emailVerificado).toBe(true);
    await expect(
      fijarPasswordConCodigo("nuevo@correo.co", codigoViejo, "Nueva-clave-9"),
    ).rejects.toThrow();
  });
});

describe("una familia solo cambia su correo si el actual está verificado", () => {
  const pedirCambio = () =>
    solicitarCambioEmail(ctxFamilia, "nuevo@correo.co");
  const confirmar = (codigo: string) => confirmarCambioEmail(ctxFamilia, codigo);
  const codigoDeCambio = () => ultimoCodigo(correo.enviarCodigoCambioEmail, 1);

  it("sin verificar no puede pedirlo: ni código ni correo enviado", async () => {
    familia().emailVerificado = false;
    await expect(pedirCambio()).rejects.toThrow(/verifica el actual.*escuela/i);
    expect(datos.tokens).toHaveLength(0);
    expect(correo.enviarCodigoCambioEmail).not.toHaveBeenCalled();
  });

  it("un cambio pendiente no se aplica si la cuenta dejó de estar verificada", async () => {
    await pedirCambio();
    familia().emailVerificado = false;
    await expect(confirmar(codigoDeCambio())).rejects.toThrow(
      /verifica el actual/i,
    );
    expect(familia().email).toBe(FAMILIA);
    expect(familia().emailVerificado).toBe(false);
  });

  it.each([
    ["la escuela", () => resetPasswordFamilia(ctxEscuela, "ju1")],
    ["el SUPER_ADMIN", () => resetPasswordUsuarioAdmin(ctxSuper, "fam1")],
  ] as const)(
    "un código pedido antes de que %s restablezca la clave no sirve ni tras volver a verificar",
    async (_quien, restablecer) => {
      await pedirCambio();
      const codigo = codigoDeCambio();
      await restablecer();
      await reenviarVerificacion("fam1");
      await verificarMiEmailConCodigo(
        "fam1",
        ultimoCodigo(correo.enviarVerificacion, 2),
      );
      await expect(confirmar(codigo)).rejects.toThrow();
      expect(familia().email).toBe(FAMILIA);
    },
  );

  it("verificando el actual, puede cambiarlo", async () => {
    familia().emailVerificado = false;
    await reenviarVerificacion("fam1");
    await verificarMiEmailConCodigo(
      "fam1",
      ultimoCodigo(correo.enviarVerificacion, 2),
    );
    await pedirCambio();
    await confirmar(codigoDeCambio());
    expect(familia().email).toBe("nuevo@correo.co");
  });

  it("los demás roles lo cambian como antes", async () => {
    const dt = datos.users.find((u) => u.id === "dtu1")!;
    dt.emailVerificado = false;
    await solicitarCambioEmail(ctxDt, "dt-nuevo@correo.co");
    await confirmarCambioEmail(ctxDt, codigoDeCambio());
    expect(dt.email).toBe("dt-nuevo@correo.co");
  });

  it("la pantalla sabe si puede ofrecer el cambio", async () => {
    await expect(obtenerMiCuenta(ctxFamilia)).resolves.toMatchObject({
      puedeCambiarEmail: true,
    });
    familia().emailVerificado = false;
    await expect(obtenerMiCuenta(ctxFamilia)).resolves.toMatchObject({
      puedeCambiarEmail: false,
    });
    datos.users.find((u) => u.id === "dtu1")!.emailVerificado = false;
    await expect(obtenerMiCuenta(ctxDt)).resolves.toMatchObject({
      puedeCambiarEmail: true,
    });
  });
});
