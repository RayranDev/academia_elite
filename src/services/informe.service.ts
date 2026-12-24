import type { AuthContext } from "@/lib/auth/context";
import { requireRole, requireEscuela, assertOwnPlayer } from "@/lib/auth/guards";
import { NotFoundError } from "@/lib/errors";
import { listarHijos, obtenerJugador } from "@/repositories/jugador.repository";
import { listarEvaluacionesJugador } from "@/repositories/evaluacion.repository";
import { obtenerEscuela } from "@/repositories/escuela.repository";
import {
  asistenciasEnRango,
  estadisticasEnRango,
  logrosEnRango,
  objetivosDelJugador,
  comentariosVisiblesEnRango,
} from "@/repositories/informe.repository";
import { categoriasDelDt } from "@/services/dt-scope";
import { fotoCartaUrl } from "@/services/jugador.service";
import { aPlayerCardData } from "@/lib/mappers/player-card";
import { aPieHabil } from "@/lib/mappers/pie-habil";
import {
  diaDeISO,
  diaEscuelaDe,
  diaSiguienteISO,
  hoyISO,
  inicioDeDiaEscuela,
} from "@/lib/fecha-calendario";
import {
  comparar,
  elegirEvaluaciones,
  rangoPedido,
  type Comparacion,
} from "@/lib/informe-progreso";
import { cambiosDeReglas, leerBonus, textoBonus } from "@/lib/reglas-evaluacion";
import { LIMITES_MEDIDAS } from "@/lib/limites-medidas";
import { INVERSO_PRUEBA, PRUEBAS_FISICAS } from "@/lib/stats-engine/ranges";
import type { PieHabil, PlayerCardData } from "@/types";

export interface CartaInformeDTO {
  /** Día de la escuela en que se evaluó. */
  dia: string;
  card: PlayerCardData;
  /** Lo que sumaron los logros ("+2 en PAS"); null si la carta es solo lo medido. */
  bonus: string | null;
}

export interface InformeDTO {
  jugador: {
    id: string;
    nombre: string;
    apellido: string;
    categoriaNombre: string;
    posicion: string;
    /** Dato deportivo. Los de salud no van en un informe que se imprime. */
    pieHabil: PieHabil | null;
  };
  escuelaNombre: string;
  desde: string;
  hasta: string;
  cartaInicio: CartaInformeDTO | null;
  cartaFin: CartaInformeDTO | null;
  /** No hubo evaluación dentro del período: se muestra la última anterior. */
  sinEvaluacionNueva: boolean;
  carta: Comparacion[];
  /** Qué cambió en el cálculo entre las dos cartas; vacío si se comparan bien. */
  cambiosDeReglas: string[];
  /** La media en cada evaluación hasta el cierre del período (máximo 8). */
  evolucion: { dia: string; ovr: number }[];
  fisicas: (Comparacion & { unidad: string; serie: number[]; menorEsMejor: boolean })[];
  tecnicas: Comparacion[];
  actitud: Comparacion[];
  asistencia: {
    entrenamientos: { presentes: number; total: number };
    partidos: { presentes: number; total: number };
    justificadas: number;
  };
  partidos: { jugados: number; goles: number; asistencias: number };
  logros: { nombre: string; dia: string }[];
  objetivos: { stat: string; meta: number; actual: number; hasta: string; cumplido: boolean }[];
  comentarios: { texto: string; dia: string }[];
}

const STATS = ["ovr", "rit", "tir", "pas", "reg", "def", "fis", "men"] as const;

const TECNICAS = [
  ["controlBalon", "Control de balón"],
  ["pase", "Pase"],
  ["tiro", "Tiro"],
  ["regate", "Regate"],
] as const;

const ACTITUD = [
  ["actitud", "Actitud"],
  ["concentracion", "Concentración"],
  ["trabajoEquipo", "Trabajo en equipo"],
  ["resiliencia", "Resiliencia"],
] as const;

/**
 * El jugador, solo si quien pide puede verlo: el DT los de sus categorías, la
 * escuela los suyos y la familia sus hijos. Para cualquier otro no existe.
 */
async function jugadorVisible(ctx: AuthContext, jugadorId: string) {
  requireRole(ctx, ["DT", "ESCUELA_ADMIN", "JUGADOR"]);
  let escuelaId: string;
  let categorias: string[] | null = null;

  if (ctx.rol === "DT") {
    const scope = await categoriasDelDt(ctx);
    escuelaId = scope.escuelaId;
    categorias = scope.categoriaIds;
  } else if (ctx.rol === "JUGADOR") {
    const hijos = await listarHijos(ctx.userId);
    assertOwnPlayer(ctx, jugadorId, hijos.map((h) => h.id));
    escuelaId = hijos.find((h) => h.id === jugadorId)!.escuelaId;
  } else {
    escuelaId = requireEscuela(ctx);
  }

  const jugador = await obtenerJugador(escuelaId, jugadorId);
  if (
    !jugador ||
    jugador.estado === "ELIMINADO" ||
    (categorias && !categorias.includes(jugador.categoriaId))
  ) {
    throw new NotFoundError("Jugador no encontrado.");
  }
  return { jugador, escuelaId };
}

/** Los hijos entre los que la familia puede elegir. */
export async function listarHijosParaInforme(ctx: AuthContext) {
  requireRole(ctx, ["JUGADOR"]);
  const hijos = await listarHijos(ctx.userId);
  return hijos.map((h) => ({ id: h.id, nombre: `${h.nombre} ${h.apellido}` }));
}

export async function obtenerInforme(
  ctx: AuthContext,
  jugadorId: string,
  pedido: { desde?: string; hasta?: string } = {},
): Promise<InformeDTO> {
  const { jugador, escuelaId } = await jugadorVisible(ctx, jugadorId);
  const hoy = hoyISO();
  const { desde, hasta } = rangoPedido(pedido.desde, pedido.hasta, hoy);
  const inicio = inicioDeDiaEscuela(desde);
  const fin = inicioDeDiaEscuela(diaSiguienteISO(hasta));

  const [escuela, evaluaciones, asistencias, estadisticas, logros, objetivos, comentarios] =
    await Promise.all([
      obtenerEscuela(escuelaId),
      listarEvaluacionesJugador(escuelaId, jugadorId),
      asistenciasEnRango(escuelaId, jugadorId, inicio, fin),
      estadisticasEnRango(escuelaId, jugadorId, inicio, fin),
      logrosEnRango(escuelaId, jugadorId, inicio, fin),
      objetivosDelJugador(escuelaId, jugadorId),
      comentariosVisiblesEnRango(escuelaId, jugadorId, inicio, fin),
    ]);

  const conStats = evaluaciones
    .filter((e) => e.statsCalculados)
    .map((e) => ({ ...e, dia: diaEscuelaDe(e.fecha) }));
  const elegidas = elegirEvaluaciones(conStats, desde, hasta);
  const antes = elegidas.inicio;
  const ahora = elegidas.fin;
  // Una por día (la última) y solo las recientes, para que se pueda leer.
  const historia = [
    ...new Map(conStats.filter((e) => e.dia <= hasta).map((e) => [e.dia, e])).values(),
  ].slice(-8);

  const escudo = escuela?.logoUrl ? `/api/archivos/escudo/${escuelaId}` : undefined;
  const carta = (e: typeof ahora): CartaInformeDTO | null =>
    e && {
      dia: e.dia,
      card: aPlayerCardData(jugador, e.statsCalculados!, fotoCartaUrl(jugador), escudo),
      bonus: textoBonus(
        leerBonus(e.statsCalculados!.bonusDetalle),
        e.statsCalculados!.bonusAplicado,
      ),
    };

  const entrenos = asistencias.filter((a) => a.evento.tipo === "ENTRENAMIENTO");
  const partidos = asistencias.filter((a) => a.evento.tipo === "PARTIDO");
  const conteo = (filas: typeof asistencias) => ({
    presentes: filas.filter((a) => a.presente).length,
    total: filas.length,
  });
  // El cierre del partido guarda una fila por convocado: quien fue marcado
  // ausente (y no anotó nada) no lo jugó.
  const ausente = new Set(asistencias.filter((a) => !a.presente).map((a) => a.eventoId));
  const jugados = estadisticas.filter(
    (e) => !ausente.has(e.eventoId) || e.goles + e.asistencias > 0,
  );
  // Un objetivo se juzga con lo medido hasta su fecha límite, no con lo de hoy.
  const puntajeAl = (stat: string, dia: string) =>
    conStats.filter((e) => e.dia <= dia).at(-1)?.statsCalculados![
      stat.toLowerCase() as (typeof STATS)[number]
    ] ?? 0;

  return {
    jugador: {
      id: jugador.id,
      nombre: jugador.nombre,
      apellido: jugador.apellido,
      categoriaNombre: jugador.categoria.nombre,
      posicion: jugador.posicion,
      pieHabil: aPieHabil(jugador.pieHabil),
    },
    escuelaNombre: escuela?.nombre ?? "",
    desde,
    hasta,
    cartaInicio: carta(antes),
    cartaFin: carta(ahora),
    sinEvaluacionNueva: elegidas.sinEvaluacionNueva,
    carta: ahora
      ? STATS.map((s) =>
          comparar(
            s.toUpperCase(),
            antes?.statsCalculados?.[s] ?? null,
            ahora.statsCalculados![s],
          ),
        )
      : [],
    cambiosDeReglas:
      antes && ahora ? cambiosDeReglas(antes.statsCalculados!, ahora.statsCalculados!) : [],
    evolucion: historia.map((e) => ({ dia: e.dia, ovr: e.statsCalculados!.ovr })),
    fisicas: ahora
      ? PRUEBAS_FISICAS.map((p) => ({
          ...comparar(LIMITES_MEDIDAS[p].prueba, antes?.[p] ?? null, ahora[p], INVERSO_PRUEBA[p]),
          // "de nivel" sirve en una frase ("entre 1 y 20 de nivel"), no como rótulo.
          unidad: LIMITES_MEDIDAS[p].unidad.replace(/^de /, ""),
          serie: historia.map((e) => e[p]),
          menorEsMejor: INVERSO_PRUEBA[p],
        }))
      : [],
    tecnicas: ahora
      ? TECNICAS.map(([k, etiqueta]) => comparar(etiqueta, antes?.[k] ?? null, ahora[k]))
      : [],
    actitud: ahora
      ? ACTITUD.map(([k, etiqueta]) => comparar(etiqueta, antes?.[k] ?? null, ahora[k]))
      : [],
    asistencia: {
      entrenamientos: conteo(entrenos),
      partidos: conteo(partidos),
      justificadas: [...entrenos, ...partidos].filter((a) => !a.presente && a.justificado)
        .length,
    },
    partidos: {
      jugados: jugados.length,
      goles: jugados.reduce((t, e) => t + e.goles, 0),
      asistencias: jugados.reduce((t, e) => t + e.asistencias, 0),
    },
    logros: logros.map((l) => ({ nombre: l.logro.nombre, dia: diaEscuelaDe(l.otorgadoEn) })),
    // Los que se vencieron sin cumplir no se le muestran al chico.
    objetivos: objetivos
      .map((o) => {
        const limite = diaDeISO(o.fechaLimite.toISOString());
        const corte = limite < hasta ? limite : hasta;
        const actual = puntajeAl(o.stat, corte);
        return {
          stat: o.stat,
          meta: o.valorMeta,
          actual,
          hasta: limite,
          cumplido: o.estado === "CUMPLIDO" || actual >= o.valorMeta,
        };
      })
      .filter((o) => o.hasta >= desde && (o.cumplido || o.hasta >= hoy)),
    comentarios: comentarios.map((c) => ({ texto: c.texto, dia: diaEscuelaDe(c.createdAt) })),
  };
}
