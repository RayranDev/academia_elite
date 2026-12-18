/**
 * Cálculos de los reportes contables. Puros: mismas entradas, mismas salidas,
 * sin Prisma ni React. La plata se suma en centavos para que los totales cuadren.
 */

export interface Movimiento {
  id: string;
  /** Día de almanaque `YYYY-MM-DD` en que la plata entró o salió. */
  fecha: string;
  tipo: "INGRESO" | "EGRESO";
  detalle: string;
  medio: string | null;
  referencia: string | null;
  monto: number;
}

export interface TotalPorMedio {
  medio: string | null;
  entradas: number;
  salidas: number;
  saldo: number;
}

export interface LibroCaja {
  movimientos: (Movimiento & { saldo: number })[];
  entradas: number;
  salidas: number;
  saldo: number;
  porMedio: TotalPorMedio[];
}

const aCentavos = (v: number) => Math.round(v * 100);
const aPesos = (c: number) => c / 100;

/** Suma montos sin arrastrar el error de los decimales en coma flotante. */
export function sumarPlata(montos: number[]): number {
  return aPesos(montos.reduce((total, m) => total + aCentavos(m), 0));
}

/** Ordena por fecha (lo que entra antes que lo que sale) y acumula el saldo. */
export function armarLibroCaja(movimientos: Movimiento[]): LibroCaja {
  const orden = [...movimientos].sort(
    (a, b) => a.fecha.localeCompare(b.fecha) || b.tipo.localeCompare(a.tipo),
  );
  let saldo = 0;
  let entradas = 0;
  let salidas = 0;
  const medios = new Map<string | null, { entradas: number; salidas: number }>();

  const filas = orden.map((m) => {
    const centavos = aCentavos(m.monto);
    const medio = medios.get(m.medio) ?? { entradas: 0, salidas: 0 };
    if (m.tipo === "INGRESO") {
      entradas += centavos;
      medio.entradas += centavos;
      saldo += centavos;
    } else {
      salidas += centavos;
      medio.salidas += centavos;
      saldo -= centavos;
    }
    medios.set(m.medio, medio);
    return { ...m, saldo: aPesos(saldo) };
  });

  return {
    movimientos: filas,
    entradas: aPesos(entradas),
    salidas: aPesos(salidas),
    saldo: aPesos(saldo),
    porMedio: [...medios].map(([medio, t]) => ({
      medio,
      entradas: aPesos(t.entradas),
      salidas: aPesos(t.salidas),
      saldo: aPesos(t.entradas - t.salidas),
    })),
  };
}

export const TRAMOS_ANTIGUEDAD = [
  "1 a 30 días",
  "31 a 60 días",
  "61 a 90 días",
  "Más de 90",
] as const;

/**
 * Días transcurridos desde que la cuota de un período `AAAA-MM` venció: el mes
 * cierra y al día siguiente ya lleva 1. Cero o menos = todavía no vence.
 */
export function diasVencida(periodo: string, hoy: string): number {
  const [anio, mes] = periodo.split("-").map(Number);
  // El día 0 del mes siguiente es el último día del período.
  const cierre = Date.UTC(anio, mes, 0);
  return Math.round((Date.parse(`${hoy}T00:00:00.000Z`) - cierre) / 86_400_000);
}

/** Índice en `TRAMOS_ANTIGUEDAD` de una deuda ya vencida. */
export function tramoDe(dias: number): number {
  if (dias <= 30) return 0;
  if (dias <= 60) return 1;
  if (dias <= 90) return 2;
  return 3;
}

/** `7` → `"000007"`: así se lee y se ordena un número de recibo. */
export function formatearRecibo(numero: number | null): string {
  return numero == null ? "sin número" : String(numero).padStart(6, "0");
}
