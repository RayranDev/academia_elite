"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  fijarMetricaEscuelaAction,
  quitarMetricaEscuelaAction,
} from "@/actions/admin.actions";
import { Button } from "@/components/ui/Button";
import { MensajeAccion } from "@/components/ui/MensajeAccion";
import { useConfirmacion } from "@/components/ui/useConfirmacion";
import type { FilaParametro } from "@/lib/parametros";

const input =
  "w-24 rounded-lg border border-subtle bg-surface-2 px-2 py-1.5 text-sm tabular outline-none focus:border-brand";

/**
 * Edita un override de métrica de UNA escuela puntual (panel del SUPER_ADMIN).
 * Muestra el valor global de referencia y permite fijar uno propio para esa
 * escuela o volver al global. No afecta a las demás escuelas.
 */
export function MetricaCampoAdmin({
  escuelaId,
  clave,
  fila,
  etiqueta,
}: {
  escuelaId: string;
  clave: string;
  fila: FilaParametro;
  /** Nombre legible del parámetro, para lectores de pantalla. */
  etiqueta: string;
}) {
  const router = useRouter();
  const { confirmar, dialogo } = useConfirmacion();
  const [valor, setValor] = useState(String(fila.valorEfectivo ?? ""));
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const tieneOverride = fila.valorOverride != null;

  function fijar() {
    const fd = new FormData();
    fd.set("escuelaId", escuelaId);
    fd.set("clave", clave);
    fd.set("valor", valor);
    setError(null);
    setExito(null);
    startTransition(async () => {
      const res = await fijarMetricaEscuelaAction(undefined, fd);
      if (res.ok) {
        setExito("Guardado.");
        router.refresh();
      } else setError(res.error);
    });
  }

  async function quitar() {
    const acepta = await confirmar({
      titulo: "¿Quitar el valor propio de la escuela?",
      detalle: `${etiqueta}: pasa de ${fila.valorOverride} al valor global (${fila.valorGlobal}).`,
      confirmar: "Quitar",
    });
    if (!acepta) return;
    const fd = new FormData();
    fd.set("escuelaId", escuelaId);
    fd.set("clave", clave);
    setError(null);
    setExito(null);
    startTransition(async () => {
      const res = await quitarMetricaEscuelaAction(undefined, fd);
      if (res.ok) {
        setValor(String(fila.valorGlobal ?? ""));
        setExito("Vuelve a usar el valor global.");
        router.refresh();
      } else setError(res.error);
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      {dialogo}
      <div className="flex items-center gap-1.5">
        <input
          type="number"
          step="any"
          value={valor}
          aria-label={etiqueta}
          aria-invalid={error ? true : undefined}
          onChange={(e) => {
            setValor(e.target.value);
            setError(null);
            setExito(null);
          }}
          className={input}
        />
        <Button type="button" size="sm" variant="secondary" disabled={pending} onClick={fijar}>
          Guardar
        </Button>
        {tieneOverride && (
          <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={quitar}>
            Quitar
          </Button>
        )}
      </div>
      <span className="text-[11px] text-muted">
        {tieneOverride ? (
          <span className="text-brand">Propio · global {fila.valorGlobal}</span>
        ) : (
          <>Usando el global ({fila.valorGlobal})</>
        )}
      </span>
      <MensajeAccion
        exito={exito}
        error={error}
        reservarAltura={false}
        className="max-w-64 text-xs"
      />
    </div>
  );
}
