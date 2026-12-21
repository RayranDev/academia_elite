import { hoyISO } from "@/lib/fecha-calendario";

/**
 * «Quienes más progresan»: cálculo puro del cambio de OVR de cada jugador entre
 * su primera y su última evaluación de un periodo. Sin Prisma ni React.
 */

export const MESES_PROGRESO = 6;
const MAX_FILAS = 20;

export interface JugadorConEvaluaciones {
  jugadorId: string;
  nombre: string;
  apellido: string;
  categoriaNombre: string;
  evaluaciones: { fecha: Date; ovr: number }[];
}

export interface FilaProgresoOvr {
  jugadorId: string;
  nombre: string;
  apellido: string;
  categoriaNombre: string;
  ovrAntes: number;
  ovrAhora: number;
  cambio: number;
  evaluaciones: number;
}

export interface ProgresoOvr {
  /** Solo cambios positivos, del mayor al menor. */
  filas: FilaProgresoOvr[];
  /** Jugadores con 2 o más evaluaciones (hayan subido o no). */
  conComparacion: number;
  /** Jugadores fuera por tener menos de 2 evaluaciones. */
  sinComparacion: number;
}

export function calcularProgresoOvr(
  jugadores: JugadorConEvaluaciones[],
): ProgresoOvr {
  const comparables = jugadores.filter((j) => j.evaluaciones.length >= 2);

  const filas = comparables
    .map((j) => {
      const orden = [...j.evaluaciones].sort(
        (a, b) => a.fecha.getTime() - b.fecha.getTime(),
      );
      const ovrAntes = orden[0].ovr;
      const ovrAhora = orden[orden.length - 1].ovr;
      return {
        jugadorId: j.jugadorId,
        nombre: j.nombre,
        apellido: j.apellido,
        categoriaNombre: j.categoriaNombre,
        ovrAntes,
        ovrAhora,
        cambio: ovrAhora - ovrAntes,
        evaluaciones: orden.length,
      };
    })
    .filter((f) => f.cambio > 0)
    .sort(
      (a, b) =>
        b.cambio - a.cambio ||
        b.ovrAhora - a.ovrAhora ||
        a.apellido.localeCompare(b.apellido, "es"),
    )
    .slice(0, MAX_FILAS);

  return {
    filas,
    conComparacion: comparables.length,
    sinComparacion: jugadores.length - comparables.length,
  };
}

/**
 * Días de la escuela que abarca el periodo: desde el mismo día de hace 6 meses
 * (o el último del mes, si no existe) hasta hoy.
 */
export function inicioPeriodoProgreso(ahora: Date = new Date()): {
  desde: string;
  hasta: string;
} {
  const hasta = hoyISO(ahora);
  const [anio, mes, dia] = hasta.split("-").map(Number);
  const mesInicial = mes - 1 - MESES_PROGRESO;
  const ultimoDia = new Date(Date.UTC(anio, mesInicial + 1, 0)).getUTCDate();
  const desde = new Date(Date.UTC(anio, mesInicial, Math.min(dia, ultimoDia)))
    .toISOString()
    .slice(0, 10);
  return { desde, hasta };
}
