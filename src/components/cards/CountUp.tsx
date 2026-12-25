"use client";

import { useEffect, useState } from "react";
import { prefiereMovimientoReducido } from "@/lib/use-movimiento-reducido";

/**
 * Cuenta ascendente de un número. Con reveal=false muestra el valor final.
 * Respeta prefers-reduced-motion (salta al valor sin animar).
 */
export function CountUp({
  value,
  reveal = false,
  duration = 0.9,
}: {
  value: number;
  reveal?: boolean;
  duration?: number;
}) {
  const [display, setDisplay] = useState(reveal ? 0 : value);

  useEffect(() => {
    if (!reveal) {
      return;
    }
    const total = prefiereMovimientoReducido() ? 0 : duration * 1000;
    let inicio: number | null = null;
    const paso = (ahora: number) => {
      inicio ??= ahora;
      const t = total === 0 ? 1 : Math.min(1, (ahora - inicio) / total);
      // Arranca rápido y frena al llegar.
      setDisplay(Math.round(value * (1 - (1 - t) ** 3)));
      if (t < 1) cuadro = requestAnimationFrame(paso);
    };
    let cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [value, reveal, duration]);

  // Sin reveal mostramos el valor directo: así el simulador refleja en vivo
  // los cambios de stats (display solo sirve para la animación de revelado).
  return <>{reveal ? display : value}</>;
}
