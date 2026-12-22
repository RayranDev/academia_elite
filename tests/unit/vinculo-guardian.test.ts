/**
 * Guardián del vínculo por confirmar: hasta que la escuela lo apruebe, la cuenta
 * que reclamó a un jugador no ve NADA de él. La regla vive en `lib/vinculo`; estos
 * tests fallan si aparece un camino nuevo que llegue a un jugador por su familia
 * sin pasar por ahí.
 */
import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import {
  cuentasDelJugador,
  dondeEsDeLaCuenta,
  esDeLaCuenta,
  sinFamiliaPorConfirmar,
} from "@/lib/vinculo";

const SRC = path.join(process.cwd(), "src");
const REGLA = "lib/vinculo.ts";

const archivos = (dir: string): string[] =>
  readdirSync(dir).flatMap((nombre) => {
    if (nombre === "generated") return [];
    const ruta = path.join(dir, nombre);
    if (statSync(ruta).isDirectory()) return archivos(ruta);
    return /\.tsx?$/.test(ruta) ? [ruta] : [];
  });

/** Código sin comentarios de línea ni bloques, por archivo (ruta relativa a src). */
const codigo = new Map(
  archivos(SRC).map((ruta) => [
    path.relative(SRC, ruta).replace(/\\/g, "/"),
    readFileSync(ruta, "utf8")
      .split(/\r?\n/)
      .filter((l) => !/^\s*(\/\/|\/\*|\*)/.test(l)),
  ]),
);

const cuantas = (lineas: string[], patron: RegExp) => lineas.filter((l) => patron.test(l)).length;

/** Todo lo que une una cuenta con un jugador. */
const VINCULO =
  /padreUserId|cuentaUserId|\bpadre:|cuentaUser:|jugadorCuenta|\bjugadores:\s*\{(?!\s*(id|total):)/;

/**
 * Lugares revisados, con cuántas líneas tocan el vínculo y por qué no lo saltan.
 * Si este test falla: la consulta o comparación nueva tiene que usar
 * `lib/vinculo` (o excluir `vinculoPorConfirmarDesde`), y recién entonces se
 * actualiza el número.
 */
const REVISADOS: Record<string, [lineas: number, razon: string]> = {
  "lib/auth/session.ts": [1, "cuenta PROPIA del jugador (cuentaUserId), que no se confirma"],
  "repositories/evento.repository.ts": [2, "selecciona con el marcador; quien usa las filas pasa por cuentasDelJugador"],
  "repositories/jugador.repository.ts": [16, "alta por la escuela (confirmada), lecturas del personal con sinFamiliaPorConfirmar y el retiro de reclamos pendientes al anular una clave"],
  "repositories/registro.repository.ts": [4, "crea los vínculos: hijo nuevo confirmado, reclamo por confirmar"],
  "repositories/reportes.repository.ts": [2, "contactos de cobro, filtrados con sinFamiliaPorConfirmar"],
  "repositories/user.repository.ts": [3, "decide la pantalla de espera a partir del marcador"],
  "repositories/vinculo.repository.ts": [17, "la confirmación misma: solo lo pendiente; lee y exige su correo verificado; el pedido de una cuenta que suma otro jugador (solo uno sin acudiente, compare-and-set; exige un hijo aprobado y confirmado), su cancelación (solo lo pendiente y propio) y los hijos ya confirmados de quien pide, que se leen para que la escuela vea que la cuenta ya existía"],
  "services/registro.service.ts": [1, "rechaza reclamar un jugador que ya tiene acudiente"],
};

describe("caminos que llegan a un jugador por su familia", () => {
  const tocan = [...codigo]
    .filter(([archivo, lineas]) => archivo !== REGLA && cuantas(lineas, VINCULO) > 0)
    .map(([archivo, lineas]) => [archivo, cuantas(lineas, VINCULO)] as const);

  it("son exactamente los revisados", () => {
    expect(Object.fromEntries(tocan)).toEqual(
      Object.fromEntries(Object.entries(REVISADOS).map(([a, [n]]) => [a, n])),
    );
  });

  it("nadie compara el acudiente o la cuenta a mano", () => {
    const aMano = /[!=]==?\s*[\w?.]*\.(padreUserId|cuentaUserId)\b|\.(padreUserId|cuentaUserId)\s*[!=]==?/;
    const culpables = [...codigo].filter(([a, l]) => a !== REGLA && cuantas(l, aMano) > 0);
    expect(culpables.map(([a]) => a)).toEqual([]);
  });

  it("quien selecciona al acudiente selecciona también si está por confirmar", () => {
    const faltan = [...codigo].filter(
      ([a, l]) =>
        a !== REGLA &&
        cuantas(l, /padreUserId: true/) > cuantas(l, /vinculoPorConfirmarDesde: true/),
    );
    expect(faltan.map(([a]) => a)).toEqual([]);
  });

  it("solo la gestión de la propia cuenta deja pasar a quien espera", () => {
    const abren = [...codigo]
      .filter(([, l]) => cuantas(l, /permitirVinculoPendiente: true/) > 0)
      .map(([a, l]) => [a, cuantas(l, /permitirVinculoPendiente: true/)]);
    expect(Object.fromEntries(abren)).toEqual({
      "actions/gestion.actions.ts": 1, // cambiar la contraseña
      "actions/recuperacion.actions.ts": 2, // verificar el correo
      "app/esperando-confirmacion/page.tsx": 1,
    });
  });
});

describe("la regla", () => {
  const pendiente = {
    padreUserId: "familia",
    cuentaUserId: "propia",
    vinculoPorConfirmarDesde: new Date(),
  };

  it("un acudiente por confirmar no es de la cuenta ni recibe avisos", () => {
    expect(esDeLaCuenta("familia", pendiente)).toBe(false);
    expect(cuentasDelJugador(pendiente)).toEqual(["propia"]);
    expect(sinFamiliaPorConfirmar({ ...pendiente, padre: { nombre: "X" } }).padre).toBeNull();
  });

  it("confirmado, sí", () => {
    const confirmado = { ...pendiente, vinculoPorConfirmarDesde: null };
    expect(esDeLaCuenta("familia", confirmado)).toBe(true);
    expect(cuentasDelJugador(confirmado)).toEqual(["familia", "propia"]);
  });

  it("la condición de consulta excluye lo pendiente", () => {
    expect(dondeEsDeLaCuenta("familia").OR[0]).toEqual({
      padreUserId: "familia",
      vinculoPorConfirmarDesde: null,
    });
  });
});

/** La autorización de salud solo vale si la dio la familia: una sola lectura. */
describe("autorización de salud", () => {
  it("nadie lee la casilla suelta fuera de su regla", () => {
    const culpables = [...codigo].filter(
      ([a, l]) => a !== "lib/salud-autorizacion.ts" && cuantas(l, /\.autorizaDatosSalud\b/) > 0,
    );
    expect(culpables.map(([a]) => a)).toEqual([]);
  });
});
