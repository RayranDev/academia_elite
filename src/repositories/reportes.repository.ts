import { db } from "@/lib/db";
import { sinFamiliaPorConfirmar } from "@/lib/vinculo";

// Lecturas de los reportes contables (Capa 4). Firma con escuelaId (multi-tenant).

const cuotaConPago = {
  conceptoCobro: { select: { nombre: true } },
  aplicaciones: {
    where: { activa: true },
    select: {
      pago: {
        select: {
          id: true,
          estado: true,
          numeroRecibo: true,
          fechaPago: true,
          reportadoPor: true,
          medios: { select: { medio: true, referencia: true } },
          aplicaciones: { select: { membresia: { select: { jugadorId: true } } } },
        },
      },
    },
  },
} as const;

/** Lo que entró según el libro de pagos, por la fecha en que entró. */
export function pagosAprobadosEnRango(escuelaId: string, desde: Date, hasta: Date) {
  return db.pago.findMany({
    where: { escuelaId, estado: "APROBADO", fechaPago: { gte: desde, lt: hasta } },
    include: {
      medios: true,
      aplicaciones: {
        include: {
          membresia: {
            select: {
              jugadorId: true,
              periodo: true,
              conceptoCobro: { select: { nombre: true } },
            },
          },
        },
      },
    },
  });
}

/**
 * Cuotas saldadas en el rango SIN un pago aprobado detrás: lo cobrado antes de
 * que existiera el libro de pagos. Sin esto, esos meses saldrían vacíos.
 */
export function cuotasPagadasSinPago(escuelaId: string, desde: Date, hasta: Date) {
  return db.membresia.findMany({
    where: {
      escuelaId,
      estado: "PAGADA",
      pagadaEn: { gte: desde, lt: hasta },
      aplicaciones: { none: { activa: true, pago: { estado: "APROBADO" } } },
    },
    include: { conceptoCobro: { select: { nombre: true } } },
  });
}

/** Todo lo que la escuela tiene por cobrar, vencido o no. */
export function cuotasPorCobrar(escuelaId: string) {
  return db.membresia.findMany({
    where: { escuelaId, estado: { not: "PAGADA" } },
    include: cuotaConPago,
  });
}

export function cuotasDeJugadores(escuelaId: string, jugadorIds: string[]) {
  if (jugadorIds.length === 0) return Promise.resolve([]);
  return db.membresia.findMany({
    where: { escuelaId, jugadorId: { in: jugadorIds } },
    include: cuotaConPago,
    orderBy: [{ periodo: "desc" }],
  });
}

/**
 * Jugadores con lo justo para llamar a cobrar. Quien espera que la escuela
 * confirme su vínculo no es (todavía) a quien se le cobra.
 */
export async function contactosDeCobro(escuelaId: string, jugadorIds: string[]) {
  if (jugadorIds.length === 0) return [];
  const filas = await db.jugador.findMany({
    where: { escuelaId, id: { in: jugadorIds } },
    select: {
      id: true,
      nombre: true,
      apellido: true,
      categoria: { select: { nombre: true } },
      vinculoPorConfirmarDesde: true,
      padre: { select: { nombre: true, telefono: true, email: true, bloqueado: true } },
      cuentaUser: { select: { telefono: true, email: true, bloqueado: true } },
    },
  });
  return filas.map(sinFamiliaPorConfirmar);
}

/** Un pago que tiene (o tuvo) recibo: aprobado, o anulado después de aprobado. */
export function pagoConRecibo(escuelaId: string, id: string) {
  return db.pago.findFirst({
    where: { id, escuelaId, estado: { in: ["APROBADO", "ANULADO"] } },
    include: {
      medios: true,
      escuela: { select: { nombre: true } },
      aplicaciones: {
        include: {
          membresia: {
            select: {
              jugadorId: true,
              periodo: true,
              conceptoCobro: { select: { nombre: true } },
            },
          },
        },
      },
    },
  });
}
