"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import {
  marcarLeidaAction,
  marcarTodasLeidasAction,
} from "@/actions/notificacion.actions";
import { FechaLocal } from "@/components/ui/FechaLocal";
import { MensajeAccion } from "@/components/ui/MensajeAccion";
import type { ActionResult } from "@/lib/action-result";
import { hayConexion } from "@/lib/hay-conexion";
import type { Prioridad } from "@/types";
import type { NotificacionDTO } from "@/services/notificacion.service";

/** Color del indicador según la prioridad de la notificación (no leída). */
const COLOR_PRIORIDAD: Record<Prioridad, string> = {
  critica: "bg-alerta",
  alta: "bg-oro",
  media: "bg-brand",
  baja: "bg-brand",
};

/** Una acción que ni siquiera llega al servidor (sin señal) también es un error. */
async function intentar(accion: () => Promise<ActionResult>): Promise<boolean> {
  try {
    return (await accion()).ok;
  } catch {
    return false;
  }
}

/**
 * Campana de notificaciones: muestra el contador de no leídas y, al desplegarse,
 * la lista. Cada ítem con `url` navega a la sección donde se evidencia la
 * notificación y se marca como leída.
 *
 * La fuente de verdad es `inicial` (server): antes se copiaba a `useState`, que
 * SOLO se siembra al montar, así que ni las nuevas notificaciones llegaban ni el
 * marcado se reflejaba al revalidar. Ahora se renderiza directo del prop y solo
 * se mantiene un overlay LOCAL de "recién marcadas como leídas" para que el tilde
 * sea instantáneo; cuando el server revalida, ya trae `leida: true` y el overlay
 * queda inocuo (idempotente).
 *
 * `inicial` viene de `PanelShell`, que vive en el `layout.tsx` de cada rol. Un
 * layout NO se vuelve a ejecutar al navegar entre páginas hijas (solo la propia
 * `page.tsx` cambia), así que sin ayuda esta campana quedaría congelada en lo
 * que había al entrar a la sección. Por eso pedimos `router.refresh()` solos:
 * cada 60s y cada vez que la pestaña vuelve a estar visible (volviste de otra
 * app/pestaña) — eso SÍ vuelve a ejecutar el layout con datos frescos.
 */
export function NotificacionesMenu({
  inicial,
}: {
  inicial: NotificacionDTO[];
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [leidasOpt, setLeidasOpt] = useState<Set<string>>(() => new Set());
  const [error, setError] = useState<string | null>(null);
  const botonRef = useRef<HTMLButtonElement>(null);

  const items = inicial.map((n) =>
    leidasOpt.has(n.id) ? { ...n, leida: true } : n,
  );
  const noLeidas = items.filter((n) => !n.leida).length;

  useEffect(() => {
    let montado = true;
    // Un refresco sin señal reemplaza la página por la de error del navegador: en la
    // cancha, el DT perdería la sesión que está corriendo.
    async function refrescar() {
      // Una pestaña de fondo no gasta pedidos: se pone al día cuando vuelve a verse.
      if (document.visibilityState !== "visible") return;
      if ((await hayConexion()) && montado) router.refresh();
    }
    const intervalo = setInterval(refrescar, 60_000);
    document.addEventListener("visibilitychange", refrescar);
    return () => {
      montado = false;
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", refrescar);
    };
  }, [router]);

  useEffect(() => {
    if (!abierto) return;
    function alPresionarEscape(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      setAbierto(false);
      setError(null);
      botonRef.current?.focus();
    }
    document.addEventListener("keydown", alPresionarEscape);
    return () => document.removeEventListener("keydown", alPresionarEscape);
  }, [abierto]);

  // El error describe el último toque: no sobrevive a cerrar el panel.
  function cerrar() {
    setAbierto(false);
    setError(null);
  }

  async function abrirNotificacion(n: NotificacionDTO) {
    cerrar();
    let guardada = true;
    if (!n.leida) {
      setLeidasOpt((prev) => new Set(prev).add(n.id));
      // Si falló, se revierte el tilde optimista y el panel vuelve a abrirse con el
      // motivo. Sin señal tampoco se navega: la página actual se perdería.
      guardada = await intentar(() => marcarLeidaAction(n.id));
      if (!guardada) {
        setError("No se pudo marcar como leída. Inténtalo de nuevo.");
        setAbierto(true);
        setLeidasOpt((prev) => {
          const s = new Set(prev);
          s.delete(n.id);
          return s;
        });
        if (!(await hayConexion())) return;
      }
    }
    if (n.url) router.push(n.url);
    else if (guardada) router.refresh();
  }

  async function marcarTodas() {
    const previas = leidasOpt;
    setLeidasOpt(new Set(inicial.map((n) => n.id)));
    setError(null);
    if (await intentar(marcarTodasLeidasAction)) {
      router.refresh();
      return;
    }
    setLeidasOpt(previas);
    setError("No se pudieron marcar como leídas. Inténtalo de nuevo.");
  }

  return (
    <div className="relative">
      <button
        ref={botonRef}
        type="button"
        onClick={() => (abierto ? cerrar() : setAbierto(true))}
        className="relative flex items-center gap-1 rounded-full bg-brand/15 px-2 py-1 text-xs font-bold text-brand transition hover:bg-brand/25"
        aria-label={`Notificaciones${noLeidas > 0 ? ` (${noLeidas} sin leer)` : ""}`}
        aria-haspopup="dialog"
        aria-expanded={abierto}
      >
        <Bell className="h-3.5 w-3.5" aria-hidden />
        {noLeidas > 0 && <span>{noLeidas}</span>}
      </button>

      {abierto && (
        <>
          {/* Backdrop para cerrar al hacer clic fuera */}
          <button
            type="button"
            aria-hidden
            tabIndex={-1}
            onClick={cerrar}
            className="fixed inset-0 z-40 cursor-default"
          />
          {/* En el celular va de borde a borde: la campana no está en la esquina, y
              alineado a ella el panel se salía por la izquierda. */}
          <div
            role="dialog"
            aria-label="Notificaciones"
            className="fixed inset-x-3 top-14 z-50 overflow-hidden rounded-xl border border-subtle bg-surface shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80"
          >
            <div className="flex items-center justify-between border-b border-subtle px-4 py-2">
              <p className="text-sm font-bold">Notificaciones</p>
              {noLeidas > 0 && (
                <button
                  type="button"
                  onClick={marcarTodas}
                  className="text-xs font-semibold text-brand hover:underline"
                >
                  Marcar todas
                </button>
              )}
            </div>

            <MensajeAccion error={error} reservarAltura={false} className="px-4 [&>p]:py-2" />

            {items.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-muted">
                No tienes notificaciones.
              </p>
            ) : (
              <ul className="max-h-96 overflow-y-auto">
                {items.map((n) => (
                  <li key={n.id} className="border-b border-subtle/50 last:border-0">
                    <button
                      type="button"
                      onClick={() => abrirNotificacion(n)}
                      className={`flex w-full items-start gap-2 px-4 py-3 text-left transition hover:bg-surface-2 ${
                        n.leida ? "opacity-60" : ""
                      }`}
                    >
                      <span
                        aria-hidden
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                          n.leida ? "bg-transparent" : COLOR_PRIORIDAD[n.prioridad]
                        }`}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-foreground">
                          {n.titulo}
                        </span>
                        {n.cuerpo && (
                          <span className="mt-0.5 block text-xs text-muted">
                            {n.cuerpo}
                          </span>
                        )}
                        <span className="mt-1 block text-[10px] uppercase tracking-wide text-muted">
                          <FechaLocal iso={n.createdAt} formato="d MMM, HH:mm" />
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
