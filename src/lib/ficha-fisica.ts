/**
 * Reglas puras de la ficha física (estatura, peso y lesiones). Solo resume lo
 * que se registró: no calcula IMC ni interpreta nada médico.
 */
import type { MedidaCorporal } from "@/lib/limites-medidas";
import type { ZonaLesion } from "@/types";

export interface MedicionDTO {
  id: string;
  fecha: string; // día de almanaque (ISO a medianoche UTC)
  estaturaCm: number | null;
  pesoKg: number | null;
  porFamilia: boolean; // la cargó la familia; si no, la escuela
}

export interface LesionDTO {
  id: string;
  zona: ZonaLesion;
  descripcion: string;
  fechaInicio: string;
  fechaRegreso: string | null;
  porFamilia: boolean; // la cargó la familia; si no, la escuela
}

export interface ResumenMedida {
  actual: number;
  fecha: string;
  /** Diferencia con el primer registro; null si hay uno solo. */
  cambio: number | null;
  desde: string | null;
}

export interface LesionesSeparadas {
  activas: LesionDTO[];
  pasadas: LesionDTO[];
}

/** Último valor de una medida y cuánto cambió desde el primero. */
export function resumirMedida(
  mediciones: MedicionDTO[],
  campo: MedidaCorporal,
): ResumenMedida | null {
  const conDato = mediciones
    .flatMap((m) => {
      const valor = m[campo];
      return valor === null ? [] : [{ valor, fecha: m.fecha }];
    })
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  const primero = conDato[0];
  const ultimo = conDato.at(-1);
  if (!primero || !ultimo) return null;
  const hayHistoria = conDato.length > 1;
  return {
    actual: ultimo.valor,
    fecha: ultimo.fecha,
    cambio: hayHistoria ? Math.round((ultimo.valor - primero.valor) * 10) / 10 : null,
    desde: hayHistoria ? primero.fecha : null,
  };
}

/** Activas (sin fecha de regreso) y pasadas, la más reciente primero. */
export function separarLesiones(lesiones: LesionDTO[]): LesionesSeparadas {
  const ordenadas = [...lesiones].sort((a, b) => b.fechaInicio.localeCompare(a.fechaInicio));
  return {
    activas: ordenadas.filter((l) => l.fechaRegreso === null),
    pasadas: ordenadas.filter((l) => l.fechaRegreso !== null),
  };
}

// Sin separador de miles: los valores nunca llegan a cuatro cifras.
const NUMERO = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 });

export function formatearMedida(valor: number): string {
  return NUMERO.format(valor);
}

export function formatearCambio(cambio: number, unidad: string): string {
  if (cambio === 0) return "Sin cambio";
  return `${cambio > 0 ? "+" : "-"}${formatearMedida(Math.abs(cambio))} ${unidad}`;
}
