"use client";

import { actualizarParametroAction } from "@/actions/admin.actions";
import { Button } from "@/components/ui/Button";
import { MensajeAccion } from "@/components/ui/MensajeAccion";
import { useEnvioAccion } from "@/components/ui/useEnvioAccion";

/** Edita un parámetro global de la fórmula y dice ahí mismo si se guardó. */
export function ParametroCampo({
  clave,
  valor,
  etiqueta,
}: {
  clave: string;
  valor: number;
  /** Cómo lo lee un lector de pantalla: "Sprint 30 m, Sub-10, mínimo". */
  etiqueta: string;
}) {
  const { enviar, pendiente, exito, error, limpiar } = useEnvioAccion(actualizarParametroAction);
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col items-end gap-1">
      <input type="hidden" name="clave" value={clave} />
      <div className="flex items-center gap-1.5">
        <input
          name="valor"
          type="number"
          step="any"
          defaultValue={valor}
          onChange={limpiar}
          aria-label={etiqueta}
          aria-invalid={error ? true : undefined}
          className="w-24 rounded-lg border border-subtle bg-surface-2 px-2 py-1.5 text-sm tabular outline-none focus:border-brand"
        />
        <Button type="submit" size="sm" variant="secondary" disabled={pendiente}>
          {pendiente ? "Guardando…" : "Guardar"}
        </Button>
      </div>
      <MensajeAccion
        exito={exito && "Guardado."}
        error={error}
        reservarAltura={false}
        className="max-w-64 text-xs"
      />
    </form>
  );
}
