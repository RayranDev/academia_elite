"use client";

import { useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import type { EvolucionPunto } from "@/services/hub-jugador.service";

const METRICAS = ["ovr", "rit", "tir", "pas", "reg", "def", "fis", "men"] as const;
type Metrica = (typeof METRICAS)[number];

export interface GraficoEvolucionProps {
  datos: EvolucionPunto[];
  /** Punto "hoy" de la línea punteada (solo se dibuja en la métrica OVR —
   * ver CURVA-DE-DESARROLLO.md §2/§7: los stats duros nunca se proyectan,
   * solo se mueven con una evaluación real). */
  proyeccion?: { fecha: string; ovr: number } | null;
}

/**
 * El gráfico en sí, con su librería (~100 KB). No importarlo directo: va siempre por
 * `EvolutionChart`, que lo carga solo cuando está por verse. Nunca corre en el
 * servidor, así que puede formatear fechas en la zona de quien mira.
 */
export default function GraficoEvolucion({ datos, proyeccion }: GraficoEvolucionProps) {
  const [metrica, setMetrica] = useState<Metrica>("ovr");

  // La punteada es solo de OVR: el resto de los stats nunca se proyecta.
  const mostrarProyeccion = metrica === "ovr" && !!proyeccion;
  const formatearFecha = (iso: string) =>
    new Date(iso).toLocaleDateString("es", { day: "2-digit", month: "short" });

  interface PuntoChart {
    fecha: string;
    valor: number | undefined;
    valorProyectado: number | undefined;
  }

  const data: PuntoChart[] = datos.map((d, i) => ({
    fecha: formatearFecha(d.fecha),
    valor: d[metrica],
    // El último punto real arranca la punteada exactamente donde termina
    // la sólida (mismo valor, misma fecha) — sin esto quedaría un salto.
    valorProyectado: mostrarProyeccion && i === datos.length - 1 ? d.ovr : undefined,
  }));
  if (mostrarProyeccion) {
    data.push({
      fecha: formatearFecha(proyeccion!.fecha),
      valor: undefined,
      valorProyectado: proyeccion!.ovr,
    });
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1">
        {METRICAS.map((m) => (
          <button
            key={m}
            onClick={() => setMetrica(m)}
            className={`rounded px-2 py-1 text-xs font-semibold uppercase ${
              metrica === m
                ? "bg-brand text-base"
                : "bg-surface-2 text-muted hover:text-foreground"
            }`}
          >
            {m}
          </button>
        ))}
      </div>
      <ResponsiveContainer width="100%" height={240}>
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
          <CartesianGrid stroke="var(--color-subtle)" strokeDasharray="3 3" />
          <XAxis dataKey="fecha" stroke="var(--color-muted)" fontSize={12} />
          <YAxis domain={[0, 99]} stroke="var(--color-muted)" fontSize={12} />
          <Tooltip
            contentStyle={{
              background: "var(--color-surface)",
              border: "1px solid var(--color-subtle)",
              borderRadius: 8,
              color: "var(--color-foreground)",
            }}
          />
          <Line
            type="monotone"
            dataKey="valor"
            name={metrica.toUpperCase()}
            stroke="var(--brand)"
            strokeWidth={3}
            dot={{ r: 4 }}
            isAnimationActive
          />
          {mostrarProyeccion && (
            <Line
              type="monotone"
              dataKey="valorProyectado"
              name="Proyección"
              stroke="var(--brand)"
              strokeWidth={2}
              strokeDasharray="5 5"
              dot={{ r: 3 }}
              connectNulls
              isAnimationActive={false}
            />
          )}
        </LineChart>
      </ResponsiveContainer>
      {mostrarProyeccion && (
        <p className="mt-2 text-xs text-muted">
          La punteada es una proyección — se confirma recién en la próxima
          evaluación.
        </p>
      )}
    </div>
  );
}
