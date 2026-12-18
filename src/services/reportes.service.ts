import type { AuthContext } from "@/lib/auth/context";
import { requireRole, requireEscuela } from "@/lib/auth/guards";
import { NotFoundError } from "@/lib/errors";
import {
  pagosAprobadosEnRango,
  cuotasPagadasSinPago,
  cuotasPorCobrar,
  cuotasDeJugadores,
  contactosDeCobro,
  pagoConRecibo,
} from "@/repositories/reportes.repository";
import { listarEgresos } from "@/repositories/egreso.repository";
import { listarHijos, obtenerJugadoresMinimos } from "@/repositories/jugador.repository";
import { primerDiaMesSiguiente } from "@/services/egreso.service";
import { estadoEfectivo, netoCuota, periodoDe } from "@/lib/cobranza";
import { diaDeISO, hoyISO } from "@/lib/fecha-calendario";
import {
  armarLibroCaja,
  diasVencida,
  tramoDe,
  sumarPlata,
  TRAMOS_ANTIGUEDAD,
  type LibroCaja,
  type Movimiento,
} from "@/lib/reportes";
import { etiquetaConceptoEgreso } from "@/lib/validators/egreso";

/** `Decimal` de Prisma nunca sale hacia la UI (AGENTS.md §4). */
function aNumero(valor: { toString(): string } | null): number | null {
  return valor == null ? null : Number(valor.toString());
}

const dia = (fecha: Date) => diaDeISO(fecha.toISOString());

const unir = (valores: (string | null)[]) =>
  [...new Set(valores.filter((v): v is string => !!v))].join(" + ") || null;

function nombrePorId(jugadores: { id: string; nombre: string; apellido: string }[]) {
  return new Map(jugadores.map((j) => [j.id, `${j.nombre} ${j.apellido}`]));
}

function netoDe(m: {
  periodo: string;
  conceptoId: string;
  estado: string;
  monto: { toString(): string } | null;
  descuento: { toString(): string } | null;
}): number | null {
  return netoCuota({
    periodo: m.periodo,
    conceptoId: m.conceptoId,
    estado: m.estado,
    monto: aNumero(m.monto),
    descuento: aNumero(m.descuento),
  });
}

/**
 * Todo lo que entró y salió en un mes `AAAA-MM`, por la fecha real del
 * movimiento (no por el mes de la cuota), con saldo y total por medio de pago.
 * Cada medio de un pago es una línea: es lo que se cuadra contra Nequi o el banco.
 */
export async function libroDeCaja(ctx: AuthContext, mes: string): Promise<LibroCaja> {
  requireRole(ctx, ["ESCUELA_ADMIN"]);
  const escuelaId = requireEscuela(ctx);
  const desde = new Date(`${mes}-01T00:00:00.000Z`);
  const hasta = primerDiaMesSiguiente(desde);

  const [pagos, sinPago, egresos] = await Promise.all([
    pagosAprobadosEnRango(escuelaId, desde, hasta),
    cuotasPagadasSinPago(escuelaId, desde, hasta),
    listarEgresos(escuelaId, { desde, hasta }),
  ]);

  const ids = [
    ...new Set([
      ...pagos.flatMap((p) => p.aplicaciones.map((a) => a.membresia.jugadorId)),
      ...sinPago.map((m) => m.jugadorId),
    ]),
  ];
  const nombres = nombrePorId(
    ids.length > 0 ? await obtenerJugadoresMinimos(escuelaId, ids) : [],
  );
  const nombre = (id: string) => nombres.get(id) ?? "Jugador no disponible";

  const movimientos: Movimiento[] = [];
  for (const p of pagos) {
    const jugadores = [...new Set(p.aplicaciones.map((a) => nombre(a.membresia.jugadorId)))];
    const cuotas = p.aplicaciones.map(
      (a) => `${a.membresia.conceptoCobro.nombre} ${a.membresia.periodo}`,
    );
    for (const medio of p.medios) {
      movimientos.push({
        id: medio.id,
        fecha: dia(p.fechaPago),
        tipo: "INGRESO",
        detalle: `${jugadores.join(" y ")}: ${cuotas.join(", ")}`,
        medio: medio.medio,
        referencia: medio.referencia,
        monto: aNumero(medio.monto) as number,
      });
    }
  }
  for (const m of sinPago) {
    const neto = netoDe(m) ?? 0;
    if (neto <= 0 || !m.pagadaEn) continue; // una beca total no movió plata
    movimientos.push({
      id: m.id,
      fecha: dia(m.pagadaEn),
      tipo: "INGRESO",
      detalle: `${nombre(m.jugadorId)}: ${m.conceptoCobro.nombre} ${m.periodo}`,
      medio: m.medioPago,
      referencia: m.referenciaPago,
      monto: neto,
    });
  }
  for (const e of egresos) {
    movimientos.push({
      id: e.id,
      fecha: dia(e.fecha),
      tipo: "EGRESO",
      detalle: [etiquetaConceptoEgreso(e.concepto), e.descripcion].filter(Boolean).join(": "),
      medio: e.medioPago,
      referencia: e.referenciaPago,
      monto: aNumero(e.monto) as number,
    });
  }

  return armarLibroCaja(movimientos);
}

export interface FilaCarteraDTO {
  jugadorId: string;
  jugadorNombre: string;
  categoriaNombre: string;
  acudiente: string | null;
  telefono: string | null;
  email: string | null;
  /** Vencido, por antigüedad (mismo orden que `TRAMOS_ANTIGUEDAD`). */
  tramos: number[];
  vencido: number;
  porVencer: number;
  /** De lo anterior, cuánto tiene un pago reportado esperando revisión. */
  enRevision: number;
  cuotasSinMonto: number;
  /** Días de la deuda vencida más vieja (0 si no hay). */
  diasMasAntiguo: number;
  bloqueado: boolean;
}

export interface CarteraDTO {
  filas: FilaCarteraDTO[];
  tramos: number[];
  vencido: number;
  porVencer: number;
}

/**
 * Cuentas por cobrar AL DÍA DE HOY, una fila por jugador con el contacto de su
 * familia y la deuda por antigüedad. Arriba queda a quién llamar primero.
 */
export async function carteraPorEdades(ctx: AuthContext): Promise<CarteraDTO> {
  requireRole(ctx, ["ESCUELA_ADMIN"]);
  const escuelaId = requireEscuela(ctx);
  const ahora = new Date();
  const hoy = hoyISO(ahora);

  const cuotas = await cuotasPorCobrar(escuelaId);
  const jugadores = await contactosDeCobro(escuelaId, [
    ...new Set(cuotas.map((c) => c.jugadorId)),
  ]);

  const filas = new Map<string, FilaCarteraDTO>(
    jugadores.map((j) => {
      const familia = j.padre ?? j.cuentaUser;
      return [
        j.id,
        {
          jugadorId: j.id,
          jugadorNombre: `${j.apellido}, ${j.nombre}`,
          categoriaNombre: j.categoria.nombre,
          acudiente: j.padre?.nombre ?? null,
          telefono: familia?.telefono ?? null,
          email: familia?.email ?? null,
          tramos: TRAMOS_ANTIGUEDAD.map(() => 0),
          vencido: 0,
          porVencer: 0,
          enRevision: 0,
          cuotasSinMonto: 0,
          diasMasAntiguo: 0,
          bloqueado: !!(j.padre?.bloqueado || j.cuentaUser?.bloqueado),
        },
      ];
    }),
  );

  for (const c of cuotas) {
    const fila = filas.get(c.jugadorId);
    if (!fila) continue;
    const neto = netoDe(c);
    if (neto == null) {
      fila.cuotasSinMonto++;
      continue;
    }
    const pago = c.aplicaciones[0]?.pago;
    // Un pago aprobado manda aunque la cuota no figure pagada: no es deuda.
    if (neto <= 0 || pago?.estado === "APROBADO") continue;
    if (pago?.estado === "REPORTADO") fila.enRevision = sumarPlata([fila.enRevision, neto]);

    if (estadoEfectivo(c.estado, c.periodo, ahora) === "VENCIDA") {
      const dias = Math.max(1, diasVencida(c.periodo, hoy));
      const tramo = tramoDe(dias);
      fila.tramos[tramo] = sumarPlata([fila.tramos[tramo], neto]);
      fila.vencido = sumarPlata([fila.vencido, neto]);
      fila.diasMasAntiguo = Math.max(fila.diasMasAntiguo, dias);
    } else {
      fila.porVencer = sumarPlata([fila.porVencer, neto]);
    }
  }

  const conSaldo = [...filas.values()]
    .filter((f) => f.vencido > 0 || f.porVencer > 0 || f.cuotasSinMonto > 0)
    .sort(
      (a, b) =>
        b.diasMasAntiguo - a.diasMasAntiguo ||
        b.vencido - a.vencido ||
        a.jugadorNombre.localeCompare(b.jugadorNombre),
    );

  return {
    filas: conSaldo,
    tramos: TRAMOS_ANTIGUEDAD.map((_, i) => sumarPlata(conSaldo.map((f) => f.tramos[i]))),
    vencido: sumarPlata(conSaldo.map((f) => f.vencido)),
    porVencer: sumarPlata(conSaldo.map((f) => f.porVencer)),
  };
}

export interface FilaCuentaDTO {
  id: string;
  periodo: string;
  concepto: string;
  neto: number | null;
  estado: string;
  pagadaEl: string | null;
  medio: string | null;
  enRevision: boolean;
  /** Pago que respalda la cuota, si tiene recibo. */
  recibo: { pagoId: string; numero: number | null } | null;
}

export interface EstadoCuentaDTO {
  jugadorId: string;
  jugadorNombre: string;
  filas: FilaCuentaDTO[];
  facturado: number;
  pagado: number;
  saldo: number;
  vencido: number;
}

type CuotaDeCuenta = Awaited<ReturnType<typeof cuotasDeJugadores>>[number];

/**
 * Una familia abre un recibo si el pago lo reportó ella o si todo lo que cubre es
 * de sus hijos: un pago compartido con otra familia no es suyo.
 */
function familiaPuedeVer(
  pago: { reportadoPor: string; aplicaciones: { membresia: { jugadorId: string } }[] },
  userId: string,
  hijos: Set<string>,
): boolean {
  return (
    pago.reportadoPor === userId ||
    pago.aplicaciones.every((a) => hijos.has(a.membresia.jugadorId))
  );
}

function armarEstadoDeCuenta(
  jugador: { id: string; nombre: string; apellido: string },
  cuotas: CuotaDeCuenta[],
  puedeVerRecibo: (pago: NonNullable<CuotaDeCuenta["aplicaciones"][number]["pago"]>) => boolean = () =>
    true,
): EstadoCuentaDTO {
  const ahora = new Date();
  const filas = cuotas.map((c): FilaCuentaDTO => {
    const pago = c.aplicaciones[0]?.pago;
    const aprobado = pago?.estado === "APROBADO" ? pago : null;
    const fecha = aprobado?.fechaPago ?? c.pagadaEn;
    return {
      id: c.id,
      periodo: c.periodo,
      concepto: c.conceptoCobro.nombre,
      neto: netoDe(c),
      estado: aprobado ? "PAGADA" : estadoEfectivo(c.estado, c.periodo, ahora),
      pagadaEl: fecha ? dia(fecha) : null,
      medio: aprobado ? unir(aprobado.medios.map((m) => m.medio)) : c.medioPago,
      enRevision: pago?.estado === "REPORTADO",
      recibo:
        aprobado && puedeVerRecibo(aprobado)
          ? { pagoId: aprobado.id, numero: aprobado.numeroRecibo }
          : null,
    };
  });
  const sumar = (incluye: (f: FilaCuentaDTO) => boolean) =>
    sumarPlata(filas.filter(incluye).map((f) => f.neto ?? 0));
  const facturado = sumar(() => true);
  const pagado = sumar((f) => f.estado === "PAGADA");

  return {
    jugadorId: jugador.id,
    jugadorNombre: `${jugador.nombre} ${jugador.apellido}`,
    filas,
    facturado,
    pagado,
    saldo: sumarPlata([facturado, -pagado]),
    vencido: sumar((f) => f.estado === "VENCIDA"),
  };
}

/** Estado de cuenta de un jugador, para la administración de su escuela. */
export async function estadoDeCuenta(
  ctx: AuthContext,
  jugadorId: string,
): Promise<EstadoCuentaDTO> {
  requireRole(ctx, ["ESCUELA_ADMIN"]);
  const escuelaId = requireEscuela(ctx);
  const [jugador] = await obtenerJugadoresMinimos(escuelaId, [jugadorId]);
  if (!jugador) throw new NotFoundError("Jugador no encontrado.");
  return armarEstadoDeCuenta(jugador, await cuotasDeJugadores(escuelaId, [jugadorId]));
}

/** Estado de cuenta de cada hijo del tutor, con lo que cobró la escuela incluido. */
export async function estadosDeCuentaFamilia(ctx: AuthContext): Promise<EstadoCuentaDTO[]> {
  requireRole(ctx, ["JUGADOR"]);
  const hijos = await listarHijos(ctx.userId);
  if (hijos.length === 0) return [];
  const cuotas = await cuotasDeJugadores(
    hijos[0].escuelaId,
    hijos.map((h) => h.id),
  );
  const ids = new Set(hijos.map((h) => h.id));
  return hijos.map((h) =>
    armarEstadoDeCuenta(
      h,
      cuotas.filter((c) => c.jugadorId === h.id),
      (pago) => familiaPuedeVer(pago, ctx.userId, ids),
    ),
  );
}

export interface ReciboDTO {
  numero: number | null;
  escuelaNombre: string;
  anulado: boolean;
  motivoAnulacion: string | null;
  fechaPago: string;
  total: number;
  lineas: { jugadorNombre: string; concepto: string; periodo: string; monto: number }[];
  medios: { medio: string; referencia: string | null; monto: number }[];
}

/**
 * Recibo de un pago. Lo ven la administración de la escuela y la familia de los
 * jugadores que cubre; para cualquier otro no existe.
 */
export async function obtenerRecibo(ctx: AuthContext, pagoId: string): Promise<ReciboDTO> {
  requireRole(ctx, ["ESCUELA_ADMIN", "JUGADOR"]);
  const escuelaId = requireEscuela(ctx);
  const pago = await pagoConRecibo(escuelaId, pagoId);
  if (!pago) throw new NotFoundError("Recibo no encontrado.");

  const ids = [...new Set(pago.aplicaciones.map((a) => a.membresia.jugadorId))];
  if (ctx.rol === "JUGADOR") {
    const hijos = new Set((await listarHijos(ctx.userId)).map((h) => h.id));
    if (!familiaPuedeVer(pago, ctx.userId, hijos)) {
      throw new NotFoundError("Recibo no encontrado.");
    }
  }
  const nombres = nombrePorId(await obtenerJugadoresMinimos(escuelaId, ids));

  return {
    numero: pago.numeroRecibo,
    escuelaNombre: pago.escuela.nombre,
    anulado: pago.estado === "ANULADO",
    motivoAnulacion: pago.motivoAnulacion,
    fechaPago: dia(pago.fechaPago),
    total: aNumero(pago.monto) as number,
    lineas: pago.aplicaciones.map((a) => ({
      jugadorNombre: nombres.get(a.membresia.jugadorId) ?? "Jugador no disponible",
      concepto: a.membresia.conceptoCobro.nombre,
      periodo: a.membresia.periodo,
      monto: aNumero(a.monto) as number,
    })),
    medios: pago.medios.map((m) => ({
      medio: m.medio,
      referencia: m.referencia,
      monto: aNumero(m.monto) as number,
    })),
  };
}

/** Mes `AAAA-MM` pedido, o el mes en curso de la escuela si no es válido. */
export function mesPedido(valor: string | undefined): string {
  return valor && /^\d{4}-(0[1-9]|1[0-2])$/.test(valor) ? valor : periodoDe(new Date());
}
