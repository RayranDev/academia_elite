import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import type { EstadoCuota } from "@/lib/cobranza";
import { hoyISO } from "@/lib/fecha-calendario";

// Repositorio de membresías / cuotas (Capa 4). Firma con escuelaId (multi-tenant).
// El modelo Membresia no tiene relación Prisma a Jugador: los nombres se
// resuelven aparte con obtenerJugadoresMinimos.

/**
 * `Membresia.pagadaEn` es DÍA DE ALMANAQUE, no instante — mismo criterio que
 * `Pago.fechaPago`, que es de donde sale cuando la cuota se paga a través de un
 * `Pago` (`aprobarPago`/`crearPago` en `pago.repository.ts` escriben ahí
 * `fechaPago` directo). Acá se sella "hoy" con el mismo formato (medianoche UTC
 * del día de la escuela) para que las dos rutas de escritura llenen la MISMA
 * columna con el MISMO tipo de dato — antes esta ruta guardaba `new Date()`
 * (un instante real) mientras la otra guardaba un día de almanaque, y una sola
 * columna con dos semánticas distintas es exactamente lo que AGENTS.md §6 pide
 * evitar: cualquier componente que la lea acierta para una mitad de las filas
 * y se equivoca un día para la otra.
 */
function diaEscuelaComoUTC(): Date {
  return new Date(`${hoyISO()}T00:00:00.000Z`);
}

/**
 * Traduce el estado DERIVADO (`estadoEfectivo`) a una condición sobre las
 * columnas reales `estado`/`periodo`. VENCIDA no siempre está guardada (A.3):
 * una PENDIENTE de un período ya cerrado también cuenta. Mismo criterio que
 * `estadoEfectivo` — filtrar por estado en una lista no puede dar un número
 * distinto al que ya muestra `estadoEfectivo` fila por fila.
 */
export function condicionEstadoEfectivo(
  estado: EstadoCuota,
  periodoActual: string,
): Prisma.MembresiaWhereInput {
  if (estado === "PAGADA") return { estado: "PAGADA" };
  if (estado === "VENCIDA") {
    return {
      OR: [
        { estado: "VENCIDA" },
        { estado: "PENDIENTE", periodo: { lt: periodoActual } },
      ],
    };
  }
  // PENDIENTE derivado: guardado PENDIENTE Y el período todavía no cerró.
  return { estado: "PENDIENTE", periodo: { gte: periodoActual } };
}

/** Filtros comunes a `listarMembresias` y `contarMembresias`. */
interface FiltrosMembresia {
  periodo?: string;
  jugadorId?: string;
  /** Estado DERIVADO, con el período contra el que se decide si ya venció. */
  estadoEfectivo?: { estado: EstadoCuota; periodoActual: string };
}

/**
 * Arma el `AND` de filtros. AND explícito, no spread de objetos:
 * la condición de VENCIDA puede traer su propio `periodo: { lt: ... }`, y
 * un spread lo pisaría si el usuario también filtra por un `periodo` exacto
 * al mismo tiempo.
 */
function condicionesMembresia(
  escuelaId: string,
  filtros: FiltrosMembresia,
): Prisma.MembresiaWhereInput[] {
  const AND: Prisma.MembresiaWhereInput[] = [{ escuelaId }];
  if (filtros.periodo) AND.push({ periodo: filtros.periodo });
  if (filtros.jugadorId) AND.push({ jugadorId: filtros.jugadorId });
  if (filtros.estadoEfectivo) {
    const { estado, periodoActual } = filtros.estadoEfectivo;
    AND.push(condicionEstadoEfectivo(estado, periodoActual));
  }
  return AND;
}

export function listarMembresias(
  escuelaId: string,
  filtros: FiltrosMembresia & { skip?: number; take?: number } = {},
) {
  return db.membresia.findMany({
    where: { AND: condicionesMembresia(escuelaId, filtros) },
    orderBy: [{ periodo: "desc" }],
    // El nombre del concepto viaja con la fila: es lo que muestra la tabla, y
    // resolverlo aparte obligaría a un segundo query por página. Lo mismo el
    // pago que la cubre hoy (a lo sumo uno activo, por el índice único parcial):
    // es la fuente de verdad del cobro.
    include: {
      conceptoCobro: { select: { id: true, nombre: true } },
      aplicaciones: {
        where: { activa: true },
        select: {
          pago: {
            select: {
              id: true,
              estado: true,
              fechaPago: true,
              medios: { select: { medio: true, referencia: true } },
              _count: { select: { aplicaciones: true } },
            },
          },
        },
      },
    },
    skip: filtros.skip,
    take: filtros.take,
  });
}

export function contarMembresias(escuelaId: string, filtros: FiltrosMembresia = {}) {
  return db.membresia.count({
    where: { AND: condicionesMembresia(escuelaId, filtros) },
  });
}

export function obtenerMembresia(escuelaId: string, id: string) {
  return db.membresia.findFirst({
    where: { id, escuelaId },
    include: {
      aplicaciones: {
        where: { activa: true },
        select: { pago: { select: { id: true, estado: true } } },
      },
    },
  });
}

/**
 * Crea la cuota de un jugador para un período y concepto, o corrige su precio.
 * Nunca toca el estado: una cuota nace PENDIENTE y solo la mueve un cobro.
 *
 * Devuelve `false` sin escribir nada si la cuota ya está saldada o tiene un
 * pago encima y el precio que llega es distinto: cambiarlo dejaría el pago
 * registrado sin coincidir con lo que la cuota dice que costó.
 *
 * Lee antes de escribir, en la misma transacción. El `where` va escrito entero
 * en cada llamada y no extraído a una variable: el test guardián de aislamiento
 * (`tests/unit/aislamiento-tenant.test.ts`) lee el código, y con la clave en una
 * variable no puede ver el `escuelaId`.
 */
export function guardarCuota(
  escuelaId: string,
  jugadorId: string,
  periodo: string,
  conceptoId: string,
  precio: { monto: number | null; descuento: number | null },
): Promise<boolean> {
  return db.$transaction(async (tx) => {
    const actual = await tx.membresia.findUnique({
      where: {
        escuelaId_jugadorId_periodo_conceptoId: {
          escuelaId,
          jugadorId,
          periodo,
          conceptoId,
        },
      },
      include: { aplicaciones: { where: { activa: true }, select: { pagoId: true } } },
    });
    if (actual) {
      if (actual.estado === "PAGADA" || actual.aplicaciones.length > 0) {
        const igual = (a: { toString(): string } | null, b: number | null) =>
          (a == null ? null : Number(a.toString())) === b;
        return igual(actual.monto, precio.monto) && igual(actual.descuento, precio.descuento);
      }
      // La condición se repite en la escritura: un cobro que entre entre la
      // lectura y este punto no puede quedar con el precio cambiado.
      const { count } = await tx.membresia.updateMany({
        where: {
          id: actual.id,
          escuelaId,
          estado: { not: "PAGADA" },
          aplicaciones: { none: { activa: true } },
        },
        data: precio,
      });
      return count > 0;
    }
    await tx.membresia.upsert({
      where: {
        escuelaId_jugadorId_periodo_conceptoId: {
          escuelaId,
          jugadorId,
          periodo,
          conceptoId,
        },
      },
      update: precio,
      create: { escuelaId, jugadorId, periodo, conceptoId, ...precio },
    });
    return true;
  });
}

/**
 * Da por saldada una cuota que no mueve plata (beca total, neto 0): no hay pago
 * que registrar porque no hubo ninguno. Todo lo demás se cobra con un `Pago`.
 */
export function saldarCuotaSinCosto(escuelaId: string, id: string) {
  return db.membresia.updateMany({
    where: { id, escuelaId, estado: { not: "PAGADA" }, aplicaciones: { none: { activa: true } } },
    data: { estado: "PAGADA", pagadaEn: diaEscuelaComoUTC() },
  });
}

/**
 * Devuelve a PENDIENTE una cuota saldada SIN pago detrás (datos anteriores al
 * libro de pagos, o becas). La condición viaja en el `where`: si mientras tanto
 * le apareció un pago, no la toca y ese pago se anula por su camino.
 */
export function revertirCuotaSinPago(escuelaId: string, id: string) {
  return db.membresia.updateMany({
    where: { id, escuelaId, estado: "PAGADA", aplicaciones: { none: { activa: true } } },
    data: { estado: "PENDIENTE", pagadaEn: null, medioPago: null, referenciaPago: null },
  });
}

/**
 * Ids de los jugadores que YA tienen cuota de ese período y concepto. Sirve para
 * informar con precisión qué se creó y qué no; la garantía de idempotencia sigue
 * viviendo en el unique (`crearMembresiasFaltantes`), no en este chequeo previo.
 */
export async function jugadoresConCuota(
  escuelaId: string,
  periodo: string,
  conceptoId: string,
): Promise<Set<string>> {
  const rows = await db.membresia.findMany({
    where: { escuelaId, periodo, conceptoId },
    select: { jugadorId: true },
  });
  return new Set(rows.map((r) => r.jugadorId));
}

/**
 * Crea de una sola vez las cuotas que faltan, sin tocar las que ya existen.
 *
 * Usa `createMany({ skipDuplicates })` y NO un upsert: un upsert pisaría el monto
 * y el estado de una cuota YA PAGADA. El unique
 * (escuelaId, jugadorId, periodo, conceptoId) hace el filtrado en la base, así que
 * volver a generar el mismo mes es idempotente por construcción — no hay ventana
 * de carrera entre "consultar qué falta" y "crear".
 *
 * Devuelve cuántas filas se crearon realmente.
 */
export async function crearMembresiasFaltantes(
  escuelaId: string,
  filas: {
    jugadorId: string;
    periodo: string;
    conceptoId: string;
    monto: number | null;
    descuento: number | null;
  }[],
): Promise<number> {
  if (filas.length === 0) return 0;
  const res = await db.membresia.createMany({
    data: filas.map((f) => ({ escuelaId, ...f })),
    skipDuplicates: true,
  });
  return res.count;
}

/** Cantidad de cuotas por estado en la escuela (un solo query, para el dashboard). */
export function contarMembresiasPorEstado(escuelaId: string) {
  return db.membresia.groupBy({
    by: ["estado"],
    where: { escuelaId },
    _count: { _all: true },
  });
}

/**
 * Cuotas PENDIENTE cuyo período ya cerró: son las que están vencidas de hecho
 * aunque nadie las haya marcado (A.3). La comparación es textual porque
 * "AAAA-MM" con mes de dos dígitos ordena igual como texto que como fecha.
 */
export function contarPendientesDeMesesCerrados(escuelaId: string, periodoActual: string) {
  return db.membresia.count({
    where: { escuelaId, estado: "PENDIENTE", periodo: { lt: periodoActual } },
  });
}

/** Cuotas impagas de la escuela con lo justo para calcular la deuda. */
export function cuotasImpagas(escuelaId: string) {
  return db.membresia.findMany({
    where: { escuelaId, estado: { not: "PAGADA" } },
    select: {
      jugadorId: true,
      periodo: true,
      conceptoId: true,
      estado: true,
      monto: true,
      descuento: true,
    },
  });
}

/**
 * Cuotas impagas de un conjunto acotado de jugadores (una página de la lista, no
 * toda la escuela). Mismo shape que `cuotasImpagas`, para que ambas alimenten
 * `estadoCuenta` sin conversión extra.
 */
export function cuotasImpagasDeJugadores(escuelaId: string, jugadorIds: string[]) {
  if (jugadorIds.length === 0) return Promise.resolve([]);
  return db.membresia.findMany({
    where: { escuelaId, jugadorId: { in: jugadorIds }, estado: { not: "PAGADA" } },
    select: {
      jugadorId: true,
      periodo: true,
      conceptoId: true,
      estado: true,
      monto: true,
      descuento: true,
    },
  });
}

/** Familias (rol JUGADOR) con el acceso bloqueado en la escuela. */
export function contarFamiliasBloqueadas(escuelaId: string) {
  return db.user.count({
    where: { escuelaId, rol: "JUGADOR", bloqueado: true },
  });
}

/**
 * Suma de ingresos (monto − descuento) de las cuotas PAGADA con `pagadaEn`
 * dentro de `[desde, hasta)`. No es un `aggregate`: Prisma no resta dos
 * columnas Decimal en el agregado, así que se traen las filas y se suma en JS.
 */
export async function sumaIngresosDelPeriodo(
  escuelaId: string,
  desde: Date,
  hasta: Date,
): Promise<number> {
  const filas = await db.membresia.findMany({
    where: { escuelaId, estado: "PAGADA", pagadaEn: { gte: desde, lt: hasta } },
    select: { monto: true, descuento: true },
  });
  return filas.reduce(
    (total, m) =>
      total + Number(m.monto?.toString() ?? "0") - Number(m.descuento?.toString() ?? "0"),
    0,
  );
}
