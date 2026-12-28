import type { AuthContext } from "@/lib/auth/context";
import {
  requirePermiso,
  assertTenant,
  assertSoportePuedeEscribir,
  assertMotivoSoporte,
} from "@/lib/auth/guards";
import { ValidationError, NotFoundError } from "@/lib/errors";
import { listarParametrosPorPrefijo } from "@/repositories/parametro.repository";
import { obtenerEscuela } from "@/repositories/escuela.repository";
import {
  listarOverrides,
  listarOverridesDeEscuelas,
  upsertOverride,
  eliminarOverride,
} from "@/repositories/parametro-escuela.repository";
import { registrarAuditoria } from "@/services/audit.service";
import { CLAVE_UMBRAL } from "@/lib/stats-engine";
import {
  PARAMETROS_DEFECTO,
  errorDeParametro,
  mezclarParametros,
  resolverParametros,
  claveOverrideable,
  type FilaParametro,
} from "@/lib/parametros";
import { CURVA, type Curva } from "@/lib/curva";

export interface MetricaUmbralDTO {
  clave: string;
  etiqueta: string;
  fila: FilaParametro;
}
export interface MetricasEscuelaDTO {
  umbrales: MetricaUmbralDTO[];
}

async function cargarValores(escuelaId: string): Promise<{
  global: Record<string, number>;
  override: Record<string, number>;
}> {
  const [rango, umbral, overrides] = await Promise.all([
    listarParametrosPorPrefijo("RANGO_"),
    listarParametrosPorPrefijo("UMBRAL_"),
    listarOverrides(escuelaId),
  ]);
  const dbGlobal = Object.fromEntries(
    [...rango, ...umbral].map((p) => [p.clave, p.valor]),
  );
  return {
    global: { ...PARAMETROS_DEFECTO, ...dbGlobal },
    override: Object.fromEntries(overrides.map((o) => [o.clave, o.valor])),
  };
}

/**
 * Métricas de una escuela: global + override por clave (rangos y umbrales).
 * Exclusivo del SUPER_ADMIN; la escuela se selecciona explícitamente (la lógica
 * de evaluación la gestionamos nosotros, no las escuelas).
 */
export async function listarMetricasEscuelaAdmin(
  ctx: AuthContext,
  escuelaId: string,
): Promise<MetricasEscuelaDTO> {
  requirePermiso(ctx, "EDITAR_PARAMETROS_GLOBALES");
  // `requirePermiso` responde QUÉ puede hacer en la plataforma, no A QUÉ TENANT
  // puede entrar: el `escuelaId` llega del request (mismo criterio que
  // `obtenerConfigSimuladorCategoria` en parametro.service.ts — el guard va acá,
  // en el punto de paso, AGENTS.md §5).
  assertTenant(ctx, escuelaId);
  if (!(await obtenerEscuela(escuelaId))) {
    throw new NotFoundError("Escuela no encontrada.");
  }
  const { global, override } = await cargarValores(escuelaId);

  const umbrales: MetricaUmbralDTO[] = (
    [
      [CLAVE_UMBRAL.plata, "Plata"],
      [CLAVE_UMBRAL.oro, "Oro"],
      [CLAVE_UMBRAL.heroe, "Héroe"],
    ] as const
  ).map(([clave, etiqueta]) => ({
    clave,
    etiqueta,
    fila: resolverParametros([clave], global, override)[0],
  }));

  return { umbrales };
}

/**
 * Fija un override de métrica para una escuela (SUPER_ADMIN, en sesión de
 * soporte). Auditado con el motivo de la sesión (capturado una vez al
 * abrirla, mismo patrón que `editarJugador`/`actualizarFichaMedica` en
 * `gestion-jugadores.service.ts`).
 */
export async function fijarMetricaEscuelaAdmin(
  ctx: AuthContext,
  escuelaId: string,
  clave: string,
  valor: number,
  motivo?: string,
): Promise<void> {
  requirePermiso(ctx, "EDITAR_PARAMETROS_GLOBALES");
  assertTenant(ctx, escuelaId);
  if (!(await obtenerEscuela(escuelaId))) {
    throw new NotFoundError("Escuela no encontrada.");
  }
  if (!claveOverrideable(clave)) {
    throw new ValidationError("Esa métrica no se puede configurar por escuela.");
  }
  assertMotivoSoporte(ctx, motivo);
  assertSoportePuedeEscribir(ctx);

  const { global, override } = await cargarValores(escuelaId);
  const efectivo = mezclarParametros(global, override);
  const problema = errorDeParametro(clave, valor, efectivo);
  if (problema) throw new ValidationError(problema);

  await upsertOverride(escuelaId, clave, valor);
  await registrarAuditoria(ctx, {
    accion: "CAMBIO_PARAMETRO_ESCUELA",
    entidad: "ParametroEscuela",
    entidadId: clave,
    escuelaId,
    motivo: motivo ? `${clave} → ${valor} (${motivo})` : `${clave} → ${valor}`,
  });
}

/**
 * Quita el override de una escuela (vuelve al valor global). Auditado, mismo
 * criterio de sesión de soporte que `fijarMetricaEscuelaAdmin`.
 */
export async function quitarMetricaEscuelaAdmin(
  ctx: AuthContext,
  escuelaId: string,
  clave: string,
  motivo?: string,
): Promise<void> {
  requirePermiso(ctx, "EDITAR_PARAMETROS_GLOBALES");
  assertTenant(ctx, escuelaId);
  if (!(await obtenerEscuela(escuelaId))) {
    throw new NotFoundError("Escuela no encontrada.");
  }
  if (!claveOverrideable(clave)) {
    throw new ValidationError("Esa métrica no se puede configurar por escuela.");
  }
  assertMotivoSoporte(ctx, motivo);
  assertSoportePuedeEscribir(ctx);
  await eliminarOverride(escuelaId, clave);
  await registrarAuditoria(ctx, {
    accion: "QUITAR_PARAMETRO_ESCUELA",
    entidad: "ParametroEscuela",
    entidadId: clave,
    escuelaId,
    motivo: motivo ? `${clave} (${motivo})` : clave,
  });
}

/** Valores efectivos (global + override) de una escuela, para el motor. */
export async function resolverParametrosEscuela(
  escuelaId: string,
): Promise<Record<string, number>> {
  const { global, override } = await cargarValores(escuelaId);
  return mezclarParametros(global, override);
}

/** Solo las 5 constantes de la curva de desarrollo overrideables por escuela. */
const CLAVES_CURVA_OVERRIDEABLE = [
  "CURVA_GANANCIA_ENTRENO",
  "CURVA_GANANCIA_PARTIDO",
  "CURVA_TOPE_MEN_BONUS",
  "CURVA_TOPE_RENDIMIENTO_BONUS",
  "CURVA_UMBRAL_AUSENCIAS",
] as const;

async function cargarValoresCurva(escuelaId: string): Promise<{
  global: Record<string, number>;
  override: Record<string, number>;
}> {
  const [curvaGlobal, overrides] = await Promise.all([
    listarParametrosPorPrefijo("CURVA_"),
    listarOverrides(escuelaId),
  ]);
  const dbGlobal = Object.fromEntries(curvaGlobal.map((p) => [p.clave, p.valor]));
  return {
    global: { ...PARAMETROS_DEFECTO, ...dbGlobal },
    override: Object.fromEntries(overrides.map((o) => [o.clave, o.valor])),
  };
}

/** Filas para la UI del SUPER_ADMIN (panel /admin/parametros, modo escuela). */
export async function listarMetricasCurvaEscuelaAdmin(
  ctx: AuthContext,
  escuelaId: string,
): Promise<FilaParametro[]> {
  requirePermiso(ctx, "EDITAR_PARAMETROS_GLOBALES");
  // Mismo criterio que `listarMetricasEscuelaAdmin`: el escuelaId llega del
  // request, el guard de tenant va acá (AGENTS.md §5).
  assertTenant(ctx, escuelaId);
  if (!(await obtenerEscuela(escuelaId))) throw new NotFoundError("Escuela no encontrada.");
  const { global, override } = await cargarValoresCurva(escuelaId);
  return resolverParametros([...CLAVES_CURVA_OVERRIDEABLE], global, override);
}

function curvaDesde(
  global: Record<string, number>,
  override: Record<string, number>,
): Curva {
  const efectivo = mezclarParametros(global, override);
  return {
    ...CURVA,
    GANANCIA_ENTRENO: efectivo.CURVA_GANANCIA_ENTRENO,
    GANANCIA_PARTIDO: efectivo.CURVA_GANANCIA_PARTIDO,
    TOPE_MEN_BONUS: efectivo.CURVA_TOPE_MEN_BONUS,
    TOPE_RENDIMIENTO_BONUS: efectivo.CURVA_TOPE_RENDIMIENTO_BONUS,
    UMBRAL_AUSENCIAS: efectivo.CURVA_UMBRAL_AUSENCIAS,
  };
}

/**
 * Objeto CURVA completo (10 keys) con los 5 overrideables resueltos para esta
 * escuela. Las otras 5 quedan en su valor hardcodeado (nunca son overrideables
 * por escuela).
 */
export async function resolverCurvaEscuela(escuelaId: string): Promise<Curva> {
  const { global, override } = await cargarValoresCurva(escuelaId);
  return curvaDesde(global, override);
}

/** Lo mismo para varias escuelas, con dos consultas en total (cron diario). */
export async function resolverCurvasEscuelas(
  escuelaIds: string[],
): Promise<Map<string, Curva>> {
  if (escuelaIds.length === 0) return new Map();
  const [curvaGlobal, overrides] = await Promise.all([
    listarParametrosPorPrefijo("CURVA_"),
    listarOverridesDeEscuelas(escuelaIds),
  ]);
  const global = {
    ...PARAMETROS_DEFECTO,
    ...Object.fromEntries(curvaGlobal.map((p) => [p.clave, p.valor])),
  };
  return new Map(
    escuelaIds.map((escuelaId) => [
      escuelaId,
      curvaDesde(
        global,
        Object.fromEntries(
          overrides.filter((o) => o.escuelaId === escuelaId).map((o) => [o.clave, o.valor]),
        ),
      ),
    ]),
  );
}
