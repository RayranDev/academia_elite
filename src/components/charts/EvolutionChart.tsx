"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { GraficoEvolucionProps } from "@/components/charts/GraficoEvolucion";

/** Reserva el lugar del gráfico (botones + lienzo) para que al llegar nada salte. */
function Hueco() {
  return (
    <div role="status" className="h-[276px]">
      <span className="sr-only">Cargando el gráfico…</span>
      <div aria-hidden className="h-full rounded-xl bg-surface-2 motion-safe:animate-pulse" />
    </div>
  );
}

// Sin SSR: el gráfico mide su contenedor y escribe fechas en la zona de quien mira.
const GraficoEvolucion = dynamic(() => import("@/components/charts/GraficoEvolucion"), {
  ssr: false,
  loading: Hueco,
});

/**
 * Evolución de la carta. La librería de gráficos se descarga recién cuando el gráfico
 * está por entrar en pantalla: en el celular queda lejos del inicio y muchas visitas
 * nunca llegan hasta ahí.
 */
export function EvolutionChart(props: GraficoEvolucionProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [cerca, setCerca] = useState(false);
  const suficientes = props.datos.length >= 2;

  useEffect(() => {
    const hueco = ref.current;
    if (!hueco) return;
    const vigia = new IntersectionObserver(
      (entradas) => {
        if (!entradas.some((e) => e.isIntersecting)) return;
        vigia.disconnect();
        setCerca(true);
      },
      { rootMargin: "300px" },
    );
    vigia.observe(hueco);
    return () => vigia.disconnect();
  }, [suficientes]);

  if (!suficientes) {
    return (
      <p className="text-sm text-muted">
        Necesitas al menos dos evaluaciones para ver la evolución.
      </p>
    );
  }
  return <div ref={ref}>{cerca ? <GraficoEvolucion {...props} /> : <Hueco />}</div>;
}
