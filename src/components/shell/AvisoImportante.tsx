"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { marcarLeidaAction } from "@/actions/notificacion.actions";
import { MensajeAccion } from "@/components/ui/MensajeAccion";
import { Modal } from "@/components/ui/Modal";
import { marcarAvisoAbierto } from "@/components/shell/useAvisoAbierto";
import type { NotificacionDTO } from "@/services/notificacion.service";
import type { Prioridad } from "@/types";

// Una sola vez por sesión del navegador (se reinicia al cerrar la pestaña): no
// interrumpe en cada navegación.
const CLAVE_SESION = "aviso-importante-sesion";

// "Importante" = prioridad alta o crítica (p. ej. convocatoria, bloqueo). Las
// notificaciones comunes NO abren el modal: quedan en la campana.
const IMPORTANTES = new Set<Prioridad>(["alta", "critica"]);

/**
 * Ventana que aparece SOLO cuando hay avisos importantes sin leer, al entrar.
 * Interrumpe a propósito. Se cierra con "Aceptar", con Escape, tocando fuera, o
 * tocando un aviso (que lo marca leído y navega). Si no se pudo marcar, sigue
 * abierta y lo dice. Las notificaciones comunes se siguen viendo por la campana.
 */
export function AvisoImportante({
  notificaciones,
}: {
  notificaciones: NotificacionDTO[];
}) {
  const router = useRouter();
  const [visible, setVisible] = useState(false);
  const [abriendo, setAbriendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const avisos = notificaciones.filter(
    (n) => !n.leida && IMPORTANTES.has(n.prioridad),
  );
  const hayAvisos = avisos.length > 0;

  useEffect(() => {
    if (!hayAvisos) return;
    try {
      if (sessionStorage.getItem(CLAVE_SESION)) return;
      sessionStorage.setItem(CLAVE_SESION, "1");
    } catch {
      // sessionStorage no disponible: mostramos igual esta vez.
    }
    // Solo en cliente (depende de sessionStorage, no existe en SSR).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVisible(true);
  }, [hayAvisos]);

  useEffect(() => {
    marcarAvisoAbierto(visible && hayAvisos);
    return () => marcarAvisoAbierto(false);
  }, [visible, hayAvisos]);

  async function abrir(n: NotificacionDTO) {
    setAbriendo(true);
    setError(null);
    // Sin señal la acción lanza en vez de devolver un error: se trata igual.
    const leida = await marcarLeidaAction(n.id).then(
      (r) => r.ok,
      () => false,
    );
    setAbriendo(false);
    if (!leida) {
      setError("No se pudo abrir el aviso. Inténtalo de nuevo.");
      return;
    }
    setVisible(false);
    if (n.url) router.push(n.url);
  }

  return (
    // Con muchos avisos se desplaza solo la lista: el título y «Aceptar» quedan
    // siempre a la vista.
    <Modal
      open={visible && hayAvisos}
      onClose={() => setVisible(false)}
      title="Avisos importantes"
      className="flex max-w-sm flex-col"
    >
      <ul className="min-h-0 space-y-2 overflow-y-auto" aria-busy={abriendo}>
        {avisos.map((n) => (
          <li key={n.id}>
            <button
              type="button"
              disabled={abriendo}
              onClick={() => abrir(n)}
              className="w-full rounded-lg border border-subtle bg-surface-2 p-3 text-left transition hover:border-brand disabled:opacity-60"
            >
              <span className="block text-sm font-semibold text-foreground">
                {n.titulo}
              </span>
              {n.cuerpo && (
                <span className="mt-0.5 block text-xs text-muted">
                  {n.cuerpo}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      <MensajeAccion error={error} reservarAltura={false} className="shrink-0 [&>p]:pt-3" />
      <button
        type="button"
        onClick={() => setVisible(false)}
        className="mt-4 min-h-11 w-full shrink-0 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-base"
      >
        Aceptar
      </button>
    </Modal>
  );
}
