"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { crearConversacionAction } from "@/actions/mensaje.actions";
import { Button } from "@/components/ui/Button";
import { MensajeAccion } from "@/components/ui/MensajeAccion";
import { Modal } from "@/components/ui/Modal";
import { useEnvioAccion } from "@/components/ui/useEnvioAccion";

const input =
  "w-full rounded-lg border border-subtle bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand";

/** Opciones del select, agrupadas por categoría cuando está disponible. */
function JugadorOptions({ jugadores }: { jugadores: JugadorOpcion[] }) {
  const conCategoria = jugadores.some((j) => j.categoria);
  if (!conCategoria) {
    return (
      <>
        {jugadores.map((j) => (
          <option key={j.id} value={j.id}>
            {j.label}
          </option>
        ))}
      </>
    );
  }
  const grupos = new Map<string, JugadorOpcion[]>();
  for (const j of jugadores) {
    const k = j.categoria ?? "Sin categoría";
    (grupos.get(k) ?? grupos.set(k, []).get(k)!).push(j);
  }
  return (
    <>
      {[...grupos.entries()].map(([cat, js]) => (
        <optgroup key={cat} label={cat}>
          {js.map((j) => (
            <option key={j.id} value={j.id}>
              {j.label}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  );
}

interface JugadorOpcion {
  id: string;
  label: string;
  categoria?: string;
}

export function NuevaConversacionDialog({
  jugadores,
  basePath,
  jugadorInicialId,
}: {
  jugadores: JugadorOpcion[];
  basePath: string;
  /** Jugador preseleccionado (el que la familia está mirando). */
  jugadorInicialId?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { enviar, pendiente, error, limpiar } = useEnvioAccion(
    (datos: FormData) => crearConversacionAction(undefined, datos),
    {
      alExito: (data) => {
        setOpen(false);
        if (data) router.push(`${basePath}/${data.id}`);
        router.refresh();
      },
    },
  );

  function cerrar() {
    setOpen(false);
    limpiar();
  }

  return (
    <>
      <Button onClick={() => setOpen(true)} disabled={jugadores.length === 0}>
        + Nueva conversación
      </Button>
      <Modal open={open} onClose={cerrar} title="Nueva conversación">
        <form onSubmit={enviar} className="space-y-3">
          <div>
            <label htmlFor="conv-jugador" className="mb-1 block text-xs text-muted">Sobre el jugador</label>
            <select id="conv-jugador" name="jugadorId" defaultValue={jugadorInicialId} className={input}>
              <JugadorOptions jugadores={jugadores} />
            </select>
          </div>
          <div>
            <label htmlFor="conv-asunto" className="mb-1 block text-xs text-muted">Asunto</label>
            <input id="conv-asunto" name="asunto" required className={input} />
          </div>
          <div>
            <label htmlFor="conv-cuerpo" className="mb-1 block text-xs text-muted">Mensaje</label>
            <textarea id="conv-cuerpo" name="cuerpo" rows={3} required className={input} />
          </div>
          <MensajeAccion error={error} reservarAltura={false} />
          <div className="flex gap-2">
            <Button type="submit" className="flex-1" disabled={pendiente}>
              {pendiente ? "Enviando…" : "Enviar"}
            </Button>
            <Button type="button" variant="secondary" onClick={cerrar}>
              Cancelar
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
