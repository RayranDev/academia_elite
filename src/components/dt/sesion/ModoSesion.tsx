"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Users, LogOut } from "lucide-react";
import {
  agregarConvocadoAction,
  iniciarSesionAction,
  reprogramarEIniciarSesionAction,
} from "@/actions/sesion.actions";
import { Cronometro } from "./Cronometro";
import { ListaViva, type EstadoVisible } from "./ListaViva";
import { SesionVivo } from "./SesionVivo";
import { PartidoVivo } from "./PartidoVivo";
import { CierreSesion } from "./CierreSesion";
import { AjustarFechaEventoModal } from "./AjustarFechaEventoModal";
import {
  useAsistenciaOptimista,
  type EstadoAsistencia,
  type MarcaAsistencia,
} from "./useAsistenciaOptimista";
import { cn } from "@/lib/cn";
import type { SesionDTO, ConvocadoSesionDTO } from "@/services/sesion.service";

type Paso = "LISTA" | "VIVO" | "CIERRE";

const ERROR_DE_RED =
  "No se pudo comunicar con el servidor. Revisa tu conexión e inténtalo de nuevo.";

/** Un toque cicla: Presente → Ausente → Justificado → Presente. */
const CICLO: Record<EstadoAsistencia, EstadoAsistencia> = {
  PRESENTE: "AUSENTE",
  AUSENTE: "JUSTIFICADO",
  JUSTIFICADO: "PRESENTE",
};

/**
 * Modo Sesión: el evento como flujo guiado en vez de una página de secciones
 * (PLAN-UX-DT PR-3). Posee el estado de asistencia porque los tres pasos lo
 * comparten. La lista NUNCA se congela: el botón "Lista" vuelve al paso 1 en
 * cualquier momento. Lo que no se haya enviado se avisa antes de salir.
 */
export function ModoSesion({ sesion }: { sesion: SesionDTO }) {
  const router = useRouter();
  const [paso, setPaso] = useState<Paso>(
    sesion.sesionCerradaAt ? "CIERRE" : "LISTA",
  );
  const [sumados, setSumados] = useState<ConvocadoSesionDTO[]>([]);
  const [mostrarAjusteFecha, setMostrarAjusteFecha] = useState(false);
  const [ajustandoFecha, setAjustandoFecha] = useState(false);
  const [errorAjuste, setErrorAjuste] = useState<string | null>(null);
  const [errorInicio, setErrorInicio] = useState<string | null>(null);

  const inicial = useMemo(() => {
    const m = new Map<string, MarcaAsistencia>();
    for (const c of sesion.convocados) {
      if (!c.estado) continue;
      m.set(c.jugadorId, {
        jugadorId: c.jugadorId,
        estado: c.estado,
        llegoTarde: c.llegoTarde,
        salioAntes: c.salioAntes,
      });
    }
    return m;
  }, [sesion.convocados]);

  const {
    marcas,
    marcar,
    pendientes,
    rechazo,
    aviso,
    sincronizar,
    descartarRechazadas,
  } = useAsistenciaOptimista(sesion.eventoId, inicial);

  // Solo esta pantalla envía la cola: salir con marcas pendientes se avisa.
  const [confirmarSalida, setConfirmarSalida] = useState(false);
  const salir = () => router.push(`/dt/eventos/${sesion.eventoId}`);
  const jugadorRechazado = rechazo
    ? sesion.convocados.find((c) => c.jugadorId === rechazo.jugadorId)
    : undefined;

  // Antes de cerrar conviene que no quede nada en el teléfono.
  useEffect(() => {
    if (paso === "CIERRE") sincronizar();
  }, [paso, sincronizar]);

  // Arranca el cronómetro al entrar. Idempotente: el server solo lo fija si
  // todavía era null, así que reentrar no lo resetea.
  //
  // Antes de arrancar automático, se compara el día PROGRAMADO del evento con
  // "hoy" en hora LOCAL del navegador (no UTC: acá el DT es quien manda, mismo
  // criterio que FechaLocal). Si no coinciden y la sesión todavía no arrancó,
  // se ofrece reprogramar el evento al momento real en vez de arrancar en
  // silencio con una fecha desactualizada.
  // Arranca el cronómetro en el servidor. Si falla (respuesta con error o red
  // caída) se avisa: sin esto el cronómetro quedaba en "--:--" sin explicación.
  const iniciar = useCallback(async () => {
    try {
      const res = await iniciarSesionAction({ eventoId: sesion.eventoId });
      if (!res.ok) {
        setErrorInicio(res.error);
        return;
      }
      router.refresh();
    } catch {
      setErrorInicio(ERROR_DE_RED);
    }
  }, [sesion.eventoId, router]);

  useEffect(() => {
    if (sesion.sesionIniciadaAt || sesion.sesionCerradaAt) return;
    const programado = new Date(sesion.inicio);
    const hoy = new Date();
    const mismoDia =
      programado.getFullYear() === hoy.getFullYear() &&
      programado.getMonth() === hoy.getMonth() &&
      programado.getDate() === hoy.getDate();
    if (!mismoDia) {
      // "hoy" solo se conoce en el cliente tras montar (ver GenerarCuotasCard
      // para el mismo criterio con `new Date()` y AGENTS.md §6).
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMostrarAjusteFecha(true);
      return;
    }
    void iniciar();
  }, [
    sesion.inicio,
    sesion.sesionIniciadaAt,
    sesion.sesionCerradaAt,
    iniciar,
  ]);

  function reintentarInicio() {
    setErrorInicio(null);
    void iniciar();
  }

  async function ajustarFechaYArrancar() {
    setAjustandoFecha(true);
    setErrorAjuste(null);
    try {
      const res = await reprogramarEIniciarSesionAction({
        eventoId: sesion.eventoId,
      });
      // Si el servidor no pudo reprogramar, el aviso se queda abierto con el
      // motivo: cerrarlo en silencio dejaba el evento con la fecha vieja.
      if (!res.ok) {
        setErrorAjuste(res.error);
        return;
      }
      setMostrarAjusteFecha(false);
      router.refresh();
    } catch {
      // Red caída o respuesta que no llegó: el botón no puede quedar bloqueado.
      setErrorAjuste(ERROR_DE_RED);
    } finally {
      setAjustandoFecha(false);
    }
  }

  function cancelarAjusteFecha() {
    setMostrarAjusteFecha(false);
    setErrorAjuste(null);
    router.push(`/dt/eventos/${sesion.eventoId}`);
  }

  // Dedupe por jugadorId: un jugador sumado en cancha reaparece en
  // `sesion.convocados` cuando el server revalida, y sin esto quedaría DOS veces
  // en la lista — con `key` duplicada, y como las marcas se indexan por
  // jugadorId, tocar una fila movía las dos. Prevalece el dato del server.
  const filas = useMemo(() => {
    const vistos = new Set(sesion.convocados.map((c) => c.jugadorId));
    const extras = sumados.filter((s) => !vistos.has(s.jugadorId));
    return [...sesion.convocados, ...extras];
  }, [sesion.convocados, sumados]);

  /**
   * Estado a mostrar. Lo marcado manda; si no, se pre-llena TENTATIVAMENTE.
   * El default (incluido PENDIENTE, que es la mayoría) es Presente: el DT pasa
   * lista de quienes SÍ vinieron, así el caso común se resuelve con un toque.
   * Si arrancara en Ausente harían falta tres por jugador presente.
   */
  function estadoDe(c: ConvocadoSesionDTO): EstadoVisible {
    const m = marcas.get(c.jugadorId);
    if (m) {
      const { estado, llegoTarde, salioAntes } = m;
      return { estado, tentativo: false, llegoTarde, salioAntes };
    }
    return {
      estado: c.confirmacion === "RECHAZADO" ? "JUSTIFICADO" : "PRESENTE",
      tentativo: true,
      llegoTarde: false,
      salioAntes: false,
    };
  }

  function ciclar(c: ConvocadoSesionDTO) {
    const { estado, tentativo } = estadoDe(c);
    const m = marcas.get(c.jugadorId);
    marcar({
      jugadorId: c.jugadorId,
      // El primer toque CONFIRMA la tentativa; recién después cicla.
      estado: tentativo ? estado : CICLO[estado],
      llegoTarde: m?.llegoTarde ?? false,
      salioAntes: m?.salioAntes ?? false,
    });
  }

  /** Ausente de un toque; si ya lo estaba, vuelve a presente. */
  function alternarAusente(c: ConvocadoSesionDTO) {
    marcar({
      jugadorId: c.jugadorId,
      estado: estadoDe(c).estado === "AUSENTE" ? "PRESENTE" : "AUSENTE",
      llegoTarde: false,
      salioAntes: false,
    });
  }

  /** Lo tentativo solo existe en pantalla: sin confirmarlo no queda registrado. */
  function confirmarTentativos() {
    for (const c of filas) {
      const { estado, tentativo } = estadoDe(c);
      if (!tentativo) continue;
      marcar({ jugadorId: c.jugadorId, estado, llegoTarde: false, salioAntes: false });
    }
  }

  /**
   * Suma a alguien que llegó sin estar citado. Espera al servidor antes de
   * mostrarlo: si lo rechaza, una marca suya en la cola no entraría nunca.
   */
  async function agregar(j: {
    id: string;
    nombre: string;
    apellido: string;
  }): Promise<string | null> {
    try {
      const res = await agregarConvocadoAction({
        eventoId: sesion.eventoId,
        jugadorId: j.id,
      });
      if (!res.ok) return res.error;
    } catch {
      return ERROR_DE_RED;
    }
    setSumados((prev) => [
      ...prev,
      {
        jugadorId: j.id,
        nombre: j.nombre,
        apellido: j.apellido,
        confirmacion: "PENDIENTE",
        estado: "PRESENTE",
        llegoTarde: false,
        salioAntes: false,
        agregadoEnCancha: true,
        // Recién sumado: arranca sin estadística en el partido.
        estadistica: { goles: 0, asistencias: 0, amarillas: 0, roja: false, azul: false },
      },
    ]);
    marcar({
      jugadorId: j.id,
      estado: "PRESENTE",
      llegoTarde: false,
      salioAntes: false,
    });
    return null;
  }

  function modificar(
    jugadorId: string,
    cambio: { llegoTarde?: boolean; salioAntes?: boolean },
  ) {
    const c = filas.find((f) => f.jugadorId === jugadorId);
    if (!c) return;
    const actual = marcas.get(jugadorId);
    marcar({
      jugadorId,
      estado: actual?.estado ?? estadoDe(c).estado,
      llegoTarde: cambio.llegoTarde ?? actual?.llegoTarde ?? false,
      salioAntes: cambio.salioAntes ?? actual?.salioAntes ?? false,
    });
  }

  const presentes = filas.filter((c) => estadoDe(c).estado === "PRESENTE");
  const esPartido = sesion.tipo === "PARTIDO";

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col">
      <AjustarFechaEventoModal
        open={mostrarAjusteFecha}
        fechaProgramada={sesion.inicio}
        pending={ajustandoFecha}
        error={errorAjuste}
        onAjustar={ajustarFechaYArrancar}
        onCancelar={cancelarAjusteFecha}
      />
      <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-subtle bg-surface px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">{sesion.titulo}</p>
          <p className="text-xs text-muted">{sesion.categoriaNombre}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Cronometro inicio={sesion.sesionIniciadaAt} className="text-lg" />
          {paso !== "LISTA" && (
            <button
              type="button"
              onClick={() => setPaso("LISTA")}
              className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-surface-2 px-3 text-xs font-semibold"
            >
              <Users className="h-4 w-4" aria-hidden /> Lista
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              pendientes > 0 ? setConfirmarSalida(true) : salir()
            }
            aria-label="Salir de la sesión"
            className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-muted"
          >
            <LogOut className="h-4 w-4" aria-hidden /> Salir
          </button>
        </div>
      </header>

      <nav className="flex border-b border-subtle text-xs font-semibold">
        {(["LISTA", "VIVO", "CIERRE"] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPaso(p)}
            aria-current={paso === p ? "step" : undefined}
            className={cn(
              "min-h-11 flex-1 border-b-2 uppercase tracking-widest",
              paso === p
                ? "border-brand text-brand"
                : "border-transparent text-muted",
            )}
          >
            {p === "LISTA" ? "Lista" : p === "VIVO" ? "En vivo" : "Cierre"}
          </button>
        ))}
      </nav>

      <main className="flex-1 p-4">
        {errorInicio && (
          <div
            role="alert"
            className="mb-3 flex items-center justify-between gap-3 rounded-lg border border-alerta p-3"
          >
            <p className="text-sm text-alerta">
              No se pudo arrancar la sesión: {errorInicio}
            </p>
            <button
              type="button"
              onClick={reintentarInicio}
              className="min-h-11 shrink-0 text-sm font-semibold text-brand"
            >
              Reintentar
            </button>
          </div>
        )}
        {confirmarSalida && pendientes > 0 && (
          <div role="alert" className="mb-3 rounded-lg border border-subtle p-3">
            <p className="text-sm text-alerta">
              Marcas de asistencia sin enviar: {pendientes}. Quedan en este
              teléfono y se envían cuando vuelvas a abrir la sesión.
            </p>
            <div className="flex gap-4">
              <button
                type="button"
                onClick={() => setConfirmarSalida(false)}
                className="min-h-11 text-sm font-semibold text-brand"
              >
                Quedarme
              </button>
              <button
                type="button"
                onClick={salir}
                className="min-h-11 text-sm font-semibold text-muted"
              >
                Salir de todas formas
              </button>
            </div>
          </div>
        )}
        {rechazo && (
          <div role="alert" className="mb-3 rounded-lg border border-subtle p-3">
            <p className="text-sm text-alerta">
              No se pudo guardar la asistencia
              {jugadorRechazado
                ? ` de ${jugadorRechazado.nombre} ${jugadorRechazado.apellido}`
                : ""}
              : {rechazo.error}
            </p>
            <button
              type="button"
              onClick={descartarRechazadas}
              className="min-h-11 text-sm font-semibold text-brand"
            >
              Descartar lo rechazado
            </button>
          </div>
        )}
        {aviso && (
          <p role="status" className="mb-3 text-sm text-muted">
            {aviso}
          </p>
        )}
        {paso === "LISTA" && (
          <ListaViva
            filas={filas}
            disponibles={sesion.disponibles.filter(
              (d) => !sumados.some((s) => s.jugadorId === d.id),
            )}
            pendientes={pendientes}
            estadoDe={estadoDe}
            onCiclar={ciclar}
            onAusente={alternarAusente}
            onConfirmarTodos={confirmarTentativos}
            onModificar={modificar}
            onAgregar={agregar}
            onContinuar={() => setPaso("VIVO")}
          />
        )}

        {paso === "VIVO" &&
          (esPartido ? (
            <PartidoVivo
              eventoId={sesion.eventoId}
              inicio={sesion.sesionIniciadaAt}
              esLocal={sesion.esLocal}
              rival={sesion.rival}
              presentes={presentes}
              marcadorInicial={{
                local: sesion.resultadoLocal ?? 0,
                visitante: sesion.resultadoVisitante ?? 0,
              }}
              periodoInicial={sesion.periodo}
              periodoIniciadoAtInicial={sesion.periodoIniciadoAt}
              penalesIniciales={{
                local: sesion.penalesLocal ?? 0,
                visitante: sesion.penalesVisitante ?? 0,
              }}
            />
          ) : (
            <SesionVivo
              eventoId={sesion.eventoId}
              inicio={sesion.sesionIniciadaAt}
              presentes={presentes}
            />
          ))}

        {paso === "CIERRE" && (
          <CierreSesion
            eventoId={sesion.eventoId}
            filas={filas}
            estadoDe={estadoDe}
            onConfirmarTodos={confirmarTentativos}
            notaInicial={sesion.notaSesion}
            esPartido={esPartido}
            pendientes={pendientes}
          />
        )}
      </main>

      {paso === "VIVO" && (
        <div className="sticky bottom-0 border-t border-subtle bg-surface p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => setPaso("CIERRE")}
            className="min-h-12 w-full rounded-lg bg-pitch font-bold text-base"
          >
            Terminar sesión →
          </button>
        </div>
      )}
    </div>
  );
}
