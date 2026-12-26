import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { FechaCalendario } from "@/components/ui/FechaCalendario";
import { cn } from "@/lib/cn";
import { compararMitades, type SemanaActividad } from "@/lib/panel-plataforma";
import { contar, plural } from "@/lib/plural";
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
  const cifras: { titulo: string; valor: number; detalle: string; href?: string }[] = [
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
          <Semanas semanas={salud.evaluacionesPorSemana} />
        </div>

        <dl className="divide-y divide-subtle self-center border-t border-subtle lg:border-l lg:border-t-0 lg:pl-8">
          {cifras.map((c) => (
            <div key={c.titulo} className="flex items-center justify-between gap-4 py-3">
              <dt className="min-w-0 text-sm">
                {c.href ? (
                  <Link href={c.href} className="font-semibold text-pitch hover:underline">
                    {c.titulo} →
                  </Link>
                ) : (
                  <span className="font-semibold">{c.titulo}</span>
                )}
                <span className="block text-xs text-muted">{c.detalle}</span>
              </dt>
              <dd className="text-2xl font-black tabular">{c.valor}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </section>
  );
}

/** Barras por semana. Cada una lleva su número: en el celular no hay cursor que lo muestre. */
function Semanas({ semanas }: { semanas: SemanaActividad[] }) {
  const maximo = Math.max(1, ...semanas.map((s) => s.total));
  const mitad = semanas.length / 2;
  return (
    <figure>
      <div aria-hidden className="flex">
        {semanas.map((s, i) => (
          <div key={s.desde} className="min-w-0 flex-1 text-center">
            <div className="flex h-28 flex-col items-center justify-end border-b border-subtle">
              <span
                className={cn(
                  "mb-1 text-xs tabular",
                  i === semanas.length - 1 ? "font-bold" : "text-muted",
                )}
              >
                {s.total}
              </span>
              <span
                className={cn("w-6 rounded-t", i < mitad ? "bg-pitch/40" : "bg-pitch")}
                style={{ height: `${(s.total / maximo) * 75}%` }}
              />
            </div>
            <span
              className={cn(
                "mt-1 whitespace-nowrap text-xs text-muted",
                // En pantallas angostas las ocho fechas no entran: se muestra una de cada dos.
                i % 2 === 0 && "invisible sm:visible",
              )}
            >
              <FechaCalendario iso={s.desde} formato="d MMM" />
            </span>
          </div>
        ))}
      </div>
      <figcaption className="mt-3 text-xs text-muted">
        Evaluaciones por semana, según el día en que empieza. En tono suave, las 4 semanas anteriores.
      </figcaption>
      <table className="sr-only">
        <caption>Evaluaciones por semana</caption>
        <thead>
          <tr>
            <th scope="col">Semana desde</th>
            <th scope="col">Evaluaciones</th>
          </tr>
        </thead>
        <tbody>
          {semanas.map((s) => (
            <tr key={s.desde}>
              <th scope="row">
                <FechaCalendario iso={s.desde} />
              </th>
              <td>{s.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
