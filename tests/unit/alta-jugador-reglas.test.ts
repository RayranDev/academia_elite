import { describe, it, expect } from "vitest";
import { altaJugadorSchema, altaJugadorDesdeFormData } from "@/lib/validators/alta-jugador";
import {
  alcanceDeRol,
  datosDeJugador,
  datosDeFamilia,
  fichaParaGuardar,
  fichaTieneDatos,
  resolverContactoEmergencia,
  detalleAuditoriaAlta,
} from "@/lib/jugadores/alta";
import { ForbiddenError } from "@/lib/errors";

function alta(campos: Record<string, string>) {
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

const SALUD = {
  tipoDocumento: "TI",
  numeroDocumento: "1023456789",
  eps: "Sura",
  rh: "O+",
  alergias: "Penicilina",
  condicionesMedicas: "Asma",
  aptoMedicoVence: "2027-01-15",
  contactoEmergenciaNombre: "Rosa Pérez",
  contactoEmergenciaTelefono: "3001234567",
  contactoEmergenciaParentesco: "Madre",
  autorizaTraslado: "on",
};

describe("alcanceDeRol", () => {
  it("el DT tiene alcance acotado; escuela y soporte, completo", () => {
    expect(alcanceDeRol("DT")).toBe("DT");
    expect(alcanceDeRol("ESCUELA_ADMIN")).toBe("ESCUELA");
    expect(alcanceDeRol("SUPER_ADMIN")).toBe("ESCUELA");
  });

  it("la familia no da de alta jugadores", () => {
    expect(() => alcanceDeRol("JUGADOR")).toThrow(ForbiddenError);
  });
});

// La escuela no puede autorizar: el alta no recoge datos de salud. Los carga la
// familia, o la escuela después de que la familia autorice.
const DE_SALUD = [
  "eps",
  "rh",
  "alergias",
  "condicionesMedicas",
  "aptoMedicoVence",
  "autorizaDatosSalud",
  "autorizacionDatosSaludEn",
];

describe("el alta no recoge datos de salud ni autorizaciones", () => {
  it.each(["ESCUELA", "DT"] as const)("alcance %s: aunque vengan en el request", (alcance) => {
    const input = alta({ ...SALUD, autorizaDatosSalud: "on" });
    const f = fichaParaGuardar(input, alcance);
    for (const campo of DE_SALUD) {
      expect(input).not.toHaveProperty(campo);
      expect(f).not.toHaveProperty(campo);
    }
  });

  it("documento, emergencia y traslado no son datos de salud: se guardan", () => {
    const f = fichaParaGuardar(alta(SALUD), "ESCUELA");
    expect(f).toMatchObject({
      tipoDocumento: "TI",
      numeroDocumento: "1023456789",
      contactoEmergenciaNombre: "Rosa Pérez",
      autorizaTraslado: true,
    });
  });

  it("el DT no guarda el documento aunque venga en el request", () => {
    const f = fichaParaGuardar(alta(SALUD), "DT");
    expect(f.tipoDocumento).toBeNull();
    expect(f.numeroDocumento).toBeNull();
    expect(f.contactoEmergenciaNombre).toBe("Rosa Pérez");
  });
});

describe("contacto de emergencia", () => {
  const ACUDIENTE = {
    acudienteNombre: "Rosa Pérez",
    acudienteEmail: "rosa@correo.com",
    acudienteTelefono: "3001234567",
    acudienteParentesco: "Madre",
    acudienteAutoriza: "on",
  };

  it("con 'usar acudiente' copia nombre, teléfono y parentesco", () => {
    const c = resolverContactoEmergencia(alta({ ...ACUDIENTE, contactoEsAcudiente: "on" }));
    expect(c).toEqual({
      contactoEmergenciaNombre: "Rosa Pérez",
      contactoEmergenciaTelefono: "3001234567",
      contactoEmergenciaParentesco: "Madre",
    });
  });

  it("lo que el usuario escribió a mano gana sobre el acudiente", () => {
    const c = resolverContactoEmergencia(
      alta({ ...ACUDIENTE, contactoEsAcudiente: "on", contactoEmergenciaNombre: "Tío Juan" }),
    );
    expect(c.contactoEmergenciaNombre).toBe("Tío Juan");
    expect(c.contactoEmergenciaTelefono).toBe("3001234567");
  });

  it("sin 'usar acudiente' no copia nada", () => {
    const c = resolverContactoEmergencia(alta(ACUDIENTE));
    expect(c.contactoEmergenciaNombre).toBeNull();
    expect(c.contactoEmergenciaTelefono).toBeNull();
  });
});

describe("datosDeJugador y datosDeFamilia", () => {
  it("el parentesco del acudiente solo se guarda si hay acudiente", () => {
    expect(datosDeJugador(alta({}))).toMatchObject({ parentescoAcudiente: null });
    // Un parentesco suelto ya cuenta como acudiente y pide nombre y correo (lo
    // rechaza el schema): el camino válido es con el acudiente completo.
    const conAcudiente = alta({
      acudienteNombre: "Rosa",
      acudienteEmail: "rosa@correo.com",
      acudienteParentesco: "Madre",
      acudienteAutoriza: "on",
    });
    expect(datosDeJugador(conAcudiente).parentescoAcudiente).toBe("Madre");
  });

  it("sin acudiente no hay cuenta de familia", () => {
    expect(datosDeFamilia(alta({}))).toBeNull();
  });

  it("con acudiente arma la cuenta con sus datos fiscales opcionales", () => {
    const f = datosDeFamilia(
      alta({
        acudienteNombre: "Rosa Pérez",
        acudienteEmail: "rosa@correo.com",
        acudienteAutoriza: "on",
        acudienteTipoDocumento: "CC",
        acudienteNumeroDocumento: "52123456",
      }),
    );
    expect(f).toEqual({
      nombre: "Rosa Pérez",
      email: "rosa@correo.com",
      telefono: null,
      tipoDocumento: "CC",
      numeroDocumento: "52123456",
      direccion: null,
    });
  });
});

describe("auditoría del alta", () => {
  it("dice qué se cargó pero no copia valores sensibles", () => {
    const ficha = fichaParaGuardar(alta(SALUD), "ESCUELA");
    const detalle = detalleAuditoriaAlta({ ficha, familia: "CREADA", motivoSoporte: "Alta asistida" });
    expect(detalle).toContain("Alta asistida");
    expect(detalle).toContain("ficha=si");
    expect(detalle).toContain("familia=creada");
    expect(detalle).toContain("autorizacionAcudiente=declarada por quien da de alta");
    expect(detalle).not.toContain("salud=");
    for (const valor of ["1023456789", "3001234567"]) expect(detalle).not.toContain(valor);
  });

  it("una ficha vacía se audita como ficha=no", () => {
    const ficha = fichaParaGuardar(alta({}), "ESCUELA");
    expect(fichaTieneDatos(ficha)).toBe(false);
    expect(detalleAuditoriaAlta({ ficha, familia: "NINGUNA" })).toBe("ficha=no · familia=ninguna");
  });
});
