"use client";

import { useState, useTransition } from "react";
import { CircleDot, NotebookPen } from "lucide-react";
import {
  registrarGolAction,
  fijarTarjetasAction,
  avanzarPeriodoAction,
  registrarPenalAction,
} from "@/actions/sesion.actions";
import {
  siguientesPeriodos,
  accionHacia,
  etiquetaPeriodo,
  enJuego,
  aceptaGoles,
  type Periodo,
} from "@/lib/partido/periodos";
import { juegaDeLocal } from "@/lib/eventos/localia";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { TarjetaArbitral } from "@/components/ui/TarjetaArbitral";
import { Cronometro } from "./Cronometro";
import { ObservacionSheet } from "./ObservacionSheet";
import type { ConvocadoSesionDTO } from "@/services/sesion.service";

type Marcador = { local: number; visitante: number };
type SheetAbierta = "GOL" | "ASISTENCIA" | "DESHACER" | "JUGADOR" | null;

/**
 * Modo PARTIDO en vivo (PLAN-UX-DT PR-4 §4.1). El gol nace del juego: al
 * registrarlo alimenta el marcador Y la estadística individual en la misma
 * operación, en vez de cargar una planilla después. Nada de esto notifica a las
 * familias: la difusión ocurre una sola vez, al cerrar la sesión.
 */
export function PartidoVivo({
  eventoId,
  inicio,
  esLocal,
  rival,
  presentes,
  marcadorInicial,
  periodoInicial,
  periodoIniciadoAtInicial,
  penalesIniciales,
}: {
  eventoId: string;
  inicio: string | null;
  esLocal: boolean | null;
  rival: string | null;
  presentes: ConvocadoSesionDTO[];
  marcadorInicial: Marcador;
  periodoInicial: Periodo;
  periodoIniciadoAtInicial: string | null;
  penalesIniciales: Marcador;
}) {
  const [marcador, setMarcador] = useState<Marcador>(marcadorInicial);
  const [periodo, setPeriodo] = useState<Periodo>(periodoInicial);
  const [periodoDesde, setPeriodoDesde] = useState(periodoIniciadoAtInicial);
  const [penales, setPenales] = useState<Marcador>(penalesIniciales);
  const [sheet, setSheet] = useState<SheetAbierta>(null);
  const [anotador, setAnotador] = useState<string | null>(null);
  const [jugador, setJugador] = useState<ConvocadoSesionDTO | null>(null);
  const [observando, setObservando] = useState(false);
  const [golesPropios, setGolesPropios] = useState<
    { anotadorId: string | null; nombre: string }[]
  >([]);
  const [error, setError] = useState<string | null>(null);
  /** Se cerró la hoja de asistencia: el gol no se guardó y hay que decirlo. */
  const [golDescartado, setGolDescartado] = useState(false);
  const [pending, startTransition] = useTransition();

  // Tarjetas en vivo. Estado local (amarillas + roja MANUAL) para poder AGREGAR
  // y QUITAR sin esperar al cierre. Se siembra de lo cargado y prevalece sobre
  // `estadistica`. La roja efectiva se deriva: manual o 2 amarillas.
  const [tarjetas, setTarjetas] = useState<
    Map<string, { amarillas: number; roja: boolean }>
  >(
    () =>
      new Map(
        presentes.map((p) => [
          p.jugadorId,
          { amarillas: p.estadistica.amarillas, roja: p.estadistica.roja },
        ]),
      ),
  );

  function tarjetaDe(p: ConvocadoSesionDTO) {
    return (
      tarjetas.get(p.jugadorId) ?? {
        amarillas: p.estadistica.amarillas,
        roja: p.estadistica.roja,
      }
    );
  }

  /** Fija las tarjetas del jugador (optimista + persiste); si no se guarda, vuelve atrás. */
  function aplicarTarjeta(
    convocado: ConvocadoSesionDTO,
    next: { amarillas: number; roja: boolean },
  ) {
    const { jugadorId } = convocado;
    const anterior = tarjetaDe(convocado);
    const amarillas = Math.min(Math.max(0, next.amarillas), 2);
    setError(null);
    setTarjetas((prev) => new Map(prev).set(jugadorId, { amarillas, roja: next.roja }));
    startTransition(async () => {
      const res = await fijarTarjetasAction({
        eventoId,
        jugadorId,
        amarillas,
        roja: next.roja,
      });
      if (!res.ok) {
        setTarjetas((prev) => new Map(prev).set(jugadorId, anterior));
        setError(res.error);
      }
    });
  }

  // El equipo propio va primero SIEMPRE: el DT lee su marcador, no el del acta.
  const deLocal = juegaDeLocal(esLocal);
  const propio = deLocal ? marcador.local : marcador.visitante;
  const ajeno = deLocal ? marcador.visitante : marcador.local;
  const penalPropio = deLocal ? penales.local : penales.visitante;
  const penalAjeno = deLocal ? penales.visitante : penales.local;

  // Si el DT nunca tocó los períodos, el flujo simple de siempre sigue intacto.
  const usaPeriodos = periodo !== "NO_INICIADO";
  const golesHabilitados = !usaPeriodos || aceptaGoles(periodo);

  /** Avanza de período (el server valida que la transición sea legal). */
  function avanzar(destino: Periodo) {
    setError(null);
    startTransition(async () => {
      const res = await avanzarPeriodoAction({ eventoId, destino });
      if (res.ok && res.data) {
        setPeriodo(res.data.periodo);
        setPeriodoDesde(res.data.periodoIniciadoAt);
      } else if (!res.ok) {
        setError(res.error);
      }
    });
  }

  function anotarPenal(esRival: boolean, delta: 1 | -1) {
    setError(null);
    startTransition(async () => {
      const res = await registrarPenalAction({ eventoId, esRival, delta });
      if (res.ok && res.data) setPenales(res.data);
      else if (!res.ok) setError(res.error);
    });
  }

  function aplicar(
    input: {
      anotadorId?: string;
      asistenteId?: string;
      esRival: boolean;
      delta: 1 | -1;
    },
    despues?: () => void,
  ) {
    setError(null);
    setGolDescartado(false);
    startTransition(async () => {
      const res = await registrarGolAction({ eventoId, ...input });
      if (res.ok && res.data) {
        setMarcador(res.data);
        despues?.();
      } else if (!res.ok) {
        setError(res.error);
      }
    });
  }

  /** Cerrar la hoja es arrepentirse: el gol se guarda solo si se elige una opción. */
  function descartarGol() {
    setAnotador(null);
    setSheet(null);
    setGolDescartado(true);
  }

  function registrarGolPropio(anotadorId: string | null, asistenteId?: string) {
    aplicar(
      {
        ...(anotadorId ? { anotadorId } : {}),
        ...(asistenteId ? { asistenteId } : {}),
        esRival: false,
        delta: 1,
      },
      () => {
        const n = anotadorId
          ? (presentes.find((p) => p.jugadorId === anotadorId)?.nombre ??
            "Jugador")
          : "Sin registrar";
        setGolesPropios((prev) => [...prev, { anotadorId, nombre: n }]);
      },
    );
    setAnotador(null);
    setSheet(null);
  }

  return (
    <div className="space-y-5">
      {/* Período + reloj. En un tiempo jugado el reloj cuenta DESDE que arrancó
          ese tiempo; en descansos y penales no corre (como en la cancha). */}
      <div className="space-y-2 text-center">
        <p className="text-xs font-bold uppercase tracking-widest text-muted">
          {etiquetaPeriodo(periodo)}
        </p>
        {enJuego(periodo) && periodoDesde ? (
          <Cronometro inicio={periodoDesde} className="text-3xl" />
        ) : (
          <Cronometro inicio={inicio} className="text-2xl opacity-60" />
        )}
        <div className="flex flex-wrap justify-center gap-2">
          {siguientesPeriodos(periodo).map((destino) => (
            <Button
              key={destino}
              type="button"
              variant={destino === "FINALIZADO" ? "secondary" : "primary"}
              className="min-h-11 text-xs"
              disabled={pending}
              onClick={() => avanzar(destino)}
            >
              {accionHacia(destino)}
            </Button>
          ))}
        </div>
      </div>

      {/* Definición por penales: marcador APARTE. Un 2-2 (4-3) sigue siendo
          empate en el resultado del partido; los penales solo definen. */}
      {periodo === "PENALES" && (
        <div className="rounded-lg border border-brand/50 bg-brand/5 p-3">
          <p className="mb-2 text-center text-xs font-bold uppercase tracking-widest text-muted">
            Penales
          </p>
          <div className="grid grid-cols-2 gap-3">
            <LadoMarcador
              etiqueta="Mi equipo"
              valor={penalPropio}
              onMas={() => anotarPenal(false, 1)}
              onMenos={() => anotarPenal(false, -1)}
              deshabilitado={pending}
              destacado
            />
            <LadoMarcador
              etiqueta={rival ?? "Rival"}
              valor={penalAjeno}
              onMas={() => anotarPenal(true, 1)}
              onMenos={() => anotarPenal(true, -1)}
              deshabilitado={pending}
            />
          </div>
        </div>
      )}

      {/* Marcador enorme: es lo que el DT mira de reojo desde el banco. */}
      <div className="grid grid-cols-2 gap-3">
        <LadoMarcador
          etiqueta="Mi equipo"
          valor={propio}
          onMas={() => {
            setGolDescartado(false);
            setSheet("GOL");
          }}
          onMenos={() => setSheet("DESHACER")}
          deshabilitado={pending || !golesHabilitados}
          destacado
        />
        <LadoMarcador
          etiqueta={rival ?? "Rival"}
          valor={ajeno}
          onMas={() => aplicar({ esRival: true, delta: 1 })}
          onMenos={() => aplicar({ esRival: true, delta: -1 })}
          deshabilitado={pending || !golesHabilitados}
        />
      </div>

      {usaPeriodos && !golesHabilitados && (
        <p className="text-center text-xs text-muted">
          El partido no está en juego: arranca el próximo tiempo para cargar goles.
        </p>
      )}

      <p
        className={golDescartado ? "text-center text-sm text-muted" : "sr-only"}
        role="status"
      >
        {golDescartado && "El gol no se registró. Toca «+» para cargarlo."}
      </p>

      {error && sheet !== "JUGADOR" && (
        <p className="text-center text-sm text-alerta" role="alert">
          {error}
        </p>
      )}

      <div>
        <p className="mb-2 text-xs text-muted">
          Toca un jugador para tarjeta u observación.
        </p>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {presentes.map((p) => {
            const t = tarjetaDe(p);
            const rojaEfectiva = t.roja || t.amarillas >= 2;
            return (
              <Button
                key={p.jugadorId}
                type="button"
                variant="secondary"
                className="min-h-16 flex-col whitespace-normal px-1 text-xs leading-tight"
                onClick={() => {
                  setError(null);
                  setJugador(p);
                  setSheet("JUGADOR");
                }}
              >
                <span className="font-bold">{p.nombre}</span>
                <span className="inline-flex items-center gap-1 opacity-70">
                  {p.estadistica.goles > 0 && (
                    <span className="inline-flex items-center gap-0.5">
                      <CircleDot className="h-3.5 w-3.5" aria-hidden />
                      <span className="sr-only">Goles:</span>
                      {p.estadistica.goles}
                    </span>
                  )}
                  {Array.from({ length: t.amarillas }, (_, i) => (
                    <TarjetaArbitral key={i} color="amarilla" />
                  ))}
                  {t.amarillas > 0 && <span className="sr-only">Amarillas: {t.amarillas}</span>}
                  {rojaEfectiva && <TarjetaArbitral color="roja" />}
                  {rojaEfectiva && <span className="sr-only">Roja</span>}
                </span>
              </Button>
            );
          })}
        </div>
      </div>

      {/* ¿Quién anotó? */}
      <BottomSheet
        open={sheet === "GOL"}
        onClose={() => setSheet(null)}
        title="¿Quién anotó?"
      >
        <div className="grid grid-cols-2 gap-2">
          {presentes.map((p) => (
            <Button
              key={p.jugadorId}
              type="button"
              variant="secondary"
              className="min-h-12 whitespace-normal text-xs"
              onClick={() => {
                setAnotador(p.jugadorId);
                setSheet("ASISTENCIA");
              }}
            >
              {p.nombre} {p.apellido}
            </Button>
          ))}
          <Button
            type="button"
            variant="ghost"
            className="min-h-12 text-xs"
            onClick={() => registrarGolPropio(null)}
          >
            Sin registrar
          </Button>
        </div>
      </BottomSheet>

      {/* ¿Quién dio la asistencia? «Sin asistencia» va primero: es lo más común. */}
      <BottomSheet
        open={sheet === "ASISTENCIA"}
        onClose={descartarGol}
        title="¿Quién dio la asistencia?"
      >
        <Button
          type="button"
          className="mb-3 min-h-12 w-full"
          onClick={() => registrarGolPropio(anotador)}
        >
          Sin asistencia
        </Button>
        <div className="grid grid-cols-2 gap-2">
          {presentes
            .filter((p) => p.jugadorId !== anotador)
            .map((p) => (
              <Button
                key={p.jugadorId}
                type="button"
                variant="secondary"
                className="min-h-12 whitespace-normal text-xs"
                onClick={() => registrarGolPropio(anotador, p.jugadorId)}
              >
                {p.nombre} {p.apellido}
              </Button>
            ))}
        </div>
      </BottomSheet>

      {/* Deshacer: se elige CUÁL gol revertir, para bajar también su stat. */}
      <BottomSheet
        open={sheet === "DESHACER"}
        onClose={() => setSheet(null)}
        title="Deshacer gol"
      >
        {golesPropios.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted">
            No hay goles registrados en esta sesión para deshacer.
          </p>
        ) : (
          <div className="space-y-2">
            {golesPropios.map((g, i) => (
              <Button
                key={`${g.anotadorId ?? "sin"}-${i}`}
                type="button"
                variant="secondary"
                className="w-full"
                onClick={() => {
                  aplicar(
                    {
                      ...(g.anotadorId ? { anotadorId: g.anotadorId } : {}),
                      esRival: false,
                      delta: -1,
                    },
                    () =>
                      setGolesPropios((prev) =>
                        prev.filter((_, idx) => idx !== i),
                      ),
                  );
                  setSheet(null);
                }}
              >
                Quitar gol de {g.nombre}
              </Button>
            ))}
          </div>
        )}
      </BottomSheet>

      {/* Acciones rápidas del jugador */}
      <BottomSheet
        open={sheet === "JUGADOR"}
        onClose={() => setSheet(null)}
        title={jugador ? `${jugador.nombre} ${jugador.apellido}` : "Jugador"}
      >
        {jugador &&
          (() => {
            const t = tarjetaDe(jugador);
            const rojaEfectiva = t.roja || t.amarillas >= 2;
            return (
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-lg bg-surface-2 p-3">
                  <span className="text-sm font-semibold">
                    Amarillas: {t.amarillas}
                    {t.amarillas >= 2 && " (= roja)"}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      className="min-h-11 w-11"
                      disabled={pending || t.amarillas === 0}
                      aria-label="Quitar amarilla"
                      onClick={() =>
                        aplicarTarjeta(jugador, {
                          amarillas: t.amarillas - 1,
                          roja: t.roja,
                        })
                      }
                    >
                      −
                    </Button>
                    <Button
                      type="button"
                      className="min-h-11 w-11"
                      disabled={pending || t.amarillas >= 2}
                      aria-label="Agregar amarilla"
                      onClick={() =>
                        aplicarTarjeta(jugador, {
                          amarillas: t.amarillas + 1,
                          roja: t.roja,
                        })
                      }
                    >
                      <TarjetaArbitral color="amarilla" className="h-4 w-3" />
                    </Button>
                  </div>
                </div>

                <Button
                  type="button"
                  variant={rojaEfectiva ? "danger" : "secondary"}
                  className="w-full"
                  disabled={pending || t.amarillas >= 2}
                  aria-pressed={rojaEfectiva}
                  onClick={() =>
                    aplicarTarjeta(jugador, {
                      amarillas: t.amarillas,
                      roja: !t.roja,
                    })
                  }
                >
                  <TarjetaArbitral color="roja" className="mr-2" />
                  {rojaEfectiva ? "Quitar roja" : "Roja"}
                </Button>

                {/* La hoja tapa la pantalla: el error de una tarjeta va acá adentro. */}
                {error && (
                  <p className="text-center text-sm text-alerta" role="alert">
                    {error}
                  </p>
                )}

                <Button
                  type="button"
                  variant="secondary"
                  className="w-full"
                  onClick={() => {
                    setSheet(null);
                    setObservando(true);
                  }}
                >
                  <NotebookPen className="mr-2 h-4 w-4" aria-hidden />
                  Observación
                </Button>
              </div>
            );
          })()}
      </BottomSheet>

      <ObservacionSheet
        abierto={observando}
        onCerrar={() => setObservando(false)}
        eventoId={eventoId}
        jugador={
          jugador ? { id: jugador.jugadorId, nombre: jugador.nombre } : null
        }
      />
    </div>
  );
}

function LadoMarcador({
  etiqueta,
  valor,
  onMas,
  onMenos,
  deshabilitado,
  destacado,
}: {
  etiqueta: string;
  valor: number;
  onMas: () => void;
  onMenos: () => void;
  deshabilitado: boolean;
  destacado?: boolean;
}) {
  return (
    <div
      className={`rounded-lg border p-3 text-center ${
        destacado ? "border-brand/50 bg-brand/5" : "border-subtle"
      }`}
    >
      <p className="truncate text-xs font-bold uppercase tracking-widest text-muted">
        {etiqueta}
      </p>
      <p className="tabular font-display text-5xl leading-tight">{valor}</p>
      <div className="mt-2 flex gap-2">
        <Button
          type="button"
          variant="secondary"
          className="min-h-11 flex-1"
          disabled={deshabilitado}
          onClick={onMenos}
          aria-label={`Quitar gol de ${etiqueta}`}
        >
          −
        </Button>
        <Button
          type="button"
          className="min-h-11 flex-1"
          disabled={deshabilitado}
          onClick={onMas}
          aria-label={`Gol de ${etiqueta}`}
        >
          +
        </Button>
      </div>
    </div>
  );
}
