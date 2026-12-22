import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  lesionDesdeFormData,
  lesionSchema,
  medicionDesdeFormData,
  medicionSchema,
  pieHabilDesdeFormData,
  pieHabilSchema,
  regresoLesionDesdeFormData,
  regresoLesionSchema,
} from "@/lib/validators/ficha-fisica";
import { jugadorEditarSchema } from "@/lib/validators/gestion";
import { altaJugadorSchema, altaJugadorDesdeFormData } from "@/lib/validators/alta-jugador";

function form(campos: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(campos)) fd.append(k, v);
  return fd;
}

// 2026-12-21 en Colombia: el "hoy" de los validadores es el de la escuela.
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-21T15:00:00.000Z"));
});
afterEach(() => vi.useRealTimers());

const MEDICION = { jugadorId: "j1", fecha: "2026-12-20", estaturaCm: "142,5", pesoKg: "38.4" };
const medir = (campos: Record<string, string>) =>
  medicionSchema.safeParse(medicionDesdeFormData(form({ ...MEDICION, ...campos })));
const mensaje = (r: { success: boolean; error?: { issues: { message: string }[] } }) =>
  r.success ? null : r.error!.issues[0].message;

describe("medición de estatura y peso", () => {
  it("mapea cada campo del formulario y acepta coma o punto decimal", () => {
    const r = medir({});
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data).toMatchObject({ jugadorId: "j1", estaturaCm: 142.5, pesoKg: 38.4 });
    // Día de almanaque: medianoche UTC del día escrito.
    expect(r.data.fecha.toISOString()).toBe("2026-12-20T00:00:00.000Z");
  });

  it("alcanza con uno de los dos", () => {
    expect(medir({ pesoKg: "" }).success).toBe(true);
    expect(medir({ estaturaCm: "" }).success).toBe(true);
  });

  it("sin estatura ni peso no hay medición", () => {
    expect(mensaje(medir({ estaturaCm: "", pesoKg: "" }))).toBe(
      "Escribe la estatura, el peso o ambos.",
    );
  });

  it.each(["79", "221", "abc", "-140", "1e2"])("rechaza la estatura %s", (v) => {
    expect(mensaje(medir({ estaturaCm: v }))).toBe("Estatura: escribe un valor entre 80 y 220 cm.");
  });

  it.each(["9", "161", "treinta"])("rechaza el peso %s", (v) => {
    expect(mensaje(medir({ pesoKg: v }))).toBe("Peso: escribe un valor entre 10 y 160 kg.");
  });

  it("acepta hoy y rechaza el futuro y los días que no existen", () => {
    expect(medir({ fecha: "2026-12-21" }).success).toBe(true);
    expect(mensaje(medir({ fecha: "2026-12-22" }))).toBe("La fecha no puede ser futura.");
    expect(mensaje(medir({ fecha: "2026-02-31" }))).toBe("Escribe una fecha válida.");
    expect(mensaje(medir({ fecha: "" }))).toBe("Escribe una fecha válida.");
  });
});

const LESION = {
  jugadorId: "j1",
  zona: "RODILLA",
  descripcion: "Golpe en un partido",
  fechaInicio: "2026-12-01",
  fechaRegreso: "",
};
const lesionar = (campos: Record<string, string>) =>
  lesionSchema.safeParse(lesionDesdeFormData(form({ ...LESION, ...campos })));

describe("lesión", () => {
  it("mapea cada campo; sin regreso queda activa", () => {
    const r = lesionar({});
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data).toMatchObject({
      jugadorId: "j1",
      zona: "RODILLA",
      descripcion: "Golpe en un partido",
      fechaRegreso: null,
    });
    expect(r.data.fechaInicio.toISOString()).toBe("2026-12-01T00:00:00.000Z");
  });

  it("la zona sale de una lista cerrada", () => {
    expect(mensaje(lesionar({ zona: "OREJA" }))).toBe("Elige la zona del cuerpo.");
  });

  it("la descripción es obligatoria, corta y sin HTML", () => {
    expect(mensaje(lesionar({ descripcion: "  " }))).toBe("Describe la lesión en pocas palabras.");
    expect(lesionar({ descripcion: "x".repeat(201) }).success).toBe(false);
    expect(lesionar({ descripcion: "<script>alert(1)</script>" }).success).toBe(false);
  });

  it("el regreso no puede ser anterior al inicio ni futuro", () => {
    expect(mensaje(lesionar({ fechaRegreso: "2026-11-30" }))).toBe(
      "El regreso no puede ser anterior al inicio.",
    );
    expect(mensaje(lesionar({ fechaRegreso: "2026-12-22" }))).toBe("La fecha no puede ser futura.");
    expect(lesionar({ fechaRegreso: "2026-12-01" }).success).toBe(true);
  });

  it("registrar el regreso exige la fecha", () => {
    const ok = regresoLesionSchema.safeParse(
      regresoLesionDesdeFormData(
        form({ jugadorId: "j1", lesionId: "l1", fechaRegreso: "2026-12-10" }),
      ),
    );
    expect(ok.success).toBe(true);
    if (ok.success) expect(ok.data).toMatchObject({ jugadorId: "j1", lesionId: "l1" });
    expect(
      regresoLesionSchema.safeParse(
        regresoLesionDesdeFormData(form({ jugadorId: "j1", lesionId: "l1" })),
      ).success,
    ).toBe(false);
  });
});

describe("pie hábil", () => {
  it.each(["DERECHO", "IZQUIERDO", "AMBOS"])("acepta %s", (pie) => {
    const r = pieHabilSchema.safeParse(
      pieHabilDesdeFormData(form({ jugadorId: "j1", pieHabil: pie })),
    );
    expect(r.success && r.data.pieHabil).toBe(pie);
  });

  it("vacío significa sin declarar; otro valor se rechaza", () => {
    const vacio = pieHabilSchema.safeParse(pieHabilDesdeFormData(form({ jugadorId: "j1" })));
    expect(vacio.success && vacio.data.pieHabil).toBe(null);
    expect(
      pieHabilSchema.safeParse(pieHabilDesdeFormData(form({ jugadorId: "j1", pieHabil: "X" })))
        .success,
    ).toBe(false);
  });

  it("viaja en la edición del jugador", () => {
    const base = {
      jugadorId: "j1",
      nombre: "Lucas",
      apellido: "García",
      fechaNacimiento: "2014-03-10",
      posicion: "DEL",
      categoriaId: "cat1",
    };
    const r = jugadorEditarSchema.safeParse({ ...base, pieHabil: "IZQUIERDO" });
    expect(r.success && r.data.pieHabil).toBe("IZQUIERDO");
    const vacio = jugadorEditarSchema.safeParse({ ...base, pieHabil: "" });
    expect(vacio.success && vacio.data.pieHabil).toBe(null);
  });

  it("viaja en el alta del jugador", () => {
    const r = altaJugadorSchema.safeParse(
      altaJugadorDesdeFormData(
        form({
          nombre: "Lucas",
          apellido: "García",
          fechaNacimiento: "2014-03-10",
          posicion: "DEL",
          categoriaId: "cat1",
          pieHabil: "AMBOS",
        }),
      ),
    );
    expect(r.success && r.data.pieHabil).toBe("AMBOS");
  });
});
