import { GraficoSemanas } from "@/components/panel/GraficoSemanas";
import { ListaDeCifras, type Cifra } from "@/components/panel/ListaDeCifras";
import { Card } from "@/components/ui/Card";
import { contar, plural } from "@/lib/plural";
import { compararMitades } from "@/lib/semanas";
import type { SaludPlataformaDTO } from "@/services/admin-metrics.service";

function comparacion(reciente: number, anterior: number): string {
  if (reciente === anterior) return "Igual que en las 4 semanas anteriores.";
  const diferencia = Math.abs(reciente - anterior);
  return `${diferencia} ${reciente > anterior ? "más" : "menos"} que en las 4 semanas anteriores.`;
}

/** Si las escuelas usan la plataforma: evaluaciones por semana y el tamaño de la base. */
export function ActividadPlataforma({ salud }: { salud: SaludPlataformaDTO }) {
  const { reciente, anterior } = compararMitades(salud.evaluacionesPorSemana);
  const { escuelas, jugadores, cuotasSinPagar } = salud;
  const cifras: Cifra[] = [
    {
      titulo: "Escuelas activas",
      valor: escuelas.activas,
      detalle: `${contar(salud.altasEscuelas30d, "nueva", "nuevas")} en 30 días`,
      href: "/admin/escuelas",
    },
    {
      titulo: "Jugadores activos",
      valor: jugadores.activos,
      detalle: `${jugadores.total} en total`,
    },
    {
      titulo: "Eventos programados",
      valor: salud.eventosProximos7d,
      detalle: "en los próximos 7 días",
    },
    {
      titulo: "Cuotas de este mes sin pagar",
      valor: cuotasSinPagar.cuotas,
      detalle: `en ${contar(cuotasSinPagar.escuelas, "escuela", "escuelas")}`,
    },
  ];

  return (
    <section aria-labelledby="titulo-actividad" className="space-y-3">
      <h2 id="titulo-actividad" className="text-lg font-bold">
        Uso de la plataforma
      </h2>
      <Card className="grid gap-8 lg:grid-cols-[3fr_2fr]">
        <div className="flex min-w-0 flex-col justify-between gap-6">
          <div>
            <p className="flex items-baseline gap-2">
              <span className="text-4xl font-black tabular">{reciente}</span>
              <span className="font-semibold">
                {plural(reciente, "evaluación", "evaluaciones")} en 4 semanas
              </span>
            </p>
            <p className="mt-1 text-sm text-muted">{comparacion(reciente, anterior)}</p>
          </div>
          <GraficoSemanas
            titulo="Evaluaciones por semana"
            columna="Evaluaciones"
            semanas={salud.evaluacionesPorSemana.map((s) => ({ desde: s.desde, valor: s.total }))}
          />
        </div>

        <ListaDeCifras cifras={cifras} />
      </Card>
    </section>
  );
}
