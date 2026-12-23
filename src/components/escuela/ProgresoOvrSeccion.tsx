import { TrendingUp } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { FechaCalendario } from "@/components/ui/FechaCalendario";
import type { ProgresoEscuelaDTO } from "@/services/gestion-deportiva.service";
import { contar } from "@/lib/plural";

/** «Quienes más progresan» del ranking interno de la escuela. */
export function ProgresoOvrSeccion({
  progreso,
}: {
  progreso: ProgresoEscuelaDTO;
}) {
  const { desde, hasta, filas, conComparacion, sinComparacion } = progreso;

  return (
    <section aria-labelledby="progreso-ovr-titulo" className="space-y-3">
      <div>
        <h2
          id="progreso-ovr-titulo"
          className="flex items-center gap-2 text-lg font-semibold"
        >
          <TrendingUp className="h-5 w-5 text-pitch" aria-hidden />
          Quienes más progresan
        </h2>
        <p className="text-sm text-muted">
          Periodo: del <FechaCalendario iso={desde} /> al{" "}
          <FechaCalendario iso={hasta} />. Compara el OVR de la primera y la
          última evaluación de cada jugador activo.
        </p>
      </div>

      {conComparacion === 0 ? (
        <EmptyState
          icon={TrendingUp}
          titulo="Todavía no hay con qué comparar"
          texto="Se necesitan al menos 2 evaluaciones del mismo jugador dentro del periodo. Cuando el entrenador lo evalúe por segunda vez, aparecerá aquí."
        />
      ) : filas.length === 0 ? (
        <EmptyState
          icon={TrendingUp}
          titulo="Nadie subió su OVR en el periodo"
          texto="Hay jugadores con 2 o más evaluaciones, pero ninguno terminó con un OVR mayor que el inicial."
        />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-subtle text-left text-muted">
                <th className="w-8 px-2 py-3 font-medium sm:w-10 sm:px-4">#</th>
                <th className="px-2 py-3 font-medium sm:px-4">Jugador</th>
                <th className="hidden px-4 py-3 font-medium sm:table-cell">Categoría</th>
                <th className="px-2 py-3 text-right font-medium sm:px-4">
                  <span className="sm:hidden">OVR</span>
                  <span className="hidden sm:inline">OVR antes → ahora</span>
                </th>
                <th className="px-2 py-3 text-right font-medium sm:px-4">Cambio</th>
                <th className="hidden px-4 py-3 text-right font-medium sm:table-cell">
                  Evaluaciones
                </th>
              </tr>
            </thead>
            <tbody>
              {filas.map((f, idx) => (
                <tr
                  key={f.jugadorId}
                  className="border-b border-subtle last:border-0 hover:bg-surface-2"
                >
                  <td className="tabular px-2 py-3 text-muted sm:px-4">{idx + 1}</td>
                  <td className="px-2 py-3 font-medium sm:px-4">
                    {f.apellido}, {f.nombre}
                    <span className="block text-xs font-normal text-muted sm:hidden">
                      {f.categoriaNombre} · {contar(f.evaluaciones, "evaluación", "evaluaciones")}
                    </span>
                  </td>
                  <td className="hidden px-4 py-3 text-muted sm:table-cell">{f.categoriaNombre}</td>
                  <td className="tabular whitespace-nowrap px-2 py-3 text-right sm:px-4">
                    <span className="text-muted">{f.ovrAntes} → </span>
                    <span className="font-semibold">{f.ovrAhora}</span>
                  </td>
                  <td className="tabular px-2 py-3 text-right font-semibold text-pitch sm:px-4">
                    +{f.cambio}
                  </td>
                  <td className="tabular hidden px-4 py-3 text-right text-muted sm:table-cell">
                    {f.evaluaciones}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {sinComparacion > 0 && (
        <p className="text-xs text-muted">
          {contar(sinComparacion, "jugador activo queda", "jugadores activos quedan")} fuera por
          tener menos de 2 evaluaciones en el periodo.
        </p>
      )}
    </section>
  );
}
