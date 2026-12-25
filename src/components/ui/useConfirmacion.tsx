"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";

export interface Pregunta {
  /** La pregunta, corta: "¿Eliminar este egreso?". */
  titulo: string;
  /** Qué pasa si acepta. */
  detalle?: string;
  /** El verbo de la acción ("Eliminar"), nunca "Aceptar". */
  confirmar: string;
  cancelar?: string;
  /** `false` si aceptar no borra ni descarta nada. */
  peligro?: boolean;
}

/**
 * Pide confirmación con un diálogo propio en vez de `window.confirm`:
 *
 *   const { confirmar, dialogo } = useConfirmacion();
 *   if (!(await confirmar({ titulo: "¿Eliminar…?", confirmar: "Eliminar" }))) return;
 *
 * `dialogo` va en lo que devuelve el componente. Cerrar con Esc o tocando afuera
 * es decir que no.
 */
export function useConfirmacion() {
  const [pregunta, setPregunta] = useState<Pregunta | null>(null);
  const responder = useRef<((acepta: boolean) => void) | null>(null);

  const confirmar = useCallback(
    (nueva: Pregunta) =>
      new Promise<boolean>((resolve) => {
        responder.current?.(false);
        responder.current = resolve;
        setPregunta(nueva);
      }),
    [],
  );

  const alCerrar = useCallback((acepta: boolean) => {
    setPregunta(null);
    responder.current?.(acepta);
    responder.current = null;
  }, []);

  return {
    confirmar,
    dialogo: pregunta && <DialogoConfirmacion pregunta={pregunta} alCerrar={alCerrar} />,
  };
}

const ACEPTA = "si";

function DialogoConfirmacion({
  pregunta,
  alCerrar,
}: {
  pregunta: Pregunta;
  alCerrar: (acepta: boolean) => void;
}) {
  const { titulo, detalle, confirmar, cancelar = "Cancelar", peligro = true } = pregunta;
  const ref = useRef<HTMLDialogElement>(null);
  const cancelarRef = useRef<HTMLButtonElement>(null);
  const idTitulo = useId();
  const idDetalle = useId();

  // `<dialog>` nativo: se dibuja encima de cualquier `Modal` abierto, deja el
  // resto de la página inerte y devuelve el foco a donde estaba al cerrarse.
  useEffect(() => {
    const dialogo = ref.current;
    if (!dialogo) return;
    // En la próxima tarea y no ahora: si la pregunta nace de un Esc (cerrar un
    // formulario a medio llenar), el navegador usaría esa misma tecla para cerrarla.
    const apertura = setTimeout(() => {
      if (!dialogo.open) dialogo.showModal();
      // El foco arranca en la salida segura: un Enter apurado no borra nada.
      cancelarRef.current?.focus();
    });
    // `Modal` escucha Esc en el documento: sin esto, Esc cerraría los dos.
    const frenarEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") e.stopPropagation();
    };
    dialogo.addEventListener("keydown", frenarEsc);
    return () => {
      clearTimeout(apertura);
      dialogo.removeEventListener("keydown", frenarEsc);
    };
  }, []);

  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={idTitulo}
      aria-describedby={detalle ? idDetalle : undefined}
      onClose={(e) => alCerrar(e.currentTarget.returnValue === ACEPTA)}
      onClick={(e) => {
        // Los clics no llegan a la fila o al `Modal` donde se montó el diálogo.
        e.stopPropagation();
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-subtle bg-surface p-0 text-left text-foreground shadow-2xl backdrop:bg-overlay/60"
    >
      <div className="p-6">
        <h2 id={idTitulo} className="text-lg font-bold break-words">
          {titulo}
        </h2>
        {detalle && (
          <p id={idDetalle} className="mt-2 text-sm text-muted break-words">
            {detalle}
          </p>
        )}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button
            ref={cancelarRef}
            type="button"
            variant="secondary"
            className="min-h-11"
            onClick={() => ref.current?.close()}
          >
            {cancelar}
          </Button>
          <Button
            type="button"
            variant={peligro ? "danger" : "primary"}
            className="min-h-11"
            onClick={() => ref.current?.close(ACEPTA)}
          >
            {confirmar}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
