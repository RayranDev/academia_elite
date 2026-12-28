import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAuthContext } from "@/lib/auth/session";
import { obtenerDetalleJugadorDt } from "@/services/jugador.service";
import { obtenerCredencialesFamiliaDt } from "@/services/gestion-jugadores.service";
import { listarObservacionesJugadorDt } from "@/services/sesion.service";
import { ReiniciarClaveButton } from "@/components/gestion/ReiniciarClaveButton";
import { reiniciarClaveFamiliaDtAction } from "@/actions/gestion.actions";
import { DomainError, NotFoundError } from "@/lib/errors";
import { obtenerFichaFisica } from "@/services/ficha-fisica.service";
import { FichaFisica } from "@/components/ficha-fisica/FichaFisica";
import { PieHabilForm } from "@/components/ficha-fisica/PieHabilForm";
import { PlayerCard } from "@/components/cards/PlayerCard";
import { HistoriaCarta } from "@/components/cards/HistoriaCarta";
import { EvolutionChart } from "@/components/charts/EvolutionChart";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { FechaLocal } from "@/components/ui/FechaLocal";
import { FechaCalendario } from "@/components/ui/FechaCalendario";
import { etiquetaNivel } from "@/lib/nivel";
import { aptoVencido } from "@/lib/fecha-calendario";
import { ETIQUETA_TIPO } from "@/components/calendar/tipos";
import { ObjetivoForm } from "@/components/dt/ObjetivoForm";
import { ETIQUETA_GENERO, ETIQUETA_PIE_HABIL } from "@/types";

export const metadata = { title: "Ficha del jugador" };

export default async function JugadorDetallePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ctx = await requireAuthContext();

  let detalle;
  let credenciales: { email: string | null; bloqueado: boolean };
  let observaciones;
  let fisico;
  try {
    [detalle, credenciales, observaciones, fisico] = await Promise.all([
      obtenerDetalleJugadorDt(ctx, id),
      obtenerCredencialesFamiliaDt(ctx, id),
      listarObservacionesJugadorDt(ctx, id),
      // Un jugador eliminado conserva su página pero no su ficha física.
      obtenerFichaFisica(ctx, id).catch((e: unknown) => {
        if (e instanceof NotFoundError) return null;
        throw e;
      }),
    ]);
  } catch (e) {
    if (e instanceof DomainError) notFound();
    throw e;
  }

  return (
    <div className="space-y-6">
      <Link href="/dt/plantilla" className="text-sm text-muted hover:text-foreground">
        ← Volver a la plantilla
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-display italic uppercase">
            {detalle.nombre} {detalle.apellido}
          </h1>
          <p className="text-sm text-muted">
            {detalle.categoriaNombre} · {detalle.posicion} ·{" "}
            {/* Solo si está declarado: en null no se muestra nada, para no
                sugerir un vacío que alguien "tenga que" completar — el campo
                es opcional a propósito (DECISIONES.md §86). */}
            {detalle.genero && (
              <>
                {ETIQUETA_GENERO[detalle.genero]} ·{" "}
              </>
            )}
            {detalle.pieHabil && <>Pie hábil: {ETIQUETA_PIE_HABIL[detalle.pieHabil]} · </>}
            <Badge tono={detalle.estado === "ACTIVO" ? "pitch" : "neutral"}>
              {detalle.estado}
            </Badge>
            {/* Solo si hay deuda, nunca la cifra: la cobranza sigue siendo de la
                escuela, esto es apenas contexto para el DT. */}
            {detalle.enMora && (
              <>
                {" "}
                <Badge tono="alerta">Pagos pendientes</Badge>
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={`/dt/jugadores/${detalle.id}/informe`}
            className="text-sm font-semibold text-brand underline"
          >
            Informe de progreso
          </Link>
          <Link href={`/dt/jugadores/${detalle.id}/evaluar`}>
            <Button size="lg">Evaluar ahora</Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[auto_1fr]">
        <div className="flex flex-col items-center gap-3 perspective-[1000px]">
          {detalle.card ? (
            <PlayerCard data={detalle.card} size="hero" interactive />
          ) : (
            <div className="flex aspect-3/4 w-80 flex-col items-center justify-center rounded-carta border border-dashed border-subtle bg-surface-2 text-center text-muted">
              <p>Sin evaluación todavía.</p>
              <p className="mt-1 text-sm text-pitch">
                Pulsa “Evaluar ahora” para crear su primera carta.
              </p>
            </div>
          )}
          {detalle.cartaFamilia && (
            <p className="max-w-80 text-center text-xs text-muted">
              Aquí ves lo medido en la última evaluación. La familia ve OVR{" "}
              {detalle.cartaFamilia.ovr} y MEN {detalle.cartaFamilia.men}, porque su carta
              suma +{detalle.cartaFamilia.bonusMen} de MEN por asistir.
            </p>
          )}
        </div>

        <Card>
          <h2 className="mb-3 text-lg font-bold">Historial de evaluaciones</h2>
          {detalle.historial.length === 0 ? (
            <p className="text-sm text-muted">Aún no hay evaluaciones.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {detalle.historial
                .slice()
                .reverse()
                .map((h) => (
                  <li
                    key={h.fecha}
                    className="flex items-center justify-between border-b border-subtle pb-2"
                  >
                    <span className="text-muted">
                      <FechaLocal iso={h.fecha} />
                    </span>
                    <span className="flex items-center gap-2">
                      <Badge tono="info">{etiquetaNivel(h.nivel)}</Badge>
                      <span className="font-black tabular">OVR {h.ovr}</span>
                    </span>
                  </li>
                ))}
            </ul>
          )}

          {detalle.evolucion.length >= 2 && (
            <div className="mt-6 border-t border-subtle pt-4">
              <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-muted">
                Evolución
              </h3>
              <EvolutionChart datos={detalle.evolucion} />
            </div>
          )}
        </Card>
      </div>

      <Card>
        <h2 className="mb-3 text-lg font-bold">Historia de la carta</h2>
        <HistoriaCarta historia={detalle.historiaCarta} vista="dt" />
      </Card>

      <FichaEmergencia ficha={detalle.fichaEmergencia} />

      {fisico && (
        <Card className="max-w-xl p-4 sm:p-6">
          <h2 className="mb-3 text-lg font-bold">Físico y lesiones</h2>
          <div className="space-y-4">
            <PieHabilForm jugadorId={detalle.id} pieHabil={fisico.pieHabil} />
            <FichaFisica ficha={fisico} vista="personal" />
          </div>
        </Card>
      )}

      <Card className="max-w-xl">
        <h2 className="mb-3 text-lg font-bold">Observaciones del jugador</h2>
        {observaciones.length === 0 ? (
          <p className="text-sm text-muted">
            Todavía no cargaste observaciones. Se escriben durante el Modo Sesión
            de un entrenamiento o partido.
          </p>
        ) : (
          <ul className="space-y-3">
            {observaciones.map((o) => (
              <li key={o.fecha} className="rounded-lg border border-subtle bg-surface-2 p-3">
                <p className="whitespace-pre-wrap text-sm">{o.texto}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
                  {o.visiblePadre ? (
                    <Badge tono="pitch">Visible a la familia</Badge>
                  ) : (
                    <Badge tono="neutral">Privada</Badge>
                  )}
                  {o.eventoTitulo && (
                    <span>
                      {o.eventoTipo ? `${ETIQUETA_TIPO[o.eventoTipo]}: ` : ""}
                      {o.eventoTitulo}
                    </span>
                  )}
                  <span className="ml-auto">
                    <FechaLocal iso={o.fecha} formato="d MMM yyyy, HH:mm" />
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="max-w-xl">
        <h2 className="mb-1 text-lg font-bold">Cuenta de la familia</h2>
        {credenciales.email ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-mono text-sm">{credenciales.email}</p>
              {credenciales.bloqueado && (
                <Badge tono="alerta" className="mt-1">
                  Acceso bloqueado por la escuela
                </Badge>
              )}
            </div>
            <ReiniciarClaveButton
              action={reiniciarClaveFamiliaDtAction}
              campos={{ jugadorId: detalle.id }}
              destinatario={`la familia de ${detalle.nombre} ${detalle.apellido}`}
            />
          </div>
        ) : (
          <p className="text-sm text-muted">
            Este jugador aún no tiene cuenta de familia vinculada.
          </p>
        )}
      </Card>

      <Card className="max-w-xl">
        <h2 className="mb-3 text-lg font-bold">Fijar objetivo de desarrollo</h2>
        <ObjetivoForm jugadorId={detalle.id} />
      </Card>
    </div>
  );
}

/**
 * Subconjunto acotado de la ficha médica: lo que hace falta si un chico se
 * lesiona en un partido de visitante. Nunca documento ni EPS — esos quedan
 * para la escuela (HABEAS-DATA.md).
 */
function FichaEmergencia({
  ficha,
}: {
  ficha: {
    contactoEmergenciaNombre: string | null;
    contactoEmergenciaTelefono: string | null;
    contactoEmergenciaParentesco: string | null;
    autorizaTraslado: boolean;
    alergias: string | null;
    aptoMedicoVence: string | null;
  };
}) {
  const hayContacto = ficha.contactoEmergenciaNombre || ficha.contactoEmergenciaTelefono;
  const hayAlgo = hayContacto || ficha.alergias || ficha.aptoMedicoVence;
  // Regla compartida con el KPI del dashboard: vencido solo si el día del
  // apto es ANTERIOR a hoy — el día del vencimiento todavía vale. Comparar el
  // instante contra `new Date()` lo marcaba vencido durante todo su último día
  // válido (y desde la tarde anterior en Colombia).
  const vencido = aptoVencido(ficha.aptoMedicoVence);

  return (
    <Card className="max-w-xl">
      <h2 className="mb-3 text-lg font-bold">Emergencia</h2>
      {!hayAlgo ? (
        <p className="text-sm text-muted">
          La escuela todavía no cargó contacto de emergencia ni alergias para
          este jugador.
        </p>
      ) : (
        <div className="space-y-2 text-sm">
          {hayContacto && (
            <p>
              <span className="text-muted">Contacto: </span>
              {ficha.contactoEmergenciaNombre ?? "—"}
              {ficha.contactoEmergenciaParentesco && (
                <span className="text-muted"> ({ficha.contactoEmergenciaParentesco})</span>
              )}
              {ficha.contactoEmergenciaTelefono && (
                <span> · {ficha.contactoEmergenciaTelefono}</span>
              )}
            </p>
          )}
          <p>
            <Badge tono={ficha.autorizaTraslado ? "pitch" : "alerta"}>
              {ficha.autorizaTraslado
                ? "Autoriza traslado en caso de lesión"
                : "NO autoriza traslado"}
            </Badge>
          </p>
          {ficha.alergias && (
            <p>
              <span className="text-muted">Alergias: </span>
              {ficha.alergias}
            </p>
          )}
          {ficha.aptoMedicoVence && (
            <p>
              <span className="text-muted">Apto médico: </span>
              <FechaCalendario iso={ficha.aptoMedicoVence} formato="d MMM yyyy" />{" "}
              {vencido && <Badge tono="alerta">Vencido</Badge>}
            </p>
          )}
        </div>
      )}
    </Card>
  );
}
