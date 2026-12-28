import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAuthContext } from "@/lib/auth/session";
import { Check, X, CircleHelp } from "lucide-react";
import { obtenerDetalleEventoDt } from "@/services/evento-detalle.service";
import { listarCanchasDt } from "@/services/evento.service";
import { DomainError } from "@/lib/errors";
import { Card } from "@/components/ui/Card";
import { buttonVariants } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { FechaLocal } from "@/components/ui/FechaLocal";
import { ICONO_ACCION } from "@/components/dt/EventoHoyCard";
import { EditarEventoDialog } from "@/components/dt/EditarEventoDialog";
import { EditarConvocatoriaDialog } from "@/components/dt/EditarConvocatoriaDialog";
import { CancelarEventoButton } from "@/components/dt/CancelarEventoButton";
import { MarcasDescartadas } from "@/components/dt/MarcasDescartadas";
import { PasarListaForm } from "@/components/dt/PasarListaForm";
import { ResultadoPartidoForm } from "@/components/dt/ResultadoPartidoForm";
import { EstadisticasPartidoForm } from "@/components/dt/EstadisticasPartidoForm";
import { MENSAJE_CONVOCATORIA_CERRADA } from "@/lib/eventos/convocatoria";
import { accionPrincipalHoy, faseSesionHoy } from "@/lib/eventos/hoy";
import { juegaDeLocal, marcadorPropio } from "@/lib/eventos/localia";
import { ETIQUETA_TIPO, ICONO_TIPO, TEXTO_TIPO } from "@/components/calendar/tipos";

export const metadata = { title: "Evento" };

export default async function EventoDetallePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ctx = await requireAuthContext();

  let ev;
  let canchas;
  try {
    [ev, canchas] = await Promise.all([
      obtenerDetalleEventoDt(ctx, id),
      listarCanchasDt(ctx),
    ]);
  } catch (e) {
    if (e instanceof DomainError) notFound();
    throw e;
  }

  const confirmados = ev.convocados.filter((c) => c.confirmacion === "CONFIRMADO").length;
  const { presentes, justificados, ausentes } = ev.resumenAsistencia;
  const totalMarcados = presentes + justificados + ausentes;

  const fase = faseSesionHoy(ev);
  const accion = accionPrincipalHoy(ev.id, fase, ev.tipo);
  const IconoAccion = ICONO_ACCION[fase];
  const marcador = marcadorPropio(ev);
  const Icono = ICONO_TIPO[ev.tipo];
  return (
    <div className="space-y-6">
      <Link href="/dt/eventos" className="text-sm text-muted hover:text-foreground">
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
        {/* Entrada al Modo Sesión (PLAN-UX-DT PR-3 §3.4): además del home "Hoy",
            se entra desde aquí. No se ofrece si el evento está cancelado ni si la
            sesión ya se cerró — en ese caso esta misma pantalla es la de consulta
            y corrección. */}
        {accion && fase !== "CERRADA" && (
          <Link
            href={accion.href}
            className={buttonVariants({
              size: "lg",
              className: "mt-3 w-full gap-2 sm:w-auto",
            })}
          >
            <IconoAccion className="h-4 w-4" aria-hidden />
            {accion.etiqueta}
          </Link>
        )}
        {ev.sesionCerradaAt && (
          <p className="mt-3 text-sm text-muted">
            Sesión cerrada el{" "}
            <FechaLocal iso={ev.sesionCerradaAt} formato="d MMM yyyy, HH:mm" />. Los
            cambios que hagas desde aquí quedan registrados como corrección.
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {!ev.cancelado && (
            <EditarEventoDialog
              evento={{
                id: ev.id,
                tipo: ev.tipo,
                titulo: ev.titulo,
                canchaId: ev.canchaId,
                rival: ev.rival,
                esLocal: ev.esLocal,
                inicio: ev.inicio,
                fin: ev.fin,
                notas: ev.notas,
              }}
              canchas={canchas}
            />
          )}
          {!ev.cancelado && !ev.conDatos && (
            <CancelarEventoButton
              eventoId={ev.id}
              familias={ev.convocados.length}
            />
          )}
        </div>
        {!ev.cancelado && ev.conDatos && (
          <p className="mt-2 text-xs text-muted">
            No se puede cancelar: ya tiene resultado o asistencia registrados.
          </p>
        )}
      </div>

      {ev.cancelado && (
        <Card className="border-alerta">
          <p className="text-sm font-semibold text-alerta">
            Este evento fue cancelado. Las familias fueron notificadas.
          </p>
          <MarcasDescartadas eventoId={ev.id} />
        </Card>
      )}

      {ev.sesionCerradaAt && (
        <Card aria-labelledby="titulo-resumen-sesion">
          <h2 id="titulo-resumen-sesion" className="mb-3 text-lg font-bold">
            Resumen de la sesión
          </h2>
          {totalMarcados > 0 ? (
            <p className="text-sm">
              <strong>{presentes}</strong> {presentes === 1 ? "presente" : "presentes"}
              {justificados > 0 && (
                <>
                  {" "}· <strong>{justificados}</strong>{" "}
                  {justificados === 1 ? "justificado" : "justificados"}
                </>
              )}
              {ausentes > 0 && (
                <>
                  {" "}· <strong>{ausentes}</strong>{" "}
                  {ausentes === 1 ? "ausente" : "ausentes"}
                </>
              )}
            </p>
          ) : (
            <p className="text-sm text-muted">No se marcó asistencia en esta sesión.</p>
          )}
          {ev.notaSesion && (
            <p className="mt-3 text-sm">
              <span className="text-muted">Nota de la sesión: </span>
              {ev.notaSesion}
            </p>
          )}
          <h3 className="mb-2 mt-4 text-sm font-bold">Observaciones</h3>
          {ev.observaciones.length === 0 ? (
            <p className="text-sm text-muted">
              No se dejó ninguna observación en esta sesión.
            </p>
          ) : (
            <ul className="divide-y divide-subtle">
              {ev.observaciones.map((o) => (
                <li key={o.id} className="py-2 text-sm">
                  <p className="flex flex-wrap items-center gap-2 font-semibold">
                    {o.jugadorNombre}
                    {o.visiblePadre && <Badge tono="pitch">Visible para la familia</Badge>}
                  </p>
                  <p className="text-muted">{o.texto}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {(ev.convocados.length > 0 || ev.convocatoriaEditable) && (
        <Card>
          <h2 className="mb-3 text-lg font-bold">
            {ev.convocados.length > 0
              ? `Convocatoria · ${confirmados}/${ev.convocados.length} confirmados`
              : "Convocatoria"}
          </h2>
          {ev.convocados.length === 0 && (
            <p className="text-sm text-muted">Todavía no hay convocados.</p>
          )}
          <div className="flex flex-wrap gap-2">
            {ev.convocados.map((c) => (
              <span
                key={c.jugadorId}
                className="flex items-center gap-2 rounded-lg bg-surface-2 px-3 py-1 text-sm"
              >
                {c.nombre} {c.apellido}
                {c.confirmacion === "CONFIRMADO" ? (
                  <Badge tono="pitch">
                    <Check className="h-3.5 w-3.5" aria-hidden />
                    <span className="sr-only">confirmó</span>
                  </Badge>
                ) : c.confirmacion === "RECHAZADO" ? (
                  <Badge tono="alerta">
                    <X className="h-3.5 w-3.5" aria-hidden />
                    <span className="sr-only">no asistirá</span>
                  </Badge>
                ) : (
                  <Badge tono="oro">
                    <CircleHelp className="h-3.5 w-3.5" aria-hidden />
                    <span className="sr-only">sin responder</span>
                  </Badge>
                )}
              </span>
            ))}
          </div>
          {ev.convocatoriaEditable && (
            <EditarConvocatoriaDialog
              eventoId={ev.id}
              convocados={ev.convocados.map((c) => ({
                jugadorId: c.jugadorId,
                nombre: c.nombre,
                apellido: c.apellido,
                confirmacion: c.confirmacion,
                conRegistro: c.conRegistro,
              }))}
              convocables={ev.convocables}
            />
          )}
          {/* Con el evento terminado o cancelado no hace falta explicarlo. */}
          {!ev.convocatoriaEditable &&
            (ev.estado === "PROGRAMADO" || ev.estado === "EN_CURSO") && (
              <p className="mt-3 text-xs text-muted">{MENSAJE_CONVOCATORIA_CERRADA}</p>
            )}
        </Card>
      )}

      {!ev.cancelado && ev.convocados.length > 0 && (
        <Card id="pasar-lista" className="scroll-mt-20">
          <h2 className="mb-3 text-lg font-bold">Pasar lista</h2>
          <PasarListaForm
            eventoId={ev.id}
            convocados={ev.convocados.map((c) => ({
              jugadorId: c.jugadorId,
              nombre: c.nombre,
              apellido: c.apellido,
              presente: c.presente,
            }))}
          />
        </Card>
      )}

      {!ev.cancelado && ev.tipo === "PARTIDO" && (
        <Card>
          <h2 className="mb-3 text-lg font-bold">Resultado</h2>
          {marcador && (
            <div className="mb-3">
              <p className="text-2xl font-black tabular">{marcador}</p>
              <p className="text-xs text-muted">Primero va el marcador de tu equipo.</p>
            </div>
          )}
          <ResultadoPartidoForm
            eventoId={ev.id}
            resultadoLocal={ev.resultadoLocal}
            resultadoVisitante={ev.resultadoVisitante}
          />
        </Card>
      )}

      {!ev.cancelado && ev.tipo === "PARTIDO" && ev.convocados.length > 0 && (
        <Card className="overflow-x-auto">
          <h2 className="mb-1 text-lg font-bold">Estadística individual</h2>
          <p className="mb-3 text-xs text-muted">
            Carga la línea de cada jugador en el partido. Se guarda todo junto.
          </p>
          <EstadisticasPartidoForm eventoId={ev.id} convocados={ev.convocados} />
        </Card>
      )}
    </div>
  );
}
