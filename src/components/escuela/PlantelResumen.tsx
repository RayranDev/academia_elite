import { GraficoSemanas } from "@/components/panel/GraficoSemanas";
import { ListaDeCifras, type Cifra } from "@/components/panel/ListaDeCifras";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/cn";
import { etiquetaNivel } from "@/lib/nivel";
import type { AsistenciaSemanal } from "@/lib/panel-escuela";
import { contar, plural } from "@/lib/plural";
import type { ResumenPlantelDTO } from "@/services/dashboard-escuela.service";
import { NIVELES, type Nivel } from "@/types";

function comparacion({ reciente, anterior }: AsistenciaSemanal): string {
  if (reciente === null) return "Aparece cuando el entrenador pasa la lista.";
  if (anterior === null) return "Todavía no hay con qué comparar.";
  if (reciente === anterior) return "Igual que en las 4 semanas anteriores.";
  const diferencia = Math.abs(reciente - anterior);
  return `${contar(diferencia, "punto", "puntos")} ${
    reciente > anterior ? "más" : "menos"
  } que en las 4 semanas anteriores.`;
}

/** Si los jugadores vienen y cómo están sus cartas. */
export function PlantelResumen({ plantel }: { plantel: ResumenPlantelDTO }) {
  const { asistencia, inscritos, conCarta } = plantel;
  const cifras: Cifra[] = [
    {
      titulo: "Jugadores activos",
      valor: inscritos.activos,
      detalle: `${inscritos.total} en total`,
      href: "/escuela/jugadores?estado=ACTIVO",
    },
    {
      titulo: "OVR promedio",
      valor: plantel.ovrPromedio ?? "—",
      detalle: `de ${contar(conCarta, "jugador", "jugadores")} con carta`,
      href: "/escuela/ranking",
    },
  ];

  return (
    <section aria-labelledby="titulo-plantel" className="space-y-3">
      <h2 id="titulo-plantel" className="text-lg font-bold">
        Plantel
      </h2>
      <Card className="space-y-6">
        <div className="grid gap-8 lg:grid-cols-[3fr_2fr]">
          <div className="flex min-w-0 flex-col justify-between gap-6">
            <div>
              <p className="flex items-baseline gap-2">
                <span className="text-4xl font-black tabular">
                  {asistencia.reciente === null ? "—" : `${asistencia.reciente}%`}
                </span>
                <span className="font-semibold">de asistencia en 4 semanas</span>
              </p>
              <p className="mt-1 text-sm text-muted">{comparacion(asistencia)}</p>
            </div>
            <GraficoSemanas
              titulo="Asistencia por semana"
              columna="Asistencia"
              maximo={100}
              unidad="%"
              semanas={asistencia.semanas.map((s) => ({ desde: s.desde, valor: s.porcentaje }))}
            />
          </div>
          <ListaDeCifras cifras={cifras} />
        </div>
        {conCarta > 0 && <Niveles porNivel={plantel.porNivel} total={conCarta} />}
      </Card>
    </section>
  );
}

const FONDO_NIVEL: Record<Nivel, string> = {
  BRONCE: "bg-bronce",
  PLATA: "bg-plata",
  ORO: "bg-oro",
  HEROE: "bg-heroe",
};

/** Cuántas cartas hay de cada nivel: una sola barra, con los colores de las cartas. */
function Niveles({ porNivel, total }: { porNivel: Record<Nivel, number>; total: number }) {
  return (
    <div className="border-t border-subtle pt-5">
      <h3 className="text-sm font-semibold">
        {contar(total, "carta", "cartas")} por nivel
      </h3>
      <div aria-hidden className="mt-3 flex h-3 gap-0.5 overflow-hidden rounded-full">
        {NIVELES.filter((n) => porNivel[n] > 0).map((n) => (
          <span key={n} className={FONDO_NIVEL[n]} style={{ flexGrow: porNivel[n] }} />
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {NIVELES.map((n) => (
          <li key={n} className="flex items-center gap-2">
            <span aria-hidden className={cn("h-3 w-3 rounded-sm", FONDO_NIVEL[n])} />
            {etiquetaNivel(n)}
            <span className="font-bold tabular">{porNivel[n]}</span>
            <span className="sr-only">{plural(porNivel[n], "carta", "cartas")}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
