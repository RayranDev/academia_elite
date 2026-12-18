import type { AuthContext } from "@/lib/auth/context";
import { requireRole, requireEscuela, assertTenant } from "@/lib/auth/guards";
import { NotFoundError, ValidationError } from "@/lib/errors";
import {
  listarMembresias,
  contarMembresias,
  obtenerMembresia,
  guardarCuota,
  saldarCuotaSinCosto,
  revertirCuotaSinPago,
  crearMembresiasFaltantes,
  jugadoresConCuota,
  contarMembresiasPorEstado,
  contarPendientesDeMesesCerrados,
  cuotasImpagas,
  contarFamiliasBloqueadas,
} from "@/repositories/membresia.repository";
import {
  obtenerJugador,
  obtenerJugadoresMinimos,
  jugadoresActivosParaCobranza,
} from "@/repositories/jugador.repository";
import { listarArancelesActivos } from "@/repositories/arancel.repository";
import { listarDescuentoReglasActivas } from "@/repositories/descuento.repository";
import { resolverArancel, referenciaDePrecio } from "@/lib/aranceles";
import {
  estadoEfectivo,
  estadoCuenta,
  netoCuota,
  periodoDe,
  condicionEstadoEfectivo,
  resolverDescuento,
  type CuotaParaDeuda,
  type EstadoCuota,
  type DescuentoAplicable,
} from "@/lib/cobranza";
import {
  resolverConceptoDelTenant,
  resolverConceptoActivo,
  conceptoMensualidad,
} from "@/services/concepto-cobro.service";
import { registrarPagoEscuela, anularPagoEscuela } from "@/services/pago.service";
import { diaDeISO, hoyISO } from "@/lib/fecha-calendario";
import { registrarAuditoria } from "@/services/audit.service";
import { ESTADOS_MEMBRESIA } from "@/lib/validators/membresia";
import type {
  MembresiaInput,
  CobrarCuotaInput,
  AnularCobroInput,
} from "@/lib/validators/membresia";

export interface MembresiaDTO {
  id: string;
  jugadorId: string;
  jugadorNombre: string;
  categoriaNombre: string;
  periodo: string;
  conceptoId: string;
  /** Nombre actual del concepto en el catálogo de la escuela. */
  conceptoNombre: string;
  monto: number | null;
  descuento: number | null;
  /**
   * Lo que la familia realmente debe (monto − descuento). Viaja calculado en
   * el DTO y no se reimplementa en la tabla: el día que el neto sume un
   * recargo por mora, el dashboard y el listado tienen que decir lo mismo.
   */
  neto: number | null;
  /**
   * Estado REAL, ya derivado: una pendiente de un mes cerrado llega como
   * VENCIDA sin que nadie la haya marcado (A.3). La UI muestra esto.
   */
  estado: string;
  pagadaEn: string | null;
  medioPago: string | null;
  referenciaPago: string | null;
  /** El pago que cubre la cuota hoy, si lo hay. */
  cobro: CobroCuotaDTO | null;
}

export interface CobroCuotaDTO {
  pagoId: string;
  /** REPORTADO (espera revisión) o APROBADO. */
  estado: string;
  fechaPago: string;
  /** Cuántas cuotas cubre ese pago: anularlo las reabre todas. */
  cuotas: number;
}

/**
 * `Decimal` de Prisma nunca sale hacia la UI (AGENTS.md §4: DTOs planos). No se
 * usa `?? null` sobre el valor convertido porque un monto de 0 es legítimo y
 * `0` es falsy: la ausencia se decide sobre el valor original.
 */
function aNumero(valor: { toString(): string } | null): number | null {
  return valor == null ? null : Number(valor.toString());
}

/**
 * Cuándo y cómo se pagó una cuota. Manda el libro de pagos; las columnas propias
 * de la cuota solo cubren lo cobrado antes de que existiera.
 */
export function datosDelCobro(m: {
  pagadaEn: Date | null;
  medioPago: string | null;
  referenciaPago: string | null;
  aplicaciones: {
    pago: {
      id: string;
      estado: string;
      fechaPago: Date;
      medios: { medio: string; referencia: string | null }[];
      _count: { aplicaciones: number };
    };
  }[];
}): Pick<MembresiaDTO, "pagadaEn" | "medioPago" | "referenciaPago" | "cobro"> {
  const pago = m.aplicaciones[0]?.pago;
  const cobro = pago
    ? {
        pagoId: pago.id,
        estado: pago.estado,
        fechaPago: pago.fechaPago.toISOString(),
        cuotas: pago._count.aplicaciones,
      }
    : null;
  if (pago?.estado !== "APROBADO") {
    return {
      pagadaEn: m.pagadaEn?.toISOString() ?? null,
      medioPago: m.medioPago,
      referenciaPago: m.referenciaPago,
      cobro,
    };
  }
  const unir = (valores: (string | null)[]) =>
    [...new Set(valores.filter((v): v is string => !!v))].join(" + ") || null;
  return {
    pagadaEn: pago.fechaPago.toISOString(),
    medioPago: unir(pago.medios.map((x) => x.medio)),
    referenciaPago: unir(pago.medios.map((x) => x.referencia)),
    cobro,
  };
}

/** Contadores de cobranza para el dashboard de la escuela. */
export interface ResumenMembresiasDTO {
  alDia: number;
  pendientes: number;
  vencidas: number;
  bloqueados: number;
  /** Plata impaga de meses ya cerrados: lo que la escuela tiene que salir a cobrar. */
  montoVencido: number;
  /** Jugadores con al menos una cuota vencida impaga. */
  jugadoresEnMora: number;
}

/**
 * Resumen de administración (PLAN-UX-DT PR-2 · C2.3). El dashboard de la escuela
 * era 100% deportivo: el dueño no veía la cobranza, que es lo que le paga las
 * cuentas.
 *
 * Las vencidas ya no salen solo del estado guardado: se les suman las PENDIENTE
 * de meses cerrados (A.3). Antes el KPI dependía de que alguien se acordara de
 * marcarlas una por una, así que mostraba de menos justo lo que hay que cobrar.
 */
export async function resumenMembresias(
  ctx: AuthContext,
): Promise<ResumenMembresiasDTO> {
  // Solo la escuela: el SUPER_ADMIN no tiene acceso ambiental al tenant (§5) y
  // los servicios hermanos de este archivo usan el mismo alcance.
  requireRole(ctx, ["ESCUELA_ADMIN"]);
  const escuelaId = requireEscuela(ctx);
  const hoy = new Date();

  const [porEstado, bloqueados, pendientesCerradas, impagas] = await Promise.all([
    contarMembresiasPorEstado(escuelaId),
    contarFamiliasBloqueadas(escuelaId),
    contarPendientesDeMesesCerrados(escuelaId, periodoDe(hoy)),
    cuotasImpagas(escuelaId),
  ]);

  const de = (estado: string) =>
    porEstado.find((p) => p.estado === estado)?._count._all ?? 0;

  // Deuda por jugador, sobre las impagas ya traídas (una sola lectura).
  const porJugador = new Map<string, CuotaParaDeuda[]>();
  for (const c of impagas) {
    const lista = porJugador.get(c.jugadorId) ?? [];
    lista.push({
      periodo: c.periodo,
      conceptoId: c.conceptoId,
      estado: c.estado,
      monto: aNumero(c.monto),
      descuento: aNumero(c.descuento),
    });
    porJugador.set(c.jugadorId, lista);
  }

  let montoVencido = 0;
  let jugadoresEnMora = 0;
  for (const cuotas of porJugador.values()) {
    const cuenta = estadoCuenta(cuotas, hoy);
    montoVencido += cuenta.montoVencido;
    if (cuenta.enMora) jugadoresEnMora++;
  }

  return {
    alDia: de("PAGADA"),
    pendientes: de("PENDIENTE") - pendientesCerradas,
    vencidas: de("VENCIDA") + pendientesCerradas,
    bloqueados,
    montoVencido,
    jugadoresEnMora,
  };
}

/** Resultado de generar la cobranza de un período. */
export interface GeneracionCuotasDTO {
  creadas: number;
  yaExistian: number;
  sinPrecio: number;
}

/**
 * Genera las cuotas de un período para todos los jugadores ACTIVO (Track A · A.2).
 *
 * Es el reemplazo de cargar la cobranza jugador por jugador: una escuela de 150
 * chicos son 150 altas manuales por mes, y nadie sostiene eso dos meses seguidos.
 *
 * Idempotente: se puede correr varias veces sobre el mismo período. Las cuotas
 * que ya existen NO se tocan — ni el monto ni el estado —, así que volver a
 * generar después de haber cobrado no pisa ningún pago.
 *
 * Los jugadores cuya categoría no tiene precio vigente igual reciben su cuota,
 * pero SIN monto: se informan aparte para que la escuela los complete a mano. Es
 * preferible a inventar un número o a dejar al chico fuera de la cobranza.
 */
export async function generarCuotasDelPeriodo(
  ctx: AuthContext,
  periodo: string,
  conceptoIdPedido: string | null = null,
): Promise<GeneracionCuotasDTO> {
  requireRole(ctx, ["ESCUELA_ADMIN"]);
  const escuelaId = requireEscuela(ctx);

  // Sin concepto explícito se emite la mensualidad. Con uno, se verifica que sea
  // del tenant antes de tocar nada: el id llega del formulario.
  const conceptoId = conceptoIdPedido
    ? (await resolverConceptoActivo(ctx, conceptoIdPedido)).id
    : await conceptoMensualidad(ctx);

  const [jugadores, aranceles, reglasDescuento, yaTienen] = await Promise.all([
    jugadoresActivosParaCobranza(escuelaId),
    listarArancelesActivos(escuelaId, conceptoId),
    listarDescuentoReglasActivas(escuelaId),
    jugadoresConCuota(escuelaId, periodo, conceptoId),
  ]);
  if (jugadores.length === 0) {
    return { creadas: 0, yaExistian: 0, sinPrecio: 0 };
  }

  // Un solo query de precios y la resolución en memoria: evita una consulta por
  // categoría (`resolverArancel` es puro y está testeado aparte).
  const vigentes = aranceles.map((a) => ({
    id: a.id,
    categoriaId: a.categoriaId,
    conceptoId: a.conceptoId,
    monto: Number(a.monto.toString()),
    vigenteDesde: a.vigenteDesde,
  }));

  // Mismo criterio: un solo query de reglas y la resolución en memoria contra
  // las reglas asignadas de cada jugador (`resolverDescuento` es puro).
  const reglasPorId = new Map<string, DescuentoAplicable>(
    reglasDescuento.map((r) => [
      r.id,
      {
        categoriaId: r.categoriaId,
        tipo: r.tipo as "PORCENTAJE" | "MONTO_FIJO",
        valor: Number(r.valor.toString()),
      },
    ]),
  );

  // `sinPrecio` se cuenta SOLO sobre los que se van a crear. Contarlo sobre todos
  // los activos haría que una segunda corrida informara "N quedaron sin monto"
  // sobre cuotas que ni se tocaron.
  // El precio se resuelve contra el período que se está emitiendo, no contra hoy:
  // generar septiembre durante agosto tiene que tomar el precio de septiembre.
  const referencia = referenciaDePrecio(periodo);

  let sinPrecio = 0;
  const filas = jugadores
    .filter((j) => !yaTienen.has(j.id))
    .map((j) => {
      const arancel = resolverArancel(vigentes, j.categoriaId, conceptoId, referencia);
      if (!arancel) sinPrecio++;

      // El descuento solo tiene sentido si hay monto del que descontar (mismo
      // criterio que `sinPrecio`). Se filtran defensivamente por categoría: una
      // asignación puede quedar obsoleta si el jugador cambió de categoría
      // después de asignársela.
      let descuento: number | null = null;
      if (arancel) {
        const reglasDelJugador = j.descuentos
          .map((d) => reglasPorId.get(d.reglaId))
          .filter(
            (r): r is DescuentoAplicable =>
              r != null && r.categoriaId === j.categoriaId,
          );
        if (reglasDelJugador.length > 0) {
          descuento = resolverDescuento(reglasDelJugador, j.categoriaId, arancel.monto);
        }
      }

      return {
        jugadorId: j.id,
        periodo,
        conceptoId,
        monto: arancel ? arancel.monto : null,
        descuento,
      };
    });

  const creadas = await crearMembresiasFaltantes(escuelaId, filas);
  const concepto = await resolverConceptoDelTenant(ctx, conceptoId);
  await registrarAuditoria(ctx, {
    accion: "MEMBRESIA_GENERAR_PERIODO",
    entidad: "Membresia",
    entidadId: escuelaId,
    escuelaId,
    motivo: `${periodo} ${concepto.nombre}: ${creadas} creadas de ${jugadores.length} activos`,
  });

  // `yaExistian` sale de lo REALMENTE insertado, no del pre-filtro: si otra
  // corrida simultánea creó algunas entre el SELECT y el INSERT, el unique las
  // descarta y el número sigue siendo exacto.
  return { creadas, yaExistian: jugadores.length - creadas, sinPrecio };
}

export interface PaginatedMembresiasDTO {
  items: MembresiaDTO[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/**
 * Lista las cuotas de la escuela, paginadas. `estado` es el DERIVADO (el que
 * ve el usuario): se traduce a una condición real vía `condicionEstadoEfectivo`
 * antes de tocar la base, para que filtrar no dé un número distinto al que
 * ya muestra `estadoEfectivo` fila por fila (A.3).
 */
export async function listarMembresiasEscuela(
  ctx: AuthContext,
  filtros: {
    periodo?: string;
    jugadorId?: string;
    estado?: string;
    page?: number;
    limit?: number;
  } = {},
): Promise<PaginatedMembresiasDTO> {
  requireRole(ctx, ["ESCUELA_ADMIN"]);
  const escuelaId = requireEscuela(ctx);
  const page = Math.max(1, filtros.page ?? 1);
  const limit = Math.max(1, filtros.limit ?? 20);
  const skip = (page - 1) * limit;
  const hoy = new Date();
  const periodoActual = periodoDe(hoy);

  const estadoCondicion =
    filtros.estado && (ESTADOS_MEMBRESIA as readonly string[]).includes(filtros.estado)
      ? condicionEstadoEfectivo(filtros.estado as EstadoCuota, periodoActual)
      : undefined;

  const [rows, total] = await Promise.all([
    listarMembresias(escuelaId, {
      periodo: filtros.periodo,
      jugadorId: filtros.jugadorId,
      estadoCondicion,
      skip,
      take: limit,
    }),
    contarMembresias(escuelaId, {
      periodo: filtros.periodo,
      jugadorId: filtros.jugadorId,
      estadoCondicion,
    }),
  ]);

  if (rows.length === 0) {
    return { items: [], total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
  }

  // Un solo "ahora" para todas las filas: si cada una llamara a `new Date()`, dos
  // cuotas del mismo listado podrían caer a distinto lado de un cambio de mes.
  const jugadores = await obtenerJugadoresMinimos(
    escuelaId,
    [...new Set(rows.map((r) => r.jugadorId))],
  );
  const porId = new Map(jugadores.map((j) => [j.id, j]));

  const items = rows.map((m) => {
    const j = porId.get(m.jugadorId);
    return {
      id: m.id,
      jugadorId: m.jugadorId,
      jugadorNombre: j ? `${j.apellido}, ${j.nombre}` : "—",
      categoriaNombre: j?.categoria.nombre ?? "—",
      periodo: m.periodo,
      conceptoId: m.conceptoId,
      conceptoNombre: m.conceptoCobro.nombre,
      monto: aNumero(m.monto),
      descuento: aNumero(m.descuento),
      neto: netoCuota({
        periodo: m.periodo,
        conceptoId: m.conceptoId,
        estado: m.estado,
        monto: aNumero(m.monto),
        descuento: aNumero(m.descuento),
      }),
      estado: estadoEfectivo(m.estado, m.periodo, hoy),
      ...datosDelCobro(m),
    };
  });

  return { items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

/** Contadores por pestaña de estado, respetando `periodo`/`jugadorId` si están filtrados. */
export interface ContadoresMembresiasDTO {
  todas: number;
  PENDIENTE: number;
  PAGADA: number;
  VENCIDA: number;
}

/**
 * Cuenta cuotas por cada estado derivado, para los números de las pestañas
 * (`Todas`, `Pagada`, `Pendiente`, `Vencida`). Independiente de qué pestaña
 * esté activa: siempre da los 4 números sobre el mismo `periodo`/`jugadorId`.
 */
export async function contarMembresiasPorPestana(
  ctx: AuthContext,
  filtros: { periodo?: string; jugadorId?: string } = {},
): Promise<ContadoresMembresiasDTO> {
  requireRole(ctx, ["ESCUELA_ADMIN"]);
  const escuelaId = requireEscuela(ctx);
  const periodoActual = periodoDe(new Date());
  const base = { periodo: filtros.periodo, jugadorId: filtros.jugadorId };

  const [todas, pendiente, pagada, vencida] = await Promise.all([
    contarMembresias(escuelaId, base),
    contarMembresias(escuelaId, {
      ...base,
      estadoCondicion: condicionEstadoEfectivo("PENDIENTE", periodoActual),
    }),
    contarMembresias(escuelaId, {
      ...base,
      estadoCondicion: condicionEstadoEfectivo("PAGADA", periodoActual),
    }),
    contarMembresias(escuelaId, {
      ...base,
      estadoCondicion: condicionEstadoEfectivo("VENCIDA", periodoActual),
    }),
  ]);
  return { todas, PENDIENTE: pendiente, PAGADA: pagada, VENCIDA: vencida };
}

/** Crea la cuota de un jugador para un período, o corrige su precio. Auditado. */
export async function registrarMembresiaEscuela(
  ctx: AuthContext,
  input: MembresiaInput,
): Promise<void> {
  requireRole(ctx, ["ESCUELA_ADMIN"]);
  const escuelaId = requireEscuela(ctx);
  // El jugador debe pertenecer al tenant.
  const jugador = await obtenerJugador(escuelaId, input.jugadorId);
  if (!jugador) throw new NotFoundError("Jugador no encontrado.");
  assertTenant(ctx, jugador.escuelaId);
  const concepto = await resolverConceptoActivo(ctx, input.conceptoId);

  const guardada = await guardarCuota(
    escuelaId,
    input.jugadorId,
    input.periodo,
    input.conceptoId,
    { monto: input.monto, descuento: input.descuento },
  );
  if (!guardada) {
    throw new ValidationError(
      "Esa cuota ya tiene un pago. Anúlalo (o resuélvelo en Pagos, si está en revisión) antes de cambiar el monto o el descuento.",
    );
  }
  await registrarAuditoria(ctx, {
    accion: "MEMBRESIA_REGISTRAR",
    entidad: "Membresia",
    entidadId: input.jugadorId,
    escuelaId,
    motivo: `${input.periodo} ${concepto.nombre}: ${input.monto ?? "sin monto"}`,
  });
}

/** Lee una cuota del tenant o falla como inexistente. */
async function cuotaDelTenant(escuelaId: string, id: string) {
  const m = await obtenerMembresia(escuelaId, id);
  if (!m) throw new NotFoundError("Cuota no encontrada.");
  return m;
}

/**
 * Cobra una cuota desde la tabla. Pasa por el MISMO camino que la pantalla de
 * Pagos: queda un `Pago` aprobado, con su medio y su historial, y la cuota se
 * marca pagada a partir de él. Una beca total (neto 0) se da por saldada sin
 * pago, porque no entra plata.
 */
export async function cobrarCuotaEscuela(
  ctx: AuthContext,
  input: CobrarCuotaInput,
): Promise<void> {
  requireRole(ctx, ["ESCUELA_ADMIN"]);
  const escuelaId = requireEscuela(ctx);
  const m = await cuotaDelTenant(escuelaId, input.membresiaId);
  const neto = netoCuota({
    periodo: m.periodo,
    conceptoId: m.conceptoId,
    estado: m.estado,
    monto: aNumero(m.monto),
    descuento: aNumero(m.descuento),
  });
  if (neto == null) {
    throw new ValidationError("Esta cuota no tiene monto. Cárgalo antes de cobrarla.");
  }
  if (neto !== input.netoEsperado) {
    throw new ValidationError(
      "El monto de esta cuota cambió. Recarga la página y revísalo antes de cobrar.",
    );
  }

  if (neto <= 0) {
    const { count } = await saldarCuotaSinCosto(escuelaId, m.id);
    if (count === 0) throw new ValidationError("Esta cuota ya está saldada.");
    await registrarAuditoria(ctx, {
      accion: "MEMBRESIA_SALDAR_SIN_COSTO",
      entidad: "Membresia",
      entidadId: m.id,
      escuelaId,
      motivo: m.periodo,
    });
    return;
  }

  if (!input.medioPago) throw new ValidationError("Elige el medio de pago.");
  await registrarPagoEscuela(
    ctx,
    {
      membresiaIds: [m.id],
      fechaPago: new Date(`${hoyISO()}T00:00:00.000Z`),
      nota: null,
      medios: [{ medio: input.medioPago, monto: neto, referencia: input.referenciaPago }],
    },
    [null],
  );
}

/**
 * Deshace el cobro de una cuota, siempre con motivo. Si hay un pago aprobado se
 * anula el pago entero (y con él todas las cuotas que cubría); si la cuota está
 * saldada sin pago detrás, se reabre sola.
 */
export async function anularCobroEscuela(
  ctx: AuthContext,
  input: AnularCobroInput,
): Promise<void> {
  requireRole(ctx, ["ESCUELA_ADMIN"]);
  const escuelaId = requireEscuela(ctx);
  const m = await cuotaDelTenant(escuelaId, input.membresiaId);
  const pago = m.aplicaciones[0]?.pago;
  if ((pago?.id ?? null) !== input.pagoId) {
    throw new ValidationError("El cobro de esta cuota cambió. Recarga la página y revísalo.");
  }

  if (pago?.estado === "APROBADO") {
    await anularPagoEscuela(ctx, pago.id, input.motivo);
    return;
  }
  if (pago) {
    throw new ValidationError(
      "Esta cuota tiene un pago en revisión: apruébalo o recházalo en Pagos.",
    );
  }
  // Sin un `Pago` detrás, las columnas de la cuota son el ÚNICO rastro de cuándo
  // y cómo entró esa plata: van al AuditLog antes de borrarlas.
  const registrado = [
    m.pagadaEn ? diaDeISO(m.pagadaEn.toISOString()) : null,
    m.medioPago,
    m.referenciaPago,
  ]
    .filter(Boolean)
    .join(", ");
  const { count } = await revertirCuotaSinPago(escuelaId, m.id);
  if (count === 0) throw new ValidationError("Esta cuota no tiene un cobro para anular.");
  await registrarAuditoria(ctx, {
    accion: "MEMBRESIA_ANULAR_COBRO",
    entidad: "Membresia",
    entidadId: m.id,
    escuelaId,
    motivo: `${input.motivo} (${m.periodo}; estaba: ${registrado || "sin datos"})`,
  });
}
