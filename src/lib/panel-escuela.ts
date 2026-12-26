import { porcentaje } from "@/lib/evaluacion";
import { compararMitades, sumarPorSemana } from "@/lib/semanas";

/**
 * Lo que decide el inicio de la escuela (PURO): qué espera una acción de la dirección y
 * si los jugadores están viniendo.
 */

/** De lo más a lo menos urgente: primero lo que hace esperar a una familia. */
export const ASUNTOS_ESCUELA = [
  "PAGO_POR_REVISAR",
  "VINCULO_POR_CONFIRMAR",
  "SOLICITUD_SIN_APROBAR",
  "CUOTAS_SIN_GENERAR",
  "EN_MORA",
  "SIN_CARTA",
  "EVALUACION_VENCIDA",
  "APTO_VENCIDO",
] as const;
export type AsuntoEscuela = (typeof ASUNTOS_ESCUELA)[number];

/** Los asuntos con algo pendiente, en orden. Sin ceros. */
export function asuntosDeEscuela(
  cantidades: Record<AsuntoEscuela, number>,
): { asunto: AsuntoEscuela; cantidad: number }[] {
  return ASUNTOS_ESCUELA.map((asunto) => ({ asunto, cantidad: cantidades[asunto] })).filter(
    (a) => a.cantidad > 0,
  );
}

export interface AsistenciaSemanal {
  /** `porcentaje` es null en las semanas sin ninguna lista pasada: no es un cero. */
  semanas: { desde: string; porcentaje: number | null }[];
  reciente: number | null;
  anterior: number | null;
}

export function asistenciaSemanal(
  eventos: { inicio: Date; presentes: number; total: number }[],
  ahora: Date = new Date(),
): AsistenciaSemanal {
  const presentes = sumarPorSemana(
    eventos.map((e) => ({ fecha: e.inicio, cantidad: e.presentes })),
    ahora,
  );
  const marcas = sumarPorSemana(
    eventos.map((e) => ({ fecha: e.inicio, cantidad: e.total })),
    ahora,
  );
  const tasa = (parte: number, total: number) =>
    total === 0 ? null : Math.round(porcentaje(parte, total));
  const mitadPresentes = compararMitades(presentes);
  const mitadMarcas = compararMitades(marcas);
  return {
    semanas: marcas.map((s, i) => ({
      desde: s.desde,
      porcentaje: tasa(presentes[i].total, s.total),
    })),
    reciente: tasa(mitadPresentes.reciente, mitadMarcas.reciente),
    anterior: tasa(mitadPresentes.anterior, mitadMarcas.anterior),
  };
}
