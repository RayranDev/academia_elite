"use client";

import { actualizarPieHabilAction } from "@/actions/ficha-fisica.actions";
import { Button } from "@/components/ui/Button";
import { MensajeAccion } from "@/components/ui/MensajeAccion";
import { useEnvioAccion } from "@/components/ui/useEnvioAccion";
import { ETIQUETA_PIE_HABIL, PIES_HABILES, type PieHabil } from "@/types";

/** Edición del pie hábil desde la ficha del DT, que no tiene "Editar jugador". */
export function PieHabilForm({
  jugadorId,
  pieHabil,
}: {
  jugadorId: string;
  pieHabil: PieHabil | null;
}) {
  const envio = useEnvioAccion(actualizarPieHabilAction);

  return (
    <form onSubmit={envio.enviar} onChange={envio.limpiar} className="space-y-1">
      <input type="hidden" name="jugadorId" value={jugadorId} />
      <div className="flex items-end gap-2">
        <label className="flex-1">
          <span className="mb-1 block text-xs text-muted">Pie hábil</span>
          <select
            name="pieHabil"
            defaultValue={pieHabil ?? ""}
            className="h-11 w-full rounded-lg border border-subtle bg-surface-2 px-3 text-[1rem] outline-none focus:border-brand sm:text-sm"
          >
            <option value="">Sin especificar</option>
            {PIES_HABILES.map((p) => (
              <option key={p} value={p}>
                {ETIQUETA_PIE_HABIL[p]}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" variant="secondary" disabled={envio.pendiente}>
          {envio.pendiente ? "Guardando…" : "Guardar pie"}
        </Button>
      </div>
      <MensajeAccion
        exito={envio.exito ? "Pie hábil guardado." : null}
        error={envio.error}
        reservarAltura={false}
      />
    </form>
  );
}
