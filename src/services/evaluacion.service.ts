import type { AuthContext } from "@/lib/auth/context";
import { requireRole, requireEscuela, assertTenant } from "@/lib/auth/guards";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { categoriasDelDt } from "@/services/dt-scope";
import { registrarAuditoria } from "@/services/audit.service";
import { notificar } from "@/services/notificacion.service";
import { cuentasDelJugador } from "@/lib/vinculo";
import { obtenerJugador } from "@/repositories/jugador.repository";
import { obtenerEntrenador } from "@/repositories/entrenador.repository";
import { obtenerEscuela } from "@/repositories/escuela.repository";
import { obtenerParametroGlobal } from "@/repositories/parametro.repository";
import { resolverParametrosEscuela } from "@/services/parametro-escuela.service";
import {
  bonusPendientes,
  crearEvaluacionConStats,
  obtenerEvaluacion,
  marcarEvaluacionAnulada,
} from "@/repositories/evaluacion.repository";
import { listarConfigLogrosEscuela } from "@/repositories/logro.repository";
import { logroDisponibleParaEscuela } from "@/lib/logros";
import {
  computeStats,
  umbralesDesdeParametros,
  type BonusLogro,
  type MedidasEvaluacion,
  type ResultadoStats,
  PESO_MEN_DEFECTO,
} from "@/lib/stats-engine";
import { obtenerRangosFisicosDeCategoria } from "@/services/categoria-rango.service";
import type { EvaluacionInput } from "@/lib/validators/evaluacion";
import type { Posicion } from "@/types";

/**
 * Crea una evaluación INMUTABLE y su snapshot de stats (la carta "nace").
 * Consume los logros BONUS pendientes hasta el tope de la escuela. Atómico.
 */
export async function crearEvaluacion(
  ctx: AuthContext,
  input: EvaluacionInput,
): Promise<ResultadoStats> {
  const { escuelaId, entrenadorId, categoriaIds } = await categoriasDelDt(ctx);

  const jugador = await obtenerJugador(escuelaId, input.jugadorId);
  if (!jugador || !categoriaIds.includes(jugador.categoriaId)) {
    throw new NotFoundError("Jugador no encontrado.");
  }
  if (jugador.estado !== "ACTIVO") {
    throw new ValidationError("Solo se evalúan jugadores activos.");
  }

  const resultado = await evaluarJugadorCore(escuelaId, entrenadorId, jugador, input);
  await avisarCartaLista(jugador);
  return resultado;
}

type JugadorEval = NonNullable<Awaited<ReturnType<typeof obtenerJugador>>>;

/**
 * Avisa a la familia que hay carta nueva. `jugador` es el leído ANTES de evaluar: sin
 * stats, esta fue su primera evaluación. Solo llega a cuentas confirmadas y no lleva
 * puntajes. La evaluación ya quedó guardada: si el aviso falla, no se la da por
 * fallida (el entrenador la repetiría y quedaría duplicada).
 */
export async function avisarCartaLista(jugador: JugadorEval): Promise<void> {
  try {
    await notificar(cuentasDelJugador(jugador), {
      tipo: "CARTA_LISTA",
      titulo: jugador.stats.length === 0
        ? `La carta de ${jugador.nombre} ya está lista`
        : `La carta de ${jugador.nombre} se actualizó`,
      cuerpo: "Su entrenador guardó una evaluación nueva. Entra a verla.",
      url: `/jugador?hijo=${jugador.id}`,
    });
  } catch (e) {
    console.error("No se pudo avisar de la carta nueva:", e);
  }
}

/**
 * Núcleo de la evaluación (sin auth): calcula stats y crea Evaluacion +
 * StatsCalculados en una transacción. Lo usan el alta del DT y la jornada de
 * medición masiva (DT y Súper Admin). El llamador ya validó rol y estado; que el
 * jugador y el entrenador sean de la escuela se comprueba acá.
 *
 * `opciones.fecha` es un override OPCIONAL (default `new Date()`, mismo
 * comportamiento que antes) para poder sembrar evaluaciones retroactivas
 * reproducibles (demo de evolución) sin duplicar esta lógica en un script:
 * fija tanto `Evaluacion.fecha` como `StatsCalculados.createdAt` y la
 * ventana de disponibilidad de logros, para que una jornada "del pasado" no
 * consuma bonus con reglas de HOY.
 */
export async function evaluarJugadorCore(
  escuelaId: string,
  entrenadorId: string,
  jugador: JugadorEval,
  input: EvaluacionInput,
  opciones: { fecha?: Date } = {},
): Promise<ResultadoStats> {
  // No se confía en el llamador: jugador y entrenador tienen que ser de la escuela.
  if (jugador.escuelaId !== escuelaId) throw new NotFoundError("Jugador no encontrado.");
  if (!(await obtenerEntrenador(escuelaId, entrenadorId))) {
    throw new NotFoundError("Entrenador no encontrado.");
  }
  const fecha = opciones.fecha ?? new Date();
  const [escuela, paramMen, pendientesTodos, configsLogros, valoresEfectivos] =
    await Promise.all([
      obtenerEscuela(escuelaId),
      obtenerParametroGlobal("PESO_MEN_EN_OVR"),
      bonusPendientes(escuelaId, jugador.id),
      listarConfigLogrosEscuela(escuelaId),
      // M9: valores efectivos = global + override de la escuela (RANGO_/UMBRAL_).
      resolverParametrosEscuela(escuelaId),
    ]);
  const tope = escuela?.topeBonusEntreEvals ?? 3;
  const pesoMen = paramMen?.valor ?? PESO_MEN_DEFECTO;

  // Solo cuentan logros activos y dentro de su ventana para la escuela (G6).
  const configPorLogro = new Map(configsLogros.map((c) => [c.logroId, c]));
  const ahora = fecha;
  const pendientes = pendientesTodos.filter((lj) =>
    logroDisponibleParaEscuela(
      lj.logro,
      escuelaId,
      configPorLogro.get(lj.logroId) ?? null,
      ahora,
    ),
  );

  // Capping de bonus en el servicio: decide qué logros se consumen (greedy
  // hasta el tope) y pasa solo esos al motor.
  let acumulado = 0;
  const bonus: BonusLogro[] = [];
  const consumidos: string[] = [];
  for (const lj of pendientes) {
    if (acumulado >= tope) break;
    const valor = lj.logro.valorBonus ?? 0;
    const stat = lj.logro.statBonus;
    if (!stat || valor <= 0) continue;
    const aplicar = Math.min(valor, tope - acumulado);
    bonus.push({ stat: stat as BonusLogro["stat"], valor: aplicar, logro: lj.logro.nombre });
    consumidos.push(lj.id);
    acumulado += aplicar;
  }

  // Rangos físicos por CATEGORÍA (Fase B, reemplaza el rango fijo por
  // GrupoEdad) y umbrales de nivel (M8) con override por escuela (M9).
  const rangos = await obtenerRangosFisicosDeCategoria(escuelaId, jugador.categoriaId);
  const umbrales = umbralesDesdeParametros(valoresEfectivos);
  const medidas: MedidasEvaluacion = {
    sprint30mSeg: input.sprint30mSeg,
    saltoVerticalCm: input.saltoVerticalCm,
    agilidadIllinoisSeg: input.agilidadIllinoisSeg,
    resistenciaYoyoNivel: input.resistenciaYoyoNivel,
    controlBalon: input.controlBalon,
    pase: input.pase,
    tiro: input.tiro,
    regate: input.regate,
    actitud: input.actitud,
    concentracion: input.concentracion,
    trabajoEquipo: input.trabajoEquipo,
    resiliencia: input.resiliencia,
  };

  const resultado = computeStats(medidas, {
    posicion: jugador.posicion as Posicion,
    rangos,
    pesoMenEnOvr: pesoMen,
    topeBonus: tope,
    bonus,
    umbrales,
  });

  await crearEvaluacionConStats(escuelaId, {
    jugadorId: jugador.id,
    entrenadorId,
    fecha,
    medidas,
    observacionesPrivadas: input.observacionesPrivadas || null,
    stats: resultado,
    logrosConsumidos: consumidos,
  });

  return resultado;
}

/**
 * Variante de `evaluarJugadorCore` para consumidores que solo tienen el id
 * del jugador (p. ej. el seed de la demo de evolución): resuelve el jugador
 * ACÁ ADENTRO, para que el llamador no tenga que importar
 * `@/repositories/jugador.repository` directo — la resolución de datos se
 * queda detrás del servicio, como exige la arquitectura por capas
 * (AGENTS.md §4). Sin auth, igual que `evaluarJugadorCore`: el llamador ya
 * validó rol/tenant/estado (o, como el seed, opera fuera del borde HTTP).
 */
export async function evaluarJugadorPorId(
  escuelaId: string,
  entrenadorId: string,
  jugadorId: string,
  input: EvaluacionInput,
  opciones: { fecha?: Date } = {},
): Promise<ResultadoStats> {
  const jugador = await obtenerJugador(escuelaId, jugadorId);
  if (!jugador) throw new NotFoundError("Jugador no encontrado.");
  return evaluarJugadorCore(escuelaId, entrenadorId, jugador, input, opciones);
}

/**
 * Anula una evaluación (solo ESCUELA_ADMIN, con motivo → AuditLog).
 * Las evaluaciones no se editan: se anulan y se crea una nueva.
 */
export async function anularEvaluacion(
  ctx: AuthContext,
  evaluacionId: string,
  motivo: string,
): Promise<void> {
  requireRole(ctx, ["ESCUELA_ADMIN"]);
  const escuelaId = requireEscuela(ctx);
  const evaluacion = await obtenerEvaluacion(escuelaId, evaluacionId);
  if (!evaluacion) throw new NotFoundError("Evaluación no encontrada.");
  assertTenant(ctx, evaluacion.escuelaId);
  await marcarEvaluacionAnulada(escuelaId, evaluacionId);
  await registrarAuditoria(ctx, {
    accion: "ANULAR_EVALUACION",
    entidad: "Evaluacion",
    entidadId: evaluacionId,
    escuelaId,
    motivo,
  });
}
