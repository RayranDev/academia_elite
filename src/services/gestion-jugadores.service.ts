import type { AuthContext } from "@/lib/auth/context";
import {
  requireRole,
  assertTenant,
  escuelaDeTrabajo,
  requireEscuela,
  assertMotivoSoporte,
  assertSoportePuedeEscribir,
  requirePermiso,
} from "@/lib/auth/guards";
import { NotFoundError, ValidationError } from "@/lib/errors";
import {
  listarJugadoresGestion as repoListar,
  contarJugadoresGestion,
  obtenerJugadorGestion,
  actualizarJugadorDatos,
  actualizarFichaMedica as repoActualizarFichaMedica,
  contarAptosMedicosVencidos,
  actualizarEstadoJugador,
  listarJugadoresParaCombo,
  ultimasEvaluaciones,
} from "@/repositories/jugador.repository";
import { obtenerEscuela } from "@/repositories/escuela.repository";
import { contarCategoriasDeEscuela } from "@/repositories/categoria.repository";
import { restablecerPasswordDeFamilia } from "@/repositories/user.repository";
import { listarCategoriasDeLaCuenta } from "@/repositories/vinculo.repository";
import { invalidarTokensDe } from "@/repositories/token-auth.repository";
import { cuotasImpagasDeJugadores } from "@/repositories/membresia.repository";
import { categoriasDelDt } from "@/services/dt-scope";
import { registrarAuditoria } from "@/services/audit.service";
import { hashPassword, generarPasswordTemporal } from "@/lib/auth/password";
import { estadoCuenta, type CuotaParaDeuda } from "@/lib/cobranza";
import type { JugadorEditarInput, FichaMedicaInput } from "@/lib/validators/gestion";
import type { Posicion, Genero, PieHabil } from "@/types";
import { aGenero } from "@/lib/mappers/genero";
import { aPieHabil } from "@/lib/mappers/pie-habil";
import { corteDeVencimiento, type FiltroEvaluacion } from "@/lib/evaluacion";
import { inicioDelDiaEscuela } from "@/lib/fecha-calendario";
import { huellaDeFicha, valoresEditables } from "@/lib/ficha-huella";
import {
  DONDE_SALUD_AUTORIZADA,
  registroDeEscuelaSinEfecto,
  saludAutorizada,
} from "@/lib/salud-autorizacion";

// Gestión de jugadores (G3/G5): Escuela y Súper Admin; el DT solo reinicia
// contraseñas de familias de SUS categorías. Toda acción sensible se audita.

export interface JugadorGestionDTO {
  id: string;
  nombre: string;
  apellido: string;
  posicion: Posicion;
  dorsal: number | null;
  /** null = sin declarar (distinto de "X", que es una respuesta). */
  genero: Genero | null;
  pieHabil: PieHabil | null;
  fechaNacimiento: string;
  estado: string;
  categoriaId: string;
  categoriaNombre: string;
  codigoJugador: string | null;
  codigoRef: string | null;
  familiaEmail: string | null;
  familiaNombre: string | null;
  bloqueado: boolean;
  bloqueoTipo: string | null;
  /** Deuda de cobranza (Track A). No aplica al SUPER_ADMIN: ver `listarJugadoresGestion`. */
  enMora: boolean;
  montoVencido: number;
  /**
   * Solo al filtrar por evaluaciones vencidas; en el resto de los listados es null.
   * Es un INSTANTE (`Evaluacion.fecha` guarda el momento en que se evaluó, no la
   * medianoche UTC de un `<input type="date">`): va con `FechaLocal`.
   */
  ultimaEvaluacion: string | null;
}

/**
 * `Decimal` de Prisma nunca sale hacia la UI (AGENTS.md §4: DTOs planos). No se
 * usa `?? null` sobre el valor convertido porque un monto de 0 es legítimo y
 * `0` es falsy: la ausencia se decide sobre el valor original.
 */
function aNumero(valor: { toString(): string } | null): number | null {
  return valor == null ? null : Number(valor.toString());
}

type JugadorGestionRow = NonNullable<
  Awaited<ReturnType<typeof obtenerJugadorGestion>>
>;

function aDTO(j: JugadorGestionRow): JugadorGestionDTO {
  const familia = j.padre ?? j.cuentaUser;
  return {
    id: j.id,
    nombre: j.nombre,
    apellido: j.apellido,
    posicion: j.posicion as Posicion,
    dorsal: j.dorsal,
    genero: aGenero(j.genero),
    pieHabil: aPieHabil(j.pieHabil),
    fechaNacimiento: j.fechaNacimiento.toISOString(),
    estado: j.estado,
    categoriaId: j.categoria.id,
    categoriaNombre: j.categoria.nombre,
    codigoJugador: j.codigoJugador,
    codigoRef: j.codigoRef,
    familiaEmail: familia?.email ?? null,
    familiaNombre: j.padre?.nombre ?? null,
    bloqueado: familia?.bloqueado ?? false,
    bloqueoTipo: j.padre?.bloqueoTipo ?? null,
    // Se completa después de mapear (requiere una segunda consulta agregada
    // por página); acá el valor por defecto es "sin deuda conocida".
    enMora: false,
    montoVencido: 0,
    ultimaEvaluacion: null,
  };
}

/** Resuelve la escuela sobre la que opera el actor (tenant o SA explícito). */
function escuelaObjetivo(ctx: AuthContext, escuelaId?: string): string {
  requireRole(ctx, ["ESCUELA_ADMIN", "SUPER_ADMIN"]);
  if (ctx.rol === "SUPER_ADMIN") {
    if (!escuelaId) throw new ValidationError("Falta la escuela.");
    // El roster de un tenant (PII de menores) no es de acceso ambiental: el SA
    // solo lo lee con una sesión de soporte activa para ESA escuela (M2).
    assertTenant(ctx, escuelaId);
    return escuelaId;
  }
  return requireEscuela(ctx);
}

export interface JugadorComboDTO {
  id: string;
  nombre: string;
  apellido: string;
}

/**
 * Jugadores de la escuela para un combo de selección (el filtro por jugador de
 * la cobranza). Devuelve solo identidad: nada de deuda, categoría ni ficha.
 *
 * Es deliberadamente distinto de `listarJugadoresGestion`, que para el
 * ESCUELA_ADMIN además cruza las cuotas impagas de TODOS los jugadores y calcula
 * la mora de cada uno — trabajo que un `<datalist>` de dos campos tira entero.
 */
export async function listarJugadoresParaSelector(
  ctx: AuthContext,
  escuelaIdSA?: string,
): Promise<JugadorComboDTO[]> {
  const escuelaId = escuelaObjetivo(ctx, escuelaIdSA);
  return listarJugadoresParaCombo(escuelaId);
}

export interface PaginatedJugadoresDTO {
  registros: JugadorGestionDTO[];
  total: number;
  pagina: number;
  limit: number;
  totalPaginas: number;
}

export async function listarJugadoresGestion(
  ctx: AuthContext,
  filtros: {
    escuelaId?: string;
    id?: string;
    categoriaId?: string;
    estado?: string;
    search?: string;
    bloqueado?: boolean;
    evaluacion?: FiltroEvaluacion;
    pagina?: number;
    limit?: number;
  } = {},
): Promise<PaginatedJugadoresDTO> {
  const escuelaId = escuelaObjetivo(ctx, filtros.escuelaId);
  const page = Math.max(1, filtros.pagina ?? 1);
  const limit = Math.max(1, filtros.limit ?? 20);
  const skip = (page - 1) * limit;

  // ELIMINADO solo lo ve el Súper Admin pidiéndolo explícitamente.
  const estados =
    filtros.estado === "ELIMINADO" && ctx.rol === "SUPER_ADMIN"
      ? ["ELIMINADO"]
      : filtros.estado && filtros.estado !== "ELIMINADO"
        ? [filtros.estado]
        : ["PENDIENTE", "ACTIVO", "INACTIVO"];

  const condiciones = {
    id: filtros.id,
    categoriaId: filtros.categoriaId,
    estados,
    search: filtros.search,
    bloqueado: filtros.bloqueado,
    evaluacion:
      filtros.evaluacion === "VENCIDA"
        ? { vencidaAntesDe: await corteDeLaEscuela(escuelaId) }
        : filtros.evaluacion,
  };
  const [rows, total] = await Promise.all([
    repoListar(escuelaId, { ...condiciones, skip, take: limit }),
    contarJugadoresGestion(escuelaId, condiciones),
  ]);

  const items = rows.map(aDTO);

  if (filtros.evaluacion === "VENCIDA" && items.length > 0) {
    const fechas = await ultimasEvaluaciones(escuelaId, items.map((j) => j.id));
    for (const j of items) j.ultimaEvaluacion = fechas.get(j.id)?.toISOString() ?? null;
  }

  // La deuda es exclusiva de ESCUELA_ADMIN: la cobranza no tiene acceso
  // ambiental del SUPER_ADMIN, ni siquiera con sesión de soporte activa —
  // mismo alcance que el resto de los servicios de `membresia.service.ts`.
  if (ctx.rol === "ESCUELA_ADMIN" && items.length > 0) {
    const impagas = await cuotasImpagasDeJugadores(escuelaId, items.map((j) => j.id));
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
    const hoy = new Date();
    for (const j of items) {
      const cuenta = estadoCuenta(porJugador.get(j.id) ?? [], hoy);
      j.enMora = cuenta.enMora;
      j.montoVencido = cuenta.montoVencido;
    }
  }

  return {
    registros: items,
    total,
    pagina: page,
    limit,
    totalPaginas: Math.ceil(total / limit),
  };
}

async function corteDeLaEscuela(escuelaId: string): Promise<Date> {
  const escuela = await obtenerEscuela(escuelaId);
  return corteDeVencimiento(escuela?.frecuenciaEvaluacionDias ?? 30);
}

/**
 * Jugadores activos en mora (Escuela Admin únicamente: la deuda no es un dato
 * ambiental del SUPER_ADMIN, ver `listarJugadoresGestion`). Reusa el cruce de
 * cobranza ya calculado ahí — no reimplementa `enMora`/`montoVencido`. El
 * límite alto asume que ninguna escuela supera 5000 jugadores activos.
 */
export async function listarMorosos(ctx: AuthContext): Promise<JugadorGestionDTO[]> {
  requireRole(ctx, ["ESCUELA_ADMIN"]);
  const res = await listarJugadoresGestion(ctx, { estado: "ACTIVO", limit: 5000 });
  return res.registros.filter((j) => j.enMora);
}

async function cargarJugador(ctx: AuthContext, jugadorId: string) {
  requireRole(ctx, ["ESCUELA_ADMIN", "SUPER_ADMIN"]);
  const jugador = await obtenerJugadorGestion(escuelaDeTrabajo(ctx), jugadorId);
  if (!jugador) throw new NotFoundError("Jugador no encontrado.");
  assertTenant(ctx, jugador.escuelaId);
  return jugador;
}

/** Edita los datos del jugador (Escuela de su tenant o Súper Admin). */
export async function editarJugador(
  ctx: AuthContext,
  data: JugadorEditarInput,
  motivo?: string,
): Promise<void> {
  assertMotivoSoporte(ctx, motivo);
  assertSoportePuedeEscribir(ctx);
  const jugador = await cargarJugador(ctx, data.jugadorId);
  const cuenta = await contarCategoriasDeEscuela(jugador.escuelaId, [
    data.categoriaId,
  ]);
  if (cuenta !== 1) {
    throw new ValidationError("Esa categoría no pertenece a la escuela.");
  }
  const res = await actualizarJugadorDatos(jugador.escuelaId, jugador.id, {
    nombre: data.nombre,
    apellido: data.apellido,
    fechaNacimiento: data.fechaNacimiento,
    posicion: data.posicion,
    dorsal: data.dorsal ?? null,
    categoriaId: data.categoriaId,
    genero: data.genero,
    pieHabil: data.pieHabil,
  });
  if (res.count === 0) throw new NotFoundError("Jugador no encontrado.");
  await registrarAuditoria(ctx, {
    accion: "EDITAR_JUGADOR",
    entidad: "Jugador",
    entidadId: jugador.id,
    escuelaId: jugador.escuelaId,
    motivo,
  });
}

// --- Ficha administrativa y médica (HABEAS-DATA.md, datos sensibles) -------
//
// La autorización de la familia (`saludAutorizada`) gatea el subconjunto de SALUD
// (eps, rh, alergias, condicionesMedicas, aptoMedicoVence) en los dos sentidos:
// sin ella no se GUARDA (art. 9 Ley 1581: autorización previa a la recolección,
// no solo a la exhibición) ni se muestra. La escuela no puede otorgarla. Documento,
// número y contacto de emergencia NO son datos de salud — quedan cubiertos por la
// autorización general de la Política y no dependen de este consentimiento.

const FICHA_VIEJA =
  "La ficha cambió mientras la editabas. Ciérrala, ábrela de nuevo y vuelve a guardar.";

export interface FichaMedicaEscuelaDTO {
  jugadorId: string;
  nombre: string;
  apellido: string;
  categoriaNombre: string;
  tipoDocumento: string | null;
  numeroDocumento: string | null;
  saludAutorizada: boolean;
  autorizacionDatosSaludEn: string | null;
  autorizacionDecididaPorFamiliaEn: string | null;
  /** La escuela la había registrado, no vale y la familia aún no ha decidido. */
  registroSinEfecto: boolean;
  /** Lo que había al abrir el formulario: un guardado viejo no pisa nada. */
  huella: string;
  eps: string | null;
  rh: string | null;
  alergias: string | null;
  condicionesMedicas: string | null;
  aptoMedicoVence: string | null;
  contactoEmergenciaNombre: string | null;
  contactoEmergenciaTelefono: string | null;
  contactoEmergenciaParentesco: string | null;
  autorizaTraslado: boolean;
}

/**
 * Ficha completa (ESCUELA_ADMIN / SUPER_ADMIN). Es una lectura deliberada del
 * expediente de un menor — a diferencia de la vista acotada del DT, que es
 * contexto incidental — así que queda en `AuditLog`.
 */
export async function obtenerFichaMedicaEscuela(
  ctx: AuthContext,
  jugadorId: string,
): Promise<FichaMedicaEscuelaDTO> {
  const jugador = await cargarJugador(ctx, jugadorId);
  await registrarAuditoria(ctx, {
    accion: "LEER_FICHA_MEDICA",
    entidad: "Jugador",
    entidadId: jugador.id,
    escuelaId: jugador.escuelaId,
  });

  const hayConsentimiento = saludAutorizada(jugador);
  return {
    jugadorId: jugador.id,
    nombre: jugador.nombre,
    apellido: jugador.apellido,
    categoriaNombre: jugador.categoria.nombre,
    tipoDocumento: jugador.tipoDocumento,
    numeroDocumento: jugador.numeroDocumento,
    saludAutorizada: hayConsentimiento,
    autorizacionDatosSaludEn: hayConsentimiento
      ? (jugador.autorizacionDatosSaludEn?.toISOString() ?? null)
      : null,
    autorizacionDecididaPorFamiliaEn:
      jugador.saludDecididaPorFamiliaEn?.toISOString() ?? null,
    registroSinEfecto: registroDeEscuelaSinEfecto(jugador),
    huella: huellaDeFicha(jugador, "escuela"),
    eps: hayConsentimiento ? jugador.eps : null,
    rh: hayConsentimiento ? jugador.rh : null,
    alergias: hayConsentimiento ? jugador.alergias : null,
    condicionesMedicas: hayConsentimiento ? jugador.condicionesMedicas : null,
    aptoMedicoVence: hayConsentimiento
      ? (jugador.aptoMedicoVence?.toISOString() ?? null)
      : null,
    contactoEmergenciaNombre: jugador.contactoEmergenciaNombre,
    contactoEmergenciaTelefono: jugador.contactoEmergenciaTelefono,
    contactoEmergenciaParentesco: jugador.contactoEmergenciaParentesco,
    autorizaTraslado: jugador.autorizaTraslado,
  };
}

/**
 * Edita la ficha médica (Escuela de su tenant o Súper Admin). Auditada.
 *
 * Nunca otorga ni retira la autorización de salud: eso es de la familia. Sin
 * ella, los datos de salud enviados se descartan y lo guardado queda intacto.
 */
export async function actualizarFichaMedica(
  ctx: AuthContext,
  data: FichaMedicaInput,
  motivo?: string,
): Promise<void> {
  assertMotivoSoporte(ctx, motivo);
  assertSoportePuedeEscribir(ctx);
  const jugador = await cargarJugador(ctx, data.jugadorId);
  if (data.huella !== huellaDeFicha(jugador, "escuela")) {
    throw new ValidationError(FICHA_VIEJA);
  }

  const salud = saludAutorizada(jugador)
    ? {
        eps: data.eps,
        rh: data.rh,
        alergias: data.alergias,
        condicionesMedicas: data.condicionesMedicas,
        aptoMedicoVence: data.aptoMedicoVence,
      }
    : {};

  const res = await repoActualizarFichaMedica(
    jugador.escuelaId,
    jugador.id,
    {
      tipoDocumento: data.tipoDocumento,
      numeroDocumento: data.numeroDocumento,
      ...salud,
      contactoEmergenciaNombre: data.contactoEmergenciaNombre,
      // `telefonoOpcional` es `.nullish()` (permite no enviar el campo): se
      // normaliza `undefined` a `null` para la columna, que no distingue "no
      // llegó" de "se borró".
      contactoEmergenciaTelefono: data.contactoEmergenciaTelefono ?? null,
      contactoEmergenciaParentesco: data.contactoEmergenciaParentesco,
      autorizaTraslado: data.autorizaTraslado,
    },
    {
      ...valoresEditables(jugador, "escuela"),
      ...(saludAutorizada(jugador) ? DONDE_SALUD_AUTORIZADA : {}),
    },
  );
  if (res.count === 0) throw new ValidationError(FICHA_VIEJA);
  await registrarAuditoria(ctx, {
    accion: "EDITAR_FICHA_MEDICA",
    entidad: "Jugador",
    entidadId: jugador.id,
    escuelaId: jugador.escuelaId,
    motivo,
  });
}

/**
 * KPI del dashboard: cuántos jugadores activos tienen el apto médico vencido.
 * Es un conteo agregado, no expone fichas individuales — mismo criterio que
 * `enMora` (hito 22): no se audita por consulta.
 */
export async function contarAptosMedicosVencidosEscuela(
  ctx: AuthContext,
): Promise<number> {
  requireRole(ctx, ["ESCUELA_ADMIN"]);
  const escuelaId = requireEscuela(ctx);
  // Medianoche UTC de hoy, no el instante: el apto se guarda como día de
  // calendario (medianoche UTC), así que comparar contra `new Date()` contaba
  // como vencido uno que vence HOY y todavía vale. Misma regla que el badge de
  // la ficha del DT (`aptoVencido`), para que el contador y la ficha no se
  // contradigan.
  return contarAptosMedicosVencidos(escuelaId, inicioDelDiaEscuela());
}

/** Inactiva o reactiva un jugador, con motivo obligatorio (auditado). */
export async function cambiarEstadoJugadorGestion(
  ctx: AuthContext,
  jugadorId: string,
  estado: "ACTIVO" | "INACTIVO",
  motivo: string,
): Promise<void> {
  assertMotivoSoporte(ctx, motivo);
  assertSoportePuedeEscribir(ctx);
  const jugador = await cargarJugador(ctx, jugadorId);
  if (jugador.estado === "ELIMINADO") {
    throw new NotFoundError("Jugador no encontrado.");
  }
  await actualizarEstadoJugador(jugador.escuelaId, jugador.id, estado);
  await registrarAuditoria(ctx, {
    accion: estado === "ACTIVO" ? "REACTIVAR_JUGADOR" : "INACTIVAR_JUGADOR",
    entidad: "Jugador",
    entidadId: jugador.id,
    escuelaId: jugador.escuelaId,
    motivo,
  });
}

/**
 * Eliminación LÓGICA (estado ELIMINADO, reversible). Solo Súper Admin; exige
 * escribir el nombre del jugador como confirmación.
 */
export async function eliminarJugadorLogico(
  ctx: AuthContext,
  jugadorId: string,
  confirmacion: string,
  motivo: string,
): Promise<void> {
  requirePermiso(ctx, "SOPORTE_TENANT");
  assertMotivoSoporte(ctx, motivo);
  assertSoportePuedeEscribir(ctx);
  const jugador = await cargarJugador(ctx, jugadorId);
  const nombreCompleto = `${jugador.nombre} ${jugador.apellido}`.toLowerCase();
  if (confirmacion.trim().toLowerCase() !== nombreCompleto) {
    throw new ValidationError(
      "La confirmación no coincide con el nombre del jugador.",
    );
  }
  await actualizarEstadoJugador(jugador.escuelaId, jugador.id, "ELIMINADO");
  await registrarAuditoria(ctx, {
    accion: "ELIMINAR_JUGADOR",
    entidad: "Jugador",
    entidadId: jugador.id,
    escuelaId: jugador.escuelaId,
    motivo,
  });
}

/** Revierte la eliminación lógica (queda INACTIVO). Solo Súper Admin. */
export async function restaurarJugador(
  ctx: AuthContext,
  jugadorId: string,
  motivo?: string,
): Promise<void> {
  requirePermiso(ctx, "SOPORTE_TENANT");
  assertMotivoSoporte(ctx, motivo);
  assertSoportePuedeEscribir(ctx);
  const jugador = await cargarJugador(ctx, jugadorId);
  if (jugador.estado !== "ELIMINADO") {
    throw new ValidationError("El jugador no está eliminado.");
  }
  await actualizarEstadoJugador(jugador.escuelaId, jugador.id, "INACTIVO");
  await registrarAuditoria(ctx, {
    accion: "RESTAURAR_JUGADOR",
    entidad: "Jugador",
    entidadId: jugador.id,
    escuelaId: jugador.escuelaId,
    motivo,
  });
}

/** Reset interno: genera temporal de un solo uso para la cuenta de familia. */
async function resetFamilia(
  ctx: AuthContext,
  jugador: JugadorGestionRow,
  motivo?: string,
): Promise<{ email: string; passwordTemporal: string }> {
  const familia = jugador.cuentaUser ?? jugador.padre;
  if (!familia) {
    throw new ValidationError("Este jugador no tiene cuenta de familia vinculada.");
  }
  const passwordTemporal = generarPasswordTemporal();
  await restablecerPasswordDeFamilia(
    familia.id,
    await hashPassword(passwordTemporal),
  );
  // Un cambio de correo pedido antes no puede aplicarse después.
  await invalidarTokensDe(familia.id, "CAMBIO_EMAIL");
  await registrarAuditoria(ctx, {
    accion: "RESET_PASSWORD_FAMILIA",
    entidad: "Jugador",
    entidadId: jugador.id,
    escuelaId: jugador.escuelaId,
    motivo,
  });
  return { email: familia.email, passwordTemporal };
}

/** Reset de contraseña de la familia (Escuela de su tenant o Súper Admin). */
export async function reiniciarClaveFamilia(
  ctx: AuthContext,
  jugadorId: string,
  motivo?: string,
): Promise<{ email: string; passwordTemporal: string }> {
  assertMotivoSoporte(ctx, motivo);
  assertSoportePuedeEscribir(ctx);
  const jugador = await cargarJugador(ctx, jugadorId);
  return resetFamilia(ctx, jugador, motivo);
}

/** Reset de contraseña por el DT: solo familias con TODOS sus hijos en sus categorías (G5). */
export async function reiniciarClaveFamiliaDt(
  ctx: AuthContext,
  jugadorId: string,
): Promise<{ email: string; passwordTemporal: string }> {
  const { escuelaId, categoriaIds } = await categoriasDelDt(ctx);
  const jugador = await obtenerJugadorGestion(escuelaId, jugadorId);
  if (
    !jugador ||
    jugador.escuelaId !== escuelaId ||
    !categoriaIds.includes(jugador.categoria.id)
  ) {
    throw new NotFoundError("Jugador no encontrado.");
  }
  if (jugador.estado === "ELIMINADO") {
    throw new NotFoundError("Jugador no encontrado.");
  }
  // La cuenta alcanza a todos los hijos de la familia: si alguno no es de sus
  // categorías, la reinicia la administración (sin decir cuál ni dónde).
  const familia = jugador.cuentaUser ?? jugador.padre;
  if (familia) {
    const hijos = await listarCategoriasDeLaCuenta(familia.id);
    if (hijos.some((h) => !categoriaIds.includes(h.categoriaId))) {
      throw new ValidationError(
        "Esta cuenta de familia no la puedes restablecer tú. Pídelo a la administración de tu escuela.",
      );
    }
  }
  return resetFamilia(ctx, jugador);
}

/** Email de la familia para la ficha del DT (sin exponer más datos). */
export async function obtenerCredencialesFamiliaDt(
  ctx: AuthContext,
  jugadorId: string,
): Promise<{ email: string | null; bloqueado: boolean }> {
  const { escuelaId, categoriaIds } = await categoriasDelDt(ctx);
  const jugador = await obtenerJugadorGestion(escuelaId, jugadorId);
  if (
    !jugador ||
    jugador.escuelaId !== escuelaId ||
    !categoriaIds.includes(jugador.categoria.id)
  ) {
    throw new NotFoundError("Jugador no encontrado.");
  }
  const familia = jugador.cuentaUser ?? jugador.padre;
  return {
    email: familia?.email ?? null,
    bloqueado: familia?.bloqueado ?? false,
  };
}
