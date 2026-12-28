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
      if (v && typeof v === "object" && "lt" in v) {
        return (fila[k] as number) < (v as { lt: number }).lt;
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
        // Igual que la base: `tokenHash` es único entre todas las filas.
        if (datos.tokens.some((t) => t.tokenHash === data.tokenHash)) {
          throw new Error("P2002");
        }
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
      deleteMany: vi.fn(async ({ where }: { where: Fila }) => {
        const quedan = datos.tokens.filter((t) => !cumple(t, where));
        const count = datos.tokens.length - quedan.length;
        datos.tokens.splice(0, datos.tokens.length, ...quedan);
        return { count };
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
      // Hijos de una cuenta: lo que mira el DT antes de reiniciarle la clave.
      findMany: vi.fn(async ({ where }: { where: { OR: Fila[] } }) =>
        datos.jugadores.filter((j) => where.OR.some((o) => cumple(j, o))),
      ),
      updateMany: vi.fn(async ({ where, data }: { where: Fila; data: Fila }) => {
        const filas = datos.jugadores.filter((j) => cumple(j, where));
        filas.forEach((j) => Object.assign(j, data));
        return { count: filas.length };
      }),
    },
    auditLog: {
      create: vi.fn(async ({ data }: { data: Fila }) => datos.audit.push(data)),
    },
    // Con función, corre contra esta misma base; con arreglo, ya corrieron al armarlas.
    $transaction: vi.fn(
      async (trabajo: Promise<unknown>[] | ((tx: unknown) => Promise<unknown>)) =>
        typeof trabajo === "function" ? trabajo(db) : Promise.all(trabajo),
    ),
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
  verifyPassword: vi.fn(async (clave: string, hash: string) => hash === `hash:${clave}`),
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
  reiniciarClaveFamilia,
  reiniciarClaveFamiliaDt,
} from "@/services/gestion-jugadores.service";
import {
  editarUsuarioAdmin,
  reiniciarClaveUsuarioAdmin,
} from "@/services/admin-usuarios.service";
import {
  solicitarCambioEmail,
  confirmarCambioEmail,
  cambiarMiPassword,
  obtenerMiCuenta,
} from "@/services/cuenta.service";
import { solicitarOtp, verificarOtp } from "@/services/otp.service";
import { emitirTokenAuth } from "@/repositories/token-auth.repository";
import { hashCodigo } from "@/lib/tokens";
import { huellaDePassword } from "@/lib/auth/huella-password";
import {
  emitirSetPassword,
  fijarPasswordConCodigo,
  reenviarVerificacion,
  solicitarRecuperacion,
  verificarMiEmailConCodigo,
} from "@/services/recuperacion.service";

const FAMILIA = "familia@correo.co";
const CLAVE_NUEVA = "Clave-propia-9";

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
    await verificarMiEmailConCodigo("fam1", ultimoCodigo(correo.enviarVerificacion, 2), CLAVE_NUEVA);
    await otorgar();
    expect(jugador().consentimientoFoto).toBe(true);
    expect(datos.audit.at(-1)).toMatchObject({ accion: "OTORGAR_CONSENTIMIENTO" });
  });
});

describe("un restablecimiento hecho por el personal anula la verificación", () => {
  const casos = [
    ["la escuela", () => reiniciarClaveFamilia(ctxEscuela, "ju1")],
    ["el DT", () => reiniciarClaveFamiliaDt(ctxDt, "ju1")],
    [
      "el SUPER_ADMIN desde la ficha",
      () => reiniciarClaveFamilia(ctxSuper, "ju1", "Ayuda con la cuenta"),
    ],
    [
      "el SUPER_ADMIN desde usuarios",
      () => reiniciarClaveUsuarioAdmin(ctxSuper, "fam1"),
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
    await reiniciarClaveFamilia(ctxEscuela, "ju1");
    expect(jugador().consentimientoFoto).toBe(true);
  });

  it("una cuenta que no es de familia conserva su verificación", async () => {
    await reiniciarClaveUsuarioAdmin(ctxSuper, "dtu1");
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
    await expect(verificarMiEmailConCodigo("fam1", codigo, CLAVE_NUEVA)).rejects.toThrow();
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
    ["la escuela", () => reiniciarClaveFamilia(ctxEscuela, "ju1")],
    ["el SUPER_ADMIN", () => reiniciarClaveUsuarioAdmin(ctxSuper, "fam1")],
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
        CLAVE_NUEVA,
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
      CLAVE_NUEVA,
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

describe("verificar el correo de una familia exige una contraseña nueva", () => {
  const pedirCodigo = async () => {
    familia().emailVerificado = false;
    await reenviarVerificacion("fam1");
    return ultimoCodigo(correo.enviarVerificacion, 2);
  };

  it("sin contraseña nueva se rechaza y no cambia nada", async () => {
    const codigo = await pedirCodigo();
    await expect(verificarMiEmailConCodigo("fam1", codigo)).rejects.toThrow(
      /contraseña nueva/i,
    );
    expect(familia().emailVerificado).toBe(false);
    expect(familia().passwordHash).toBe("hash:original");
    expect(datos.tokens.every((t) => t.usadoEn === null)).toBe(true);
    // El código sigue sirviendo cuando la contraseña sí llega.
    await verificarMiEmailConCodigo("fam1", codigo, CLAVE_NUEVA);
    expect(familia().emailVerificado).toBe(true);
  });

  it("la contraseña nueva no puede ser la que ya tiene la cuenta", async () => {
    const codigo = await pedirCodigo();
    await expect(verificarMiEmailConCodigo("fam1", codigo, "original")).rejects.toThrow(
      /distinta/i,
    );
    expect(familia().emailVerificado).toBe(false);
    expect(familia().passwordHash).toBe("hash:original");
  });

  it("un código incorrecto no toca la contraseña", async () => {
    await pedirCodigo();
    await expect(verificarMiEmailConCodigo("fam1", "000000", CLAVE_NUEVA)).rejects.toThrow(
      /incorrecto/i,
    );
    expect(familia().passwordHash).toBe("hash:original");
    expect(familia().emailVerificado).toBe(false);
  });

  it("con la contraseña nueva verifica, deja la clave propia y gasta el código", async () => {
    const codigo = await pedirCodigo();
    familia().debeCambiarClave = true;
    const resultado = await verificarMiEmailConCodigo("fam1", codigo, CLAVE_NUEVA);
    expect(resultado).toEqual({ claveCambiada: true });
    expect(familia().passwordHash).toBe(`hash:${CLAVE_NUEVA}`);
    expect(familia().emailVerificado).toBe(true);
    expect(familia().debeCambiarClave).toBe(false);
    expect(datos.tokens.every((t) => t.usadoEn !== null)).toBe(true);
    expect(datos.audit.map((a) => a.accion)).toEqual(
      expect.arrayContaining(["VERIFICAR_EMAIL", "CAMBIAR_PASSWORD"]),
    );
    await expect(verificarMiEmailConCodigo("fam1", codigo, "Otra-clave-9")).rejects.toThrow();
  });

  it("los demás roles verifican sin cambiar su contraseña", async () => {
    const dt = datos.users.find((u) => u.id === "dtu1")!;
    dt.emailVerificado = false;
    await reenviarVerificacion("dtu1");
    const resultado = await verificarMiEmailConCodigo(
      "dtu1",
      ultimoCodigo(correo.enviarVerificacion, 2),
    );
    expect(resultado).toEqual({ claveCambiada: false });
    expect(dt.emailVerificado).toBe(true);
    expect(dt.passwordHash).toBe("hash:original");
  });

  it("la clave que puso el personal deja de servir (reinicio, clave propia del personal, verificación)", async () => {
    await reiniciarClaveFamilia(ctxEscuela, "ju1");
    expect(familia().emailVerificado).toBe(false);
    // Quien vio la temporal entra y fija su propia clave.
    await cambiarMiPassword(ctxFamilia, "Temporal-123", "Clave-del-personal-1");
    const huellaDelPersonal = huellaDePassword(familia().passwordHash as string);
    // La familia pide el código a su buzón y verifica con una clave nueva.
    await reenviarVerificacion("fam1");
    await verificarMiEmailConCodigo(
      "fam1",
      ultimoCodigo(correo.enviarVerificacion, 2),
      CLAVE_NUEVA,
    );
    expect(familia().passwordHash).toBe(`hash:${CLAVE_NUEVA}`);
    // Las sesiones se atan a la huella de la clave: la del personal ya no coincide.
    expect(huellaDePassword(familia().passwordHash as string)).not.toBe(huellaDelPersonal);
  });

  it("entrar con el código del correo también deja una clave nueva y verificada", async () => {
    await reiniciarClaveFamilia(ctxEscuela, "ju1");
    await cambiarMiPassword(ctxFamilia, "Temporal-123", "Clave-del-personal-1");
    const huellaDelPersonal = huellaDePassword(familia().passwordHash as string);
    await emitirSetPassword(FAMILIA, "https://ejemplo.co");
    await fijarPasswordConCodigo(
      FAMILIA,
      ultimoCodigo(correo.enviarSetPassword, 2),
      CLAVE_NUEVA,
    );
    expect(familia().emailVerificado).toBe(true);
    expect(familia().passwordHash).toBe(`hash:${CLAVE_NUEVA}`);
    expect(huellaDePassword(familia().passwordHash as string)).not.toBe(huellaDelPersonal);
  });
});

describe("fijar la contraseña con el código del correo", () => {
  const pedirRecuperacion = async () => {
    await solicitarRecuperacion(FAMILIA);
    return ultimoCodigo(correo.enviarRecuperacion, 1);
  };

  it("una familia no puede dejar la misma contraseña que ya tiene", async () => {
    const codigo = await pedirRecuperacion();
    await expect(fijarPasswordConCodigo(FAMILIA, codigo, "original")).rejects.toThrow(/distinta/i);
    expect(familia().passwordHash).toBe("hash:original");
    expect(datos.tokens.every((t) => t.usadoEn === null)).toBe(true);
    // El mismo código sirve con otra contraseña.
    await fijarPasswordConCodigo(FAMILIA, codigo, CLAVE_NUEVA);
    expect(familia().passwordHash).toBe(`hash:${CLAVE_NUEVA}`);
  });

  it("otros roles no tienen esa regla", async () => {
    await solicitarRecuperacion("dt@correo.co");
    await fijarPasswordConCodigo("dt@correo.co", ultimoCodigo(correo.enviarRecuperacion, 1), "original");
    expect(datos.users.find((u) => u.id === "dtu1")!.passwordHash).toBe("hash:original");
  });

  it("un código válido de otro tipo no gasta los intentos del primero", async () => {
    await emitirSetPassword(FAMILIA, "https://ejemplo.co");
    const codigoDeAlta = ultimoCodigo(correo.enviarSetPassword, 2);
    const codigoDeRecuperacion = await pedirRecuperacion();
    for (const t of datos.tokens) expect(t.intentos).toBe(0);
    await fijarPasswordConCodigo(FAMILIA, codigoDeRecuperacion, CLAVE_NUEVA);
    for (const t of datos.tokens) expect(t.intentos).toBe(0);
    expect(codigoDeAlta).not.toBe(codigoDeRecuperacion);
  });

  it("un código incorrecto cuenta como intento en los códigos vigentes", async () => {
    await emitirSetPassword(FAMILIA, "https://ejemplo.co");
    await pedirRecuperacion();
    await expect(fijarPasswordConCodigo(FAMILIA, "000000", CLAVE_NUEVA)).rejects.toThrow();
    expect(datos.tokens.map((t) => t.intentos)).toEqual([1, 1]);
    expect(familia().passwordHash).toBe("hash:original");
  });

  it("contraseña, verificación, código gastado y auditoría son una sola transacción", async () => {
    familia().emailVerificado = false;
    const codigo = await pedirRecuperacion();
    db.$transaction.mockClear();
    await fijarPasswordConCodigo(FAMILIA, codigo, CLAVE_NUEVA);
    expect(db.$transaction).toHaveBeenCalledTimes(1);
    expect(familia()).toMatchObject({ passwordHash: `hash:${CLAVE_NUEVA}`, emailVerificado: true });
    expect(datos.tokens.every((t) => t.usadoEn !== null)).toBe(true);
    expect(datos.audit.at(-1)).toMatchObject({ accion: "FIJAR_PASSWORD" });
  });

  it("si la transacción falla, el error sale y nada se escribió por fuera de ella", async () => {
    familia().emailVerificado = false;
    const codigo = await pedirRecuperacion();
    db.$transaction.mockClear();
    db.$transaction.mockRejectedValueOnce(new Error("caída"));
    await expect(fijarPasswordConCodigo(FAMILIA, codigo, CLAVE_NUEVA)).rejects.toThrow("caída");
    expect(familia()).toMatchObject({ passwordHash: "hash:original", emailVerificado: false });
    expect(datos.tokens.every((t) => t.usadoEn === null)).toBe(true);
    expect(datos.audit).toHaveLength(0);
  });
});

describe("un código sirve una sola vez, aunque lleguen dos pedidos juntos", () => {
  const ganadores = (r: PromiseSettledResult<unknown>[]) =>
    r.filter((x) => x.status === "fulfilled").length;

  it("fijar la contraseña: gana una y la otra no escribe", async () => {
    await solicitarRecuperacion(FAMILIA);
    const codigo = ultimoCodigo(correo.enviarRecuperacion, 1);
    const claves = ["Clave-uno-91", "Clave-dos-92"];
    const res = await Promise.allSettled(
      claves.map((clave) => fijarPasswordConCodigo(FAMILIA, codigo, clave)),
    );
    expect(ganadores(res)).toBe(1);
    const ganadora = claves[res.findIndex((r) => r.status === "fulfilled")];
    expect(familia().passwordHash).toBe(`hash:${ganadora}`);
    expect(datos.audit.filter((a) => a.accion === "FIJAR_PASSWORD")).toHaveLength(1);
  });

  it.each([
    ["una familia", "fam1", CLAVE_NUEVA],
    ["otro rol", "dtu1", undefined],
  ] as const)("verificar el correo de %s", async (_quien, id, clave) => {
    datos.users.find((u) => u.id === id)!.emailVerificado = false;
    await reenviarVerificacion(id);
    const codigo = ultimoCodigo(correo.enviarVerificacion, 2);
    const res = await Promise.allSettled([
      verificarMiEmailConCodigo(id, codigo, clave),
      verificarMiEmailConCodigo(id, codigo, clave),
    ]);
    expect(ganadores(res)).toBe(1);
    expect(datos.audit.filter((a) => a.accion === "VERIFICAR_EMAIL")).toHaveLength(1);
  });

  it("cambiar el correo", async () => {
    await solicitarCambioEmail(ctxFamilia, "nuevo@correo.co");
    const codigo = ultimoCodigo(correo.enviarCodigoCambioEmail, 1);
    const res = await Promise.allSettled([
      confirmarCambioEmail(ctxFamilia, codigo),
      confirmarCambioEmail(ctxFamilia, codigo),
    ]);
    expect(ganadores(res)).toBe(1);
    expect(datos.audit.filter((a) => a.accion === "CAMBIAR_EMAIL")).toHaveLength(1);
  });

  it("entrar con el código", async () => {
    await solicitarOtp(FAMILIA);
    const codigo = ultimoCodigo(correo.enviarOtp, 1);
    const res = await Promise.all([verificarOtp(FAMILIA, codigo), verificarOtp(FAMILIA, codigo)]);
    expect(res.filter(Boolean)).toHaveLength(1);
  });

  it("no se gasta si agotó los intentos mientras se validaba", async () => {
    await solicitarOtp(FAMILIA);
    const codigo = ultimoCodigo(correo.enviarOtp, 1);
    const vigente = datos.tokens.at(-1)!;
    db.tokenAuth.findFirst.mockResolvedValueOnce({ ...vigente });
    vigente.intentos = 5;
    await expect(verificarOtp(FAMILIA, codigo)).resolves.toBeNull();
    expect(vigente.usadoEn).toBeNull();
  });

  it("si toca un código que ya se había recibido, se emite y sirve igual", async () => {
    const emitir = () =>
      emitirTokenAuth({
        userId: "fam1",
        tipo: "OTP",
        tokenHash: hashCodigo("fam1", "482915"),
        expiraEn: new Date(Date.now() + 60_000),
      });
    await emitir();
    await expect(verificarOtp(FAMILIA, "482915")).resolves.toMatchObject({ id: "fam1" });
    await emitir();
    expect(datos.tokens).toHaveLength(1);
    await expect(verificarOtp(FAMILIA, "482915")).resolves.toMatchObject({ id: "fam1" });
  });

  it("pedir uno nuevo deja sin efecto el anterior", async () => {
    await solicitarOtp(FAMILIA);
    const viejo = ultimoCodigo(correo.enviarOtp, 1);
    await solicitarOtp(FAMILIA);
    expect(datos.tokens.map((t) => t.usadoEn === null)).toEqual([false, true]);
    const nuevo = ultimoCodigo(correo.enviarOtp, 1);
    if (viejo !== nuevo) await expect(verificarOtp(FAMILIA, viejo)).resolves.toBeNull();
    await expect(verificarOtp(FAMILIA, nuevo)).resolves.toMatchObject({ id: "fam1" });
  });
});
