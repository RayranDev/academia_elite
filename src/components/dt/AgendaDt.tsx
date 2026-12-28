import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { ETIQUETA_TIPO, ICONO_TIPO, TEXTO_TIPO } from "@/components/calendar/tipos";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { FechaLocal } from "@/components/ui/FechaLocal";
import { cn } from "@/lib/cn";
import { juegaDeLocal } from "@/lib/eventos/localia";
import type { ProximoEventoDtDTO } from "@/services/evento-agenda.service";

/** Lo que viene después de hoy: cada renglón lleva a su evento. */
export function AgendaDt({ eventos }: { eventos: ProximoEventoDtDTO[] }) {
  return (
    <section className="space-y-3" aria-labelledby="titulo-agenda">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="titulo-agenda" className="text-lg font-bold">
          Lo que viene
        </h2>
        <Link
          href="/dt/calendario"
          className="shrink-0 text-sm font-semibold text-brand hover:underline"
        >
          Calendario →
        </Link>
      </div>
      <Card className="p-0">
        {eventos.length === 0 ? (
          <p className="px-5 py-4 text-sm text-muted">
            No hay nada programado. Crea el próximo entrenamiento o partido en Calendario.
          </p>
        ) : (
          <ul className="divide-y divide-subtle">
            {eventos.map((ev) => (
              <Renglon key={ev.id} ev={ev} />
            ))}
          </ul>
        )}
      </Card>
    </section>
  );
}

function Renglon({ ev }: { ev: ProximoEventoDtDTO }) {
  const Icono = ICONO_TIPO[ev.tipo];
  return (
    <li>
      <Link
        href={`/dt/eventos/${ev.id}`}
        className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2"
      >
        <span
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2",
            TEXTO_TIPO[ev.tipo],
          )}
          aria-hidden
        >
          <Icono className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold text-muted first-letter:uppercase">
            <FechaLocal iso={ev.inicio} formato="EEEE d 'de' MMMM · HH:mm" />
          </span>
          <span className="block truncate font-semibold">{ev.titulo}</span>
          <span className="block text-xs text-muted">
            {ETIQUETA_TIPO[ev.tipo]} · {ev.categoriaNombre}
            {ev.rival && ` · ${juegaDeLocal(ev.esLocal) ? "Local" : "Visitante"} ante ${ev.rival}`}
          </span>
          {ev.tipo === "PARTIDO" && ev.convocados === 0 && (
            <Badge tono="alerta" className="mt-1">
              Sin convocatoria
            </Badge>
          )}
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />
      </Link>
    </li>
  );
}
