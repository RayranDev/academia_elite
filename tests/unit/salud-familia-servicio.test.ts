import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Solo la familia autoriza los datos de salud de su hijo. La base es un doble en
 * memoria que respeta los `where` y deshace las transacciones fallidas:
 * repositorios, servicios y guards corren de verdad, así que "la escuela no puede
 * autorizar" o "un guardado viejo no pisa nada" se prueban sobre el estado
 * resultante.
 */
const { db, datos } = vi.hoisted(() => {
  type Fila = Record<string, unknown>;
  const datos = {
    jugadores: [] as Fila[],
    users: [] as Fila[],
    mediciones: [] as Fila[],
    lesiones: [] as Fila[],
    audit: [] as Fila[],
    avisos: [] as Fila[],
  };
  const igual = (a: unknown, b: unknown) =>
    a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : a === b;
  const cumple = (fila: Fila, where: Fila): boolean =>
    Object.entries(where).every(([k, v]) => {
      if (k === "OR") return (v as Fila[]).some((w) => cumple(fila, w));
      if (v && typeof v === "object" && "not" in v) return !igual(fila[k], (v as Fila).not);
      return igual(fila[k], v);
    });
  let secuencia = 0;
  const tabla = (filas: () => Fila[], conRelaciones: (f: Fila) => Fila = (f) => ({ ...f })) => ({
    findFirst: vi.fn(async ({ where }: { where: Fila }) => {
      const f = filas().find((x) => cumple(x, where));
      return f ? conRelaciones(f) : null;
    }),
    findMany: vi.fn(async ({ where }: { where: Fila }) =>
      filas()
        .filter((x) => cumple(x, where))
        .map(conRelaciones),
    ),
    create: vi.fn(async ({ data }: { data: Fila }) => {
      const fila = { id: `n${++secuencia}`, fechaRegreso: null, ...data };
      filas().push(fila);
      return fila;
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
    jugador: tabla(
      () => datos.jugadores,
      (j) => ({
        ...j,
        categoria: { id: "cat1", nombre: "Sub-12" },
        stats: [],
        padre: null,
        cuentaUser: null,
      }),
    ),
    medicionCorporal: tabla(() => datos.mediciones),
    lesionJugador: tabla(() => datos.lesiones),
    notificacion: {
      createMany: vi.fn(async ({ data }: { data: Fila[] }) => {
        datos.avisos.push(...data);
        return { count: data.length };
      }),
    },
    user: {
      findMany: vi.fn(async (_args: unknown) => [
        { id: "u-esc", rol: "ESCUELA_ADMIN" },
        { id: "u-dt", rol: "DT" },
      ]),
      findUnique: vi.fn(async ({ where }: { where: Fila }) => {
        const u = datos.users.find((x) => cumple(x, where));
        return u ? { ...u } : null;
      }),
    },
    auditLog: {
      create: vi.fn(async ({ data }: { data: Fila }) => {
        datos.audit.push(data);
        return data;
      }),
    },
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
import type { FichaMedicaFamiliaInput, FichaMedicaInput } from "@/lib/validators/gestion";
import {
  actualizarAutorizacionSalud,
  actualizarFichaMedicaFamilia,
  listarSaludPorAutorizar,
  obtenerSaludDeMisJugadores,
} from "@/services/salud-familia.service";
import {
  eliminarLesion,
  eliminarMedicion,
  obtenerFichaFisica,
  registrarLesion,
  registrarMedicion,
  registrarRegresoDeLesion,
} from "@/services/ficha-fisica.service";
import {
  actualizarFichaMedica,
  obtenerFichaMedicaEscuela,
} from "@/services/gestion-jugadores.service";
import { obtenerPrivacidadDeMisJugadores } from "@/services/privacidad.service";

const familia: AuthContext = { userId: "u-fam", rol: "JUGADOR", escuelaId: "esc1" };
const escuela: AuthContext = { userId: "u-esc", rol: "ESCUELA_ADMIN", escuelaId: "esc1" };
const dt: AuthContext = { userId: "u-dt", rol: "DT", escuelaId: "esc1", entrenadorId: "dt1" };

const jugador = () => datos.jugadores[0];
const dia = (d: string) => new Date(`${d}T00:00:00.000Z`);

beforeEach(() => {
  vi.clearAllMocks();
  datos.audit.length = 0;
  datos.avisos.length = 0;
  datos.mediciones.length = 0;
  datos.lesiones.length = 0;
  datos.users.splice(0, datos.users.length, { id: "u-fam", emailVerificado: true });
  const base = {
    escuelaId: "esc1",
    categoriaId: "cat1",
    nombre: "Lucas",
    apellido: "García",
    estado: "ACTIVO",
    pieHabil: null,
    fechaNacimiento: dia("2014-03-10"),
    autorizaDatosSalud: false,
    autorizacionDatosSaludEn: null,
    saludDecididaPorFamiliaEn: null,
    vinculoPorConfirmarDesde: null,
    consentimientoFoto: false,
    tipoDocumento: "TI",
    numeroDocumento: "123",
    eps: null,
    rh: null,
    alergias: null,
    condicionesMedicas: null,
    aptoMedicoVence: null,
    contactoEmergenciaNombre: null,
    contactoEmergenciaTelefono: null,
    contactoEmergenciaParentesco: null,
    autorizaTraslado: true,
  };
  datos.jugadores.splice(
    0,
    datos.jugadores.length,
    { ...base, id: "j1", padreUserId: "u-fam", cuentaUserId: "u-fam" },
    { ...base, id: "ajeno", padreUserId: "u-otra", cuentaUserId: null },
  );
});

const autorizar = () => actualizarAutorizacionSalud(familia, "j1", true);
const revocar = () => actualizarAutorizacionSalud(familia, "j1", false);
/** Como quedaba cuando la escuela podía declarar la autorización. */
const registradaPorLaEscuela = () =>
  Object.assign(jugador(), {
    autorizaDatosSalud: true,
    autorizacionDatosSaludEn: dia("2026-02-01"),
    alergias: "Polen",
    eps: "Nueva EPS",
  });

const ficha = {
  jugadorId: "j1",
  eps: "Sura",
  rh: "O+" as const,
  alergias: "Penicilina",
  condicionesMedicas: null,
  aptoMedicoVence: dia("2027-01-31"),
  contactoEmergenciaNombre: "Rosa Pérez",
  contactoEmergenciaTelefono: "3001234567",
  contactoEmergenciaParentesco: "Madre" as const,
};

/** El formulario de la escuela tal como lo abrió: con la huella de ese momento. */
async function formularioEscuela(
  extra: Partial<FichaMedicaInput> = {},
): Promise<FichaMedicaInput> {
  const { huella } = await obtenerFichaMedicaEscuela(escuela, "j1");
  return {
    ...ficha,
    tipoDocumento: "TI",
    numeroDocumento: "999",
    autorizaTraslado: true,
    huella,
    ...extra,
  };
}

/** El de la familia, abierto ahora. */
async function formularioFamilia(
  extra: Partial<FichaMedicaFamiliaInput> = {},
): Promise<FichaMedicaFamiliaInput> {
  const [salud] = await obtenerSaludDeMisJugadores(familia);
  return { ...ficha, huella: salud.medica?.huella ?? "sin-huella", ...extra };
}

const guardarFamilia = async (extra: Partial<FichaMedicaFamiliaInput> = {}) =>
  actualizarFichaMedicaFamilia(familia, await formularioFamilia(extra));

const medicion = (fecha: string, jugadorId = "j1") => ({
  jugadorId,
  fecha: dia(fecha),
  estaturaCm: 140,
  pesoKg: null,
});
const lesion = {
  jugadorId: "j1",
  zona: "TOBILLO" as const,
  descripcion: "Esguince",
  fechaInicio: dia("2026-03-01"),
  fechaRegreso: null,
};

describe("autorizar y revocar", () => {
  it("autorizar exige el correo verificado", async () => {
    datos.users[0].emailVerificado = false;
    await expect(autorizar()).rejects.toThrow("verifica tu correo");
    expect(jugador().autorizaDatosSalud).toBe(false);
    expect(jugador().saludDecididaPorFamiliaEn).toBeNull();
    expect(datos.audit).toEqual([]);
  });

  it("autorizar deja la decisión de la familia sellada y auditada", async () => {
    await autorizar();
    expect(jugador().autorizaDatosSalud).toBe(true);
    expect(jugador().autorizacionDatosSaludEn).toBeInstanceOf(Date);
    expect(jugador().saludDecididaPorFamiliaEn).toBeInstanceOf(Date);
    expect(datos.audit).toEqual([
      expect.objectContaining({
        accion: "OTORGAR_AUTORIZACION_SALUD",
        actorId: "u-fam",
        actorRol: "JUGADOR",
        entidadId: "j1",
        escuelaId: "esc1",
      }),
    ]);
  });

  it("revocar siempre se puede, aun sin correo verificado, y no borra lo guardado", async () => {
    await autorizar();
    jugador().alergias = "Polen";
    datos.users[0].emailVerificado = false;
    await revocar();
    expect(jugador()).toMatchObject({
      autorizaDatosSalud: false,
      autorizacionDatosSaludEn: null,
      alergias: "Polen",
    });
    expect(jugador().saludDecididaPorFamiliaEn).toBeInstanceOf(Date);
    expect(datos.audit.at(-1)).toMatchObject({ accion: "REVOCAR_AUTORIZACION_SALUD" });
  });

  it("solo sobre un jugador propio", async () => {
    await expect(actualizarAutorizacionSalud(familia, "ajeno", true)).rejects.toBeInstanceOf(
      TenantMismatchError,
    );
    expect(datos.jugadores[1].autorizaDatosSalud).toBe(false);
  });

  it("el personal no puede usar el camino de la familia", async () => {
    const formulario = { ...ficha, huella: "x" };
    for (const ctx of [escuela, dt]) {
      await expect(actualizarAutorizacionSalud(ctx, "j1", true)).rejects.toBeInstanceOf(
        ForbiddenError,
      );
      await expect(actualizarFichaMedicaFamilia(ctx, formulario)).rejects.toBeInstanceOf(
        ForbiddenError,
      );
    }
  });
});

describe("solo la familia autoriza", () => {
  it("guardar la ficha desde la escuela nunca otorga, aunque el envío lo pida", async () => {
    const formulario = { ...(await formularioEscuela()), autorizaDatosSalud: true };
    await actualizarFichaMedica(escuela, formulario);
    expect(jugador()).toMatchObject({
      autorizaDatosSalud: false,
      autorizacionDatosSaludEn: null,
      saludDecididaPorFamiliaEn: null,
      eps: null,
      alergias: null,
      // El contacto de emergencia no es dato de salud.
      contactoEmergenciaNombre: "Rosa Pérez",
      numeroDocumento: "999",
    });
  });

  it("lo que la escuela había registrado no vale: oculto para todos y sin borrarse", async () => {
    registradaPorLaEscuela();
    await expect(obtenerFichaMedicaEscuela(escuela, "j1")).resolves.toMatchObject({
      saludAutorizada: false,
      registroSinEfecto: true,
      eps: null,
      alergias: null,
    });
    const [salud] = await obtenerSaludDeMisJugadores(familia);
    expect(salud).toMatchObject({ autorizada: false, autorizadaEn: null, medica: null });
    await expect(obtenerPrivacidadDeMisJugadores(familia)).resolves.toEqual([
      expect.objectContaining({ salud: false }),
    ]);
    for (const ctx of [escuela, dt]) {
      await expect(registrarMedicion(ctx, medicion("2026-01-05"))).rejects.toBeInstanceOf(
        ValidationError,
      );
      await expect(obtenerFichaFisica(ctx, "j1")).resolves.toMatchObject({
        saludAutorizada: false,
      });
    }
    await actualizarFichaMedica(escuela, await formularioEscuela({ alergias: null, eps: null }));
    expect(jugador()).toMatchObject({ alergias: "Polen", eps: "Nueva EPS" });
    expect(datos.mediciones).toEqual([]);
  });

  it("al autorizar la familia, lo guardado vuelve a verse", async () => {
    registradaPorLaEscuela();
    await autorizar();
    const [salud] = await obtenerSaludDeMisJugadores(familia);
    expect(salud.medica).toMatchObject({ alergias: "Polen", eps: "Nueva EPS" });
    await expect(obtenerFichaMedicaEscuela(escuela, "j1")).resolves.toMatchObject({
      saludAutorizada: true,
      registroSinEfecto: false,
      alergias: "Polen",
    });
  });

  it("autorizada por la familia, la escuela edita los datos sin tocar la autorización", async () => {
    await autorizar();
    const otorgadaEn = jugador().autorizacionDatosSaludEn;
    await actualizarFichaMedica(escuela, await formularioEscuela());
    expect(jugador()).toMatchObject({
      autorizaDatosSalud: true,
      autorizacionDatosSaludEn: otorgadaEn,
      alergias: "Penicilina",
    });
  });

  it("revocada: la escuela no la reactiva ni toca lo guardado", async () => {
    await autorizar();
    Object.assign(jugador(), { alergias: "Polen", eps: "Nueva EPS" });
    await revocar();
    await actualizarFichaMedica(escuela, await formularioEscuela());
    expect(jugador()).toMatchObject({
      autorizaDatosSalud: false,
      alergias: "Polen",
      eps: "Nueva EPS",
      numeroDocumento: "999",
    });
    await expect(registrarMedicion(escuela, medicion("2026-01-05"))).rejects.toBeInstanceOf(
      ValidationError,
    );
  });
});

describe("un formulario viejo no pisa lo que cambió después", () => {
  const CAMBIO = "La ficha cambió";

  beforeEach(autorizar);

  it("la escuela no pisa las alergias ni el contacto que la familia guardó después", async () => {
    const viejo = await formularioEscuela({ alergias: "Ninguna" });
    await guardarFamilia();
    await expect(actualizarFichaMedica(escuela, viejo)).rejects.toThrow(CAMBIO);
    expect(jugador()).toMatchObject({
      alergias: "Penicilina",
      contactoEmergenciaTelefono: "3001234567",
      numeroDocumento: "123",
    });
  });

  it("tampoco cuando solo cambió el contacto de emergencia y no hay autorización", async () => {
    await revocar();
    const viejo = await formularioEscuela();
    jugador().contactoEmergenciaTelefono = "3110000000";
    await expect(actualizarFichaMedica(escuela, viejo)).rejects.toThrow(CAMBIO);
    expect(jugador().contactoEmergenciaTelefono).toBe("3110000000");
  });

  it("la familia no pisa lo que la escuela guardó después", async () => {
    const viejo = await formularioFamilia({ alergias: null });
    await actualizarFichaMedica(escuela, await formularioEscuela({ alergias: "Látex" }));
    await expect(actualizarFichaMedicaFamilia(familia, viejo)).rejects.toThrow(CAMBIO);
    expect(jugador().alergias).toBe("Látex");
  });

  it("lo que la familia no edita no la bloquea", async () => {
    const abierto = await formularioFamilia();
    jugador().numeroDocumento = "555";
    await actualizarFichaMedicaFamilia(familia, abierto);
    expect(jugador().alergias).toBe("Penicilina");
  });

  it("abierto antes de autorizar, no borra lo que cargó la familia", async () => {
    await revocar();
    const viejo = await formularioEscuela({ alergias: null, eps: null });
    await autorizar();
    jugador().alergias = "Penicilina";
    await expect(actualizarFichaMedica(escuela, viejo)).rejects.toThrow(CAMBIO);
    expect(jugador().alergias).toBe("Penicilina");
  });

  it("si la familia revoca mientras la escuela guarda, no se escribe nada", async () => {
    const formulario = await formularioEscuela();
    const leer = db.jugador.findFirst.getMockImplementation()!;
    db.jugador.findFirst.mockImplementationOnce(async (args) => {
      const antes = await leer(args);
      Object.assign(jugador(), { autorizaDatosSalud: false });
      return antes;
    });
    await expect(actualizarFichaMedica(escuela, formulario)).rejects.toThrow(CAMBIO);
    expect(jugador()).toMatchObject({ alergias: null, numeroDocumento: "123" });
  });

  it("al volver a abrirla, guarda", async () => {
    const viejo = await formularioEscuela();
    await guardarFamilia();
    await expect(actualizarFichaMedica(escuela, viejo)).rejects.toThrow(CAMBIO);
    await actualizarFichaMedica(escuela, await formularioEscuela({ alergias: "Látex" }));
    expect(jugador().alergias).toBe("Látex");
  });
});

describe("cuenta de familia con el correo sin verificar (p. ej. tras un reinicio de clave)", () => {
  beforeEach(async () => {
    await autorizar();
    await guardarFamilia();
    await registrarMedicion(familia, medicion("2026-01-05"));
    datos.users[0].emailVerificado = false;
  });

  it("no ve la ficha ni el historial, y sabe qué le falta", async () => {
    const [salud] = await obtenerSaludDeMisJugadores(familia);
    expect(salud).toMatchObject({
      requiereVerificarCorreo: true,
      autorizada: true,
      medica: null,
    });
    expect(salud.fisica.mediciones).toEqual([]);
    expect(JSON.stringify(salud)).not.toContain("Penicilina");
    await expect(obtenerFichaFisica(familia, "j1")).rejects.toThrow("verifica tu correo");
  });

  it("no edita ni registra ni elimina", async () => {
    const formulario = { ...ficha, alergias: "Otra", huella: "x" };
    await expect(actualizarFichaMedicaFamilia(familia, formulario)).rejects.toThrow(
      "verifica tu correo",
    );
    for (const intento of [
      () => registrarMedicion(familia, medicion("2026-02-05")),
      () => registrarLesion(familia, lesion),
      () => eliminarMedicion(familia, "j1", datos.mediciones[0].id as string),
    ]) {
      await expect(intento()).rejects.toThrow("verifica tu correo");
    }
    expect(jugador().alergias).toBe("Penicilina");
    expect(datos.mediciones).toHaveLength(1);
    expect(datos.lesiones).toEqual([]);
  });

  it("sí puede retirar la autorización", async () => {
    await revocar();
    expect(jugador().autorizaDatosSalud).toBe(false);
  });
});

describe("vínculo por confirmar: el jugador no existe para esa cuenta", () => {
  beforeEach(() => {
    Object.assign(jugador(), {
      cuentaUserId: null,
      vinculoPorConfirmarDesde: dia("2026-12-01"),
      autorizaDatosSalud: true,
      saludDecididaPorFamiliaEn: dia("2026-11-01"),
      alergias: "Polen",
      contactoEmergenciaNombre: "Rosa Pérez",
    });
    datos.mediciones.push({
      id: "m1",
      escuelaId: "esc1",
      jugadorId: "j1",
      fecha: dia("2026-01-05"),
      estaturaCm: 140,
      pesoKg: null,
      porFamilia: true,
    });
  });

  it("no aparece en la salud, los avisos ni la privacidad", async () => {
    await expect(obtenerSaludDeMisJugadores(familia)).resolves.toEqual([]);
    await expect(listarSaludPorAutorizar(familia)).resolves.toEqual([]);
    await expect(obtenerPrivacidadDeMisJugadores(familia)).resolves.toEqual([]);
  });

  it("no lee, no autoriza, no retira y no edita", async () => {
    const formulario = { ...ficha, huella: "x" };
    for (const intento of [
      () => obtenerFichaFisica(familia, "j1"),
      autorizar,
      revocar,
      () => actualizarFichaMedicaFamilia(familia, formulario),
      () => registrarMedicion(familia, medicion("2026-02-05")),
      () => registrarLesion(familia, lesion),
      () => eliminarMedicion(familia, "j1", "m1"),
    ]) {
      await expect(intento()).rejects.toBeInstanceOf(TenantMismatchError);
    }
    expect(jugador()).toMatchObject({ autorizaDatosSalud: true, alergias: "Polen" });
    expect(datos.mediciones).toHaveLength(1);
    expect(datos.audit).toEqual([]);
  });

  it("un hermano ya confirmado sigue completo", async () => {
    datos.jugadores.push({
      ...jugador(),
      id: "j2",
      nombre: "Sofía",
      vinculoPorConfirmarDesde: null,
    });
    const salud = await obtenerSaludDeMisJugadores(familia);
    expect(salud.map((s) => s.jugadorId)).toEqual(["j2"]);
    expect(salud[0].medica).toMatchObject({ alergias: "Polen" });
  });

  it("la marca es de quien reclamó: la cuenta propia del jugador sigue igual", async () => {
    Object.assign(jugador(), { padreUserId: "u-reclama", cuentaUserId: "u-fam" });
    const [salud] = await obtenerSaludDeMisJugadores(familia);
    expect(salud.medica).toMatchObject({ alergias: "Polen" });
  });

  it("confirmado, todo vuelve a estar disponible", async () => {
    jugador().vinculoPorConfirmarDesde = null;
    const [salud] = await obtenerSaludDeMisJugadores(familia);
    expect(salud.medica).toMatchObject({ alergias: "Polen" });
    expect(salud.fisica.mediciones).toHaveLength(1);
  });
});

describe("a quién se le pide la autorización", () => {
  const pendientes = () => listarSaludPorAutorizar(familia);

  it("a toda familia que todavía no ha decidido, con o sin registro de la escuela", async () => {
    await expect(pendientes()).resolves.toEqual([{ jugadorId: "j1", nombre: "Lucas" }]);
    jugador().autorizaDatosSalud = true;
    await expect(pendientes()).resolves.toEqual([{ jugadorId: "j1", nombre: "Lucas" }]);
  });

  it("no después de decidir, sea cual sea la respuesta", async () => {
    await autorizar();
    await expect(pendientes()).resolves.toEqual([]);
    await revocar();
    await expect(pendientes()).resolves.toEqual([]);
  });

  it("solo a la familia, y solo por hijos de su escuela", async () => {
    await expect(listarSaludPorAutorizar(escuela)).rejects.toBeInstanceOf(ForbiddenError);
    jugador().escuelaId = "otra";
    await expect(pendientes()).resolves.toEqual([]);
  });
});

describe("la escuela y el entrenador se enteran", () => {
  const texto = () => JSON.stringify(datos.avisos);

  it("cuando la familia cambia la ficha médica, sin detalles de salud", async () => {
    await autorizar();
    expect(datos.avisos).toEqual([]);
    await guardarFamilia();
    expect(datos.avisos).toEqual([
      expect.objectContaining({
        userId: "u-esc",
        titulo: "La familia actualizó la ficha médica",
        url: "/escuela/jugadores?q=Garc%C3%ADa",
      }),
      expect.objectContaining({ userId: "u-dt", url: "/dt/jugadores/j1" }),
    ]);
    expect(texto()).toContain("Lucas García");
    expect(texto()).not.toMatch(/Penicilina|Sura|O\+|alergia|3001234567|Rosa/i);
  });

  it("guardar sin cambiar nada no avisa", async () => {
    await autorizar();
    await guardarFamilia();
    datos.avisos.length = 0;
    await guardarFamilia();
    expect(datos.avisos).toEqual([]);
  });

  it("cuando retira la autorización, y solo si había una que valiera", async () => {
    await revocar();
    expect(datos.avisos).toEqual([]);
    registradaPorLaEscuela();
    jugador().saludDecididaPorFamiliaEn = null;
    await revocar();
    expect(datos.avisos).toEqual([]);
    await autorizar();
    await revocar();
    expect(datos.avisos).toHaveLength(2);
    expect(datos.avisos[0]).toMatchObject({
      titulo: "La familia retiró la autorización de datos de salud",
    });
  });

  it("solo a la dirección activa de su escuela y a los entrenadores de su categoría", async () => {
    await autorizar();
    await revocar();
    expect(db.user.findMany).toHaveBeenCalledWith({
      where: {
        escuelaId: "esc1",
        activo: true,
        OR: [
          { rol: "ESCUELA_ADMIN" },
          { rol: "DT", entrenador: { categorias: { some: { categoriaId: "cat1" } } } },
        ],
      },
      select: { id: true, rol: true },
    });
  });

  it("si el aviso falla al retirar, nada queda a medias y el reintento avisa", async () => {
    await autorizar();
    db.notificacion.createMany.mockRejectedValueOnce(new Error("sin base"));
    await expect(revocar()).rejects.toThrow("sin base");
    expect(jugador().autorizaDatosSalud).toBe(true);
    expect(datos.audit).toHaveLength(1);
    await revocar();
    expect(jugador().autorizaDatosSalud).toBe(false);
    expect(datos.avisos).toHaveLength(2);
  });

  it("si el aviso falla al guardar la ficha, el reintento guarda y avisa", async () => {
    await autorizar();
    const formulario = await formularioFamilia();
    db.notificacion.createMany.mockRejectedValueOnce(new Error("sin base"));
    await expect(actualizarFichaMedicaFamilia(familia, formulario)).rejects.toThrow("sin base");
    expect(jugador().alergias).toBeNull();
    await actualizarFichaMedicaFamilia(familia, formulario);
    expect(jugador().alergias).toBe("Penicilina");
    expect(datos.avisos).toHaveLength(2);
  });
});

describe("la familia carga la ficha médica", () => {
  it("sin autorización no se guarda nada", async () => {
    await expect(
      actualizarFichaMedicaFamilia(familia, { ...ficha, huella: "x" }),
    ).rejects.toThrow("autoriza");
    expect(jugador()).toMatchObject({ eps: null, alergias: null });
    expect(datos.audit).toEqual([]);
  });

  it("con autorización guarda salud y contacto, y nada más", async () => {
    await autorizar();
    await guardarFamilia();
    expect(jugador()).toMatchObject({
      eps: "Sura",
      rh: "O+",
      alergias: "Penicilina",
      contactoEmergenciaNombre: "Rosa Pérez",
      // Documento y traslado son de la escuela.
      numeroDocumento: "123",
      autorizaTraslado: true,
    });
    const entrada = datos.audit.at(-1)!;
    expect(entrada).toMatchObject({ accion: "EDITAR_FICHA_MEDICA", actorRol: "JUGADOR" });
    expect(JSON.stringify(entrada)).not.toContain("Penicilina");
  });

  it("no sobre un jugador ajeno", async () => {
    Object.assign(datos.jugadores[1], { autorizaDatosSalud: true });
    await expect(
      actualizarFichaMedicaFamilia(familia, { ...ficha, jugadorId: "ajeno", huella: "x" }),
    ).rejects.toBeInstanceOf(TenantMismatchError);
    expect(datos.jugadores[1].alergias).toBeNull();
  });
});

describe("historial de la familia", () => {
  it("sin autorización no registra", async () => {
    await expect(registrarMedicion(familia, medicion("2026-01-05"))).rejects.toThrow(
      "autoriza",
    );
    await expect(registrarLesion(familia, lesion)).rejects.toBeInstanceOf(ValidationError);
    expect(datos.mediciones).toEqual([]);
    expect(datos.lesiones).toEqual([]);
  });

  it("cada registro dice si lo cargó la familia o la escuela", async () => {
    await autorizar();
    await registrarMedicion(dt, medicion("2026-01-05"));
    await registrarMedicion(familia, medicion("2026-02-05"));
    await registrarLesion(familia, lesion);
    const vista = await obtenerFichaFisica(familia, "j1");
    const porFecha = [...vista.mediciones].sort((a, b) => a.fecha.localeCompare(b.fecha));
    expect(porFecha.map((m) => m.porFamilia)).toEqual([false, true]);
    expect(vista.lesiones.activas[0].porFamilia).toBe(true);
  });

  it("corrige y elimina lo suyo, y lo de la escuela no", async () => {
    await autorizar();
    await registrarMedicion(dt, medicion("2026-01-05"));
    await registrarLesion(escuela, lesion);
    await registrarMedicion(familia, medicion("2026-02-05"));
    await registrarLesion(familia, { ...lesion, descripcion: "Golpe" });
    const [deEscuela, deFamilia] = datos.mediciones.map((m) => m.id as string);
    const [lesionEscuela, lesionFamilia] = datos.lesiones.map((l) => l.id as string);
    const regreso = (lesionId: string) => ({
      jugadorId: "j1",
      lesionId,
      fechaRegreso: dia("2026-03-10"),
    });

    await expect(eliminarMedicion(familia, "j1", deEscuela)).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(eliminarLesion(familia, "j1", lesionEscuela)).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(
      registrarRegresoDeLesion(familia, regreso(lesionEscuela)),
    ).rejects.toBeInstanceOf(NotFoundError);
    expect(datos.mediciones).toHaveLength(2);
    expect(datos.lesiones).toHaveLength(2);
    expect(datos.lesiones[0].fechaRegreso).toBeNull();

    await registrarRegresoDeLesion(familia, regreso(lesionFamilia));
    await eliminarMedicion(familia, "j1", deFamilia);
    await eliminarLesion(familia, "j1", lesionFamilia);
    expect(datos.mediciones.map((m) => m.id)).toEqual([deEscuela]);
    expect(datos.lesiones.map((l) => l.id)).toEqual([lesionEscuela]);
  });

  it("la escuela sigue corrigiendo lo que cargó la familia", async () => {
    await autorizar();
    await registrarMedicion(familia, medicion("2026-02-05"));
    await eliminarMedicion(dt, "j1", datos.mediciones[0].id as string);
    expect(datos.mediciones).toEqual([]);
  });

  it("no sobre un jugador ajeno", async () => {
    Object.assign(datos.jugadores[1], { autorizaDatosSalud: true });
    await expect(
      registrarMedicion(familia, medicion("2026-02-05", "ajeno")),
    ).rejects.toBeInstanceOf(TenantMismatchError);
    expect(datos.mediciones).toEqual([]);
  });
});

describe("lo que ve la familia", () => {
  it("una entrada por cada hijo de su escuela", async () => {
    datos.jugadores.push({ ...jugador(), id: "j2", nombre: "Sofía", cuentaUserId: null });
    const todas = await obtenerSaludDeMisJugadores(familia);
    expect(todas.map((s) => s.jugadorId)).toEqual(["j1", "j2"]);
  });

  it("sin autorización, ni la ficha ni el historial", async () => {
    Object.assign(jugador(), { alergias: "Polen" });
    const [salud] = await obtenerSaludDeMisJugadores(familia);
    expect(salud.medica).toBeNull();
    expect(salud.fisica.mediciones).toEqual([]);
    expect(JSON.stringify(salud)).not.toContain("Polen");
  });

  it("con autorización, solo sus jugadores y sin el documento", async () => {
    await autorizar();
    await guardarFamilia();
    const todas = await obtenerSaludDeMisJugadores(familia);
    expect(todas).toHaveLength(1);
    expect(todas[0].medica).toMatchObject({
      eps: "Sura",
      aptoMedicoVence: "2027-01-31T00:00:00.000Z",
    });
    expect(todas[0].medica).not.toHaveProperty("numeroDocumento");
    expect(todas[0].decididaPorFamiliaEn).toEqual(expect.any(String));
  });
});
