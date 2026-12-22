"use client";

import { CircleCheck, TriangleAlert } from "lucide-react";
import { eliminarHistorialSaludAction } from "@/actions/ficha-fisica.actions";
import { Button } from "@/components/ui/Button";
import { MensajeAccion } from "@/components/ui/MensajeAccion";
import { Modal } from "@/components/ui/Modal";
import { useEnvioAccion } from "@/components/ui/useEnvioAccion";

const input =
  "w-full rounded-lg border border-subtle bg-surface-2 px-3 py-2 text-[1rem] outline-none focus:border-brand sm:text-sm";

/** Borrado definitivo del historial de salud, a pedido de la familia. */
export function HistorialSaludEliminarModal({
  jugadorId,
  nombreCompleto,
  onClose,
}: {
  jugadorId: string;
  nombreCompleto: string;
  onClose: () => void;
}) {
  const envio = useEnvioAccion(eliminarHistorialSaludAction);

  return (
    <Modal open onClose={onClose} title={`Borrar historial de salud — ${nombreCompleto}`}>
      {envio.exito ? (
        <div className="space-y-3">
          <p role="status" className="flex items-start gap-2 text-sm">
            <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-pitch" aria-hidden />
            Historial de salud borrado. Quedó registrado en la auditoría.
          </p>
          <Button type="button" variant="secondary" className="w-full" onClick={onClose}>
            Cerrar
          </Button>
        </div>
      ) : (
        <form onSubmit={envio.enviar} className="space-y-3">
          <input type="hidden" name="jugadorId" value={jugadorId} />
          <div className="flex items-start gap-2 rounded-lg border border-alerta/40 bg-alerta/10 p-3 text-sm">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-alerta" aria-hidden />
            <p>
              Se borran para siempre la ficha médica (EPS, RH, alergias,
              condiciones y apto médico), todas las medidas y todas las lesiones
              de {nombreCompleto}. No se tocan el contacto de emergencia, el pie
              hábil ni la autorización.
            </p>
          </div>
          <label className="block">
            <span className="mb-1 block text-xs text-muted">
              Motivo (obligatorio): quién lo pidió y cómo
            </span>
            <textarea
              name="motivo"
              rows={2}
              required
              minLength={3}
              maxLength={200}
              className={input}
            />
          </label>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="confirmado" required className="mt-1" />
            Entiendo que no se puede deshacer y que la familia lo pidió.
          </label>
          <MensajeAccion error={envio.error} reservarAltura={false} />
          <div className="flex gap-2">
            <Button type="submit" variant="danger" className="flex-1" disabled={envio.pendiente}>
              {envio.pendiente ? "Borrando…" : "Borrar definitivamente"}
            </Button>
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
