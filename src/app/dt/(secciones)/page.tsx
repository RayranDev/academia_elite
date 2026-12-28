import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { requireAuthContext } from "@/lib/auth/session";
import {
  listarProximosEventosDt,
  obtenerEventosDeHoyDt,
} from "@/services/evento-agenda.service";
import { listarPlantillaDt, listarSolicitudesDt } from "@/services/jugador.service";
import { AgendaDt } from "@/components/dt/AgendaDt";
import { EventoHoyCard } from "@/components/dt/EventoHoyCard";
import { ListaParaEvaluar } from "@/components/dt/ListaParaEvaluar";
import { Card } from "@/components/ui/Card";
import { buttonVariants } from "@/components/ui/Button";
import { eventoDestacadoId } from "@/lib/eventos/hoy";
import { ZONA_ESCUELA } from "@/lib/fecha-calendario";
import { jugadoresParaEvaluar } from "@/lib/panel-dt";
import { plural } from "@/lib/plural";

export const metadata = { title: "Hoy" };

/** "miércoles 30 de septiembre" en el día de la ESCUELA (no el del servidor). */
function diaLegible(): string {
  const texto = new Intl.DateTimeFormat("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: ZONA_ESCUELA,
  }).format(new Date());
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/**
 * Home del DT: "Hoy" (PLAN-UX-DT PR-2 · B1). Con algo en la cancha, eso va primero y
 * trae la acción de su fase: se llega en un toque. En un día libre, el primer lugar es
 * para lo que espera (solicitudes y evaluaciones), no para avisar que no hay nada.
 */
export default async function DtHoyPage() {
  const ctx = await requireAuthContext();
  const [eventos, proximos, plantilla, solicitudes] = await Promise.all([
    obtenerEventosDeHoyDt(ctx),
    listarProximosEventosDt(ctx),
    listarPlantillaDt(ctx),
    listarSolicitudesDt(ctx),
  ]);

  const { sinEvaluar, vencidas } = jugadoresParaEvaluar(plantilla);
  const destacadoId = eventoDestacadoId(eventos);
  const alDia = sinEvaluar.length + vencidas.length + solicitudes.length === 0;

  const eventosDeHoy = eventos.length > 0 && (
    <section className="space-y-3" aria-labelledby="titulo-eventos-hoy">
      <h2 id="titulo-eventos-hoy" className="text-lg font-bold">
        {eventos.length === 1 ? "Tu evento de hoy" : "Tus eventos de hoy"}
      </h2>
      {eventos.map((ev) => (
        <EventoHoyCard key={ev.id} ev={ev} destacado={ev.id === destacadoId} />
      ))}
    </section>
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-display italic uppercase">Hoy</h1>
        <p className="text-sm text-muted">
          {diaLegible()}
          {eventos.length === 0 && " · Sin eventos"}
        </p>
      </div>

      {destacadoId && eventosDeHoy}

      <div className="grid items-start gap-8 lg:grid-cols-[3fr_2fr]">
        <div className="min-w-0 space-y-8">
          {solicitudes.length > 0 && <SolicitudesPendientes cantidad={solicitudes.length} />}
          {sinEvaluar.length > 0 && (
            <ListaParaEvaluar grupo="SIN_EVALUAR" jugadores={sinEvaluar} />
          )}
          {vencidas.length > 0 && <ListaParaEvaluar grupo="VENCIDAS" jugadores={vencidas} />}
          {alDia && (
            <Card className="flex items-center gap-2 p-4 text-sm text-muted">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-pitch" aria-hidden />
              <p>
                {plantilla.length === 0
                  ? "Tu plantilla está vacía. Agrega jugadores en Plantilla para empezar."
                  : "Todo al día: ninguna evaluación ni solicitud espera por ti."}
              </p>
            </Card>
          )}
        </div>
        <AgendaDt eventos={proximos} />
      </div>

      {/* Ya terminados o cancelados: se consultan, no apuran. */}
      {!destacadoId && eventosDeHoy}
    </div>
  );
}

function SolicitudesPendientes({ cantidad }: { cantidad: number }) {
  return (
    <section aria-labelledby="titulo-solicitudes" className="space-y-3">
      <h2 id="titulo-solicitudes" className="text-lg font-bold">
        Solicitudes
      </h2>
      <Card className="flex flex-wrap items-center gap-x-4 gap-y-3 p-5">
        <span className="min-w-10 text-3xl font-black tabular">{cantidad}</span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            {plural(cantidad, "familia espera aprobación", "familias esperan aprobación")}
          </p>
          <p className="text-sm text-muted">Hasta que respondas, el jugador no entra a la plantilla.</p>
        </div>
        <Link
          href="/dt/solicitudes"
          className={buttonVariants({ className: "w-full sm:w-auto" })}
        >
          Revisar
        </Link>
      </Card>
    </section>
  );
}
