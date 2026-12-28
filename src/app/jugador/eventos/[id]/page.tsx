import Link from "next/link";
import { notFound } from "next/navigation";
import { juegaDeLocal, marcadorPropio } from "@/lib/eventos/localia";
import { requireAuthContext } from "@/lib/auth/session";
import { leerHijoActivo } from "@/lib/auth/cookie-hijo-activo";
import { obtenerDetalleEventoJugador } from "@/services/evento-detalle.service";
import { DomainError } from "@/lib/errors";
import { Card } from "@/components/ui/Card";
import { FechaLocal } from "@/components/ui/FechaLocal";
import { RespuestaConvocatoria } from "@/components/eventos/RespuestaConvocatoria";
import { ETIQUETA_TIPO, ICONO_TIPO, TEXTO_TIPO } from "@/components/calendar/tipos";

export const metadata = { title: "Evento" };

export default async function EventoJugadorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ctx = await requireAuthContext();

  let ev;
  try {
    ev = await obtenerDetalleEventoJugador(ctx, id, await leerHijoActivo());
  } catch (e) {
    if (e instanceof DomainError) notFound();
    throw e;
  }

  const Icono = ICONO_TIPO[ev.tipo];
  const marcador = marcadorPropio(ev);

  return (
    <div className="space-y-6">
      <Link href="/jugador/eventos" className="text-sm text-muted hover:text-foreground">
        ← Volver a eventos
      </Link>
      <div>
        <h1 className="flex items-center gap-2 text-3xl font-display italic uppercase">
          <Icono
            className={`h-7 w-7 shrink-0 ${TEXTO_TIPO[ev.tipo]}`}
            aria-hidden
          />
          {ev.titulo}
        </h1>
        <p className="text-sm text-muted">
          {ETIQUETA_TIPO[ev.tipo]} · {ev.categoriaNombre} ·{" "}
          <FechaLocal iso={ev.inicio} formato="EEEE d 'de' MMMM · HH:mm" />
          {ev.canchaNombre ? ` · ${ev.canchaNombre}` : ""}
        </p>
        {ev.rival && (
          <p className="text-sm text-muted">
            {juegaDeLocal(ev.esLocal) ? "Local" : "Visitante"} ante {ev.rival}
          </p>
        )}
      </div>

      {ev.cancelado && (
        <Card className="border-alerta">
          <p className="text-sm font-semibold text-alerta">Este evento fue cancelado.</p>
        </Card>
      )}

      {marcador && (
        <Card>
          <h2 className="mb-1 text-lg font-bold">Resultado</h2>
          <p className="text-2xl font-black tabular">
            {marcador}
          </p>
          <p className="text-xs text-muted">Primero va el marcador de tu equipo.</p>
        </Card>
      )}

      {!ev.cancelado && ev.hayConvocatoria && ev.misHijos.length === 0 && (
        <Card>
          <p className="text-sm text-muted">
            Tu hijo/a no está en la convocatoria de este evento.
          </p>
        </Card>
      )}

      {ev.misHijos.map((h) => (
        <Card key={h.jugadorId} className="space-y-3">
          <h2 className="text-lg font-bold">
            {h.nombre} {h.apellido}
          </h2>

          {!ev.cancelado && (
            <RespuestaConvocatoria
              eventoId={ev.id}
              jugadorId={h.jugadorId}
              confirmacion={h.confirmacion}
            />
          )}

          {h.estadistica && (
            <dl className="grid grid-cols-3 gap-2 text-center text-sm sm:grid-cols-6">
              <Dato etiqueta="Titular" valor={h.estadistica.titular ? "Sí" : "No"} />
              <Dato etiqueta="Goles" valor={h.estadistica.goles} />
              <Dato etiqueta="Asist." valor={h.estadistica.asistencias} />
              <Dato etiqueta="Amar." valor={h.estadistica.amarillas} />
              <Dato etiqueta="Roja" valor={h.estadistica.roja ? "Sí" : "No"} />
              <Dato etiqueta="Azul" valor={h.estadistica.azul ? "Sí" : "No"} />
            </dl>
          )}

          {/* PARTIDO aún no arrancado: la estadística está gateada por
              estadoDeEvento(), así que no viene. Se avisa en vez de dejar
              el hueco vacío. */}
          {ev.tipo === "PARTIDO" && !h.estadistica && ev.estado === "PROGRAMADO" && (
            <p className="text-xs text-muted">
              Las estadísticas de {h.nombre} se publican cuando arranque el partido.
            </p>
          )}

          {h.observaciones.length > 0 && (
            <div className="space-y-2 border-t border-subtle pt-3">
              <h3 className="text-sm font-bold">Notas del entrenador</h3>
              {h.observaciones.map((o) => (
                <p key={o.id} className="rounded-lg bg-surface-2 p-2 text-sm">
                  {o.texto}
                  <span className="ml-2 text-xs text-muted">
                    <FechaLocal iso={o.fecha} />
                  </span>
                </p>
              ))}
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string | number }) {
  return (
    <div className="flex flex-col-reverse rounded-lg bg-surface-2 py-2">
      <dt className="text-[10px] uppercase tracking-wide text-muted">{etiqueta}</dt>
      <dd className="text-lg font-bold tabular">{valor}</dd>
    </div>
  );
}
