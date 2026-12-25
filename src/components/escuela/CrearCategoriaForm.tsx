"use client";

import { useActionState, useState } from "react";
import { crearCategoriaAction } from "@/actions/escuela.actions";
import { SelectorAnioCategoria } from "@/components/escuela/SelectorAnioCategoria";
import { Button } from "@/components/ui/Button";
import type { ActionResult } from "@/lib/action-result";
import { sinReiniciar } from "@/components/ui/sin-reiniciar";

const input =
  "w-full rounded-lg border border-subtle bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand";

/**
 * Alta de categoría con feedback inline (`useActionState`): un año mal
 * elegido (ej. "hasta" antes que "desde") muestra el error acá mismo en vez
 * de tirar `ValidationError` al `error.tsx` del segmento.
 */
export function CrearCategoriaForm({ anioActual }: { anioActual: number }) {
  const [state, action, pending] = useActionState<ActionResult | undefined, FormData>(
    crearCategoriaAction,
    undefined,
  );

  // Una `key` nueva por cada alta exitosa vacía el formulario entero, incluido el
  // estado propio del selector de años. Ante un error queda como estaba.
  const [ultimoResultado, setUltimoResultado] = useState(state);
  const [altas, setAltas] = useState(0);
  if (state !== ultimoResultado) {
    setUltimoResultado(state);
    if (state?.ok) setAltas((n) => n + 1);
  }

  return (
    <form key={altas} onSubmit={sinReiniciar(action)} className="space-y-3">
      <div>
        <label htmlFor="cat-nombre" className="mb-1 block text-xs text-muted">
          Nombre
        </label>
        <input
          id="cat-nombre"
          name="nombre"
          placeholder="Sub-14"
          required
          className={input}
        />
      </div>
      <SelectorAnioCategoria anioActual={anioActual} />
      {state && !state.ok && (
        <p className="text-sm text-alerta" role="alert">
          {state.error}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Creando…" : "Crear categoría"}
      </Button>
    </form>
  );
}
