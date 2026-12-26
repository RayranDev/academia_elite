import type { AuthContext } from "@/lib/auth/context";
import { requireRole, requireEscuela } from "@/lib/auth/guards";
import { obtenerEscuela } from "@/repositories/escuela.repository";
import {
  asistenciaPorEvento,
  contarJugadoresPorEstado,
  listarPlantillaEscuela,
} from "@/repositories/dashboard-escuela.repository";
import { evaluacionVencida } from "@/lib/evaluacion";
import { asistenciaSemanal, type AsistenciaSemanal } from "@/lib/panel-escuela";
import { inicioDeActividad } from "@/lib/semanas";
import { NIVELES, type Nivel } from "@/types";

// Servicio del inicio de la escuela (Capa 3): el plantel. La cobranza la resume
// `membresia.service.ts`.

export interface ResumenPlantelDTO {
  /** Código de escuela para compartir con las familias (registro/vinculación). */
  codigoRef: string | null;
  inscritos: { activos: number; pendientes: number; total: number };
  /** Activos que ya tienen carta, y su promedio (null si ninguno). */
  conCarta: number;
  ovrPromedio: number | null;
  porNivel: Record<Nivel, number>;
  sinCarta: number;
  evaluacionesVencidas: number;
  asistencia: AsistenciaSemanal;
}

/** Cómo está el plantel de la escuela, para la dirección. */
export async function obtenerResumenPlantel(ctx: AuthContext): Promise<ResumenPlantelDTO> {
  requireRole(ctx, ["ESCUELA_ADMIN"]);
  const escuelaId = requireEscuela(ctx);

  const [conteos, jugadores, escuela, eventos] = await Promise.all([
    contarJugadoresPorEstado(escuelaId),
    listarPlantillaEscuela(escuelaId),
    obtenerEscuela(escuelaId),
    asistenciaPorEvento(escuelaId, inicioDeActividad()),
  ]);

  const frecuencia = escuela?.frecuenciaEvaluacionDias ?? 30;
  const ahora = Date.now();
  const cartas = jugadores.flatMap((j) => j.stats.slice(0, 1));
  const porNivel = Object.fromEntries(NIVELES.map((n) => [n, 0])) as Record<Nivel, number>;
  for (const c of cartas) porNivel[c.nivel as Nivel]++;

  return {
    codigoRef: escuela?.codigoRef ?? null,
    inscritos: {
      activos: conteos.activos,
      pendientes: conteos.pendientes,
      total: conteos.activos + conteos.pendientes + conteos.inactivos,
    },
    conCarta: cartas.length,
    ovrPromedio:
      cartas.length === 0
        ? null
        : Math.round(cartas.reduce((suma, c) => suma + c.ovr, 0) / cartas.length),
    porNivel,
    sinCarta: jugadores.length - cartas.length,
    evaluacionesVencidas: cartas.filter((c) =>
      evaluacionVencida(c.evaluacion.fecha, frecuencia, ahora),
    ).length,
    asistencia: asistenciaSemanal(eventos),
  };
}
