"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import { editarConvocatoriaAction } from "@/actions/evento.actions";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { MensajeAccion } from "@/components/ui/MensajeAccion";
import { useEnvioAccion } from "@/components/ui/useEnvioAccion";
import { mensajeConvocatoriaGuardada } from "@/lib/eventos/convocatoria";
import { cn } from "@/lib/cn";
import type { Confirmacion } from "@/types";

interface Jugador {
  jugadorId: string;
  nombre: string;
  apellido: string;
}

interface Convocado extends Jugador {
  confirmacion: Confirmacion;
  /** Con asistencia o estadística guardada: no se puede quitar. */
  conRegistro: boolean;
}

const RESPUESTA: Record<Confirmacion, string> = {
  CONFIRMADO: "Confirmó",
  RECHAZADO: "No asistirá",
  PENDIENTE: "Sin responder",
};

/**
 * Suma o quita convocados sin cancelar el evento. Se guarda solo lo que cambió, y el
 * pie dice a quién se va a avisar antes de tocar el botón: el aviso no se puede deshacer.
 */
export function EditarConvocatoriaDialog({
  eventoId,
  convocados,
  convocables,
}: {
  eventoId: string;
  convocados: Convocado[];
  convocables: Jugador[];
}) {
  const [abierto, setAbierto] = useState(false);
  // Si cada jugador que el DT tocó va o no va; los demás siguen como están en el
  // servidor. Se guarda la decisión y no «cambió»: si la convocatoria se actualiza
  // con el diálogo abierto, un «Entra» no puede volverse «Sale».
  const [decisiones, setDecisiones] = useState<ReadonlyMap<string, boolean>>(new Map());
  const { enviar, pendiente, exito, error, limpiar } = useEnvioAccion(
    editarConvocatoriaAction,
    { alExito: () => setAbierto(false) },
  );

  const entran = convocables.filter((j) => decisiones.get(j.jugadorId) === true);
  const salen = convocados.filter(
    (j) => decisiones.get(j.jugadorId) === false && !j.conRegistro,
  );
  const hayCambios = entran.length + salen.length > 0;
  const quedaVacia = convocados.length + entran.length - salen.length === 0;

  const filas = [
    ...convocados.map((c) => ({
      ...c,
      estaba: true,
      nota: c.conRegistro ? "Ya tiene registro" : RESPUESTA[c.confirmacion],
    })),
    ...convocables.map((c) => ({ ...c, estaba: false, conRegistro: false, nota: "" })),
  ].sort((a, b) =>
    `${a.apellido} ${a.nombre}`.localeCompare(`${b.apellido} ${b.nombre}`, "es"),
  );

  function abrir() {
    setDecisiones(new Map());
    limpiar();
    setAbierto(true);
  }

  function cerrar() {
    if (!pendiente) setAbierto(false);
  }

  function decidir(id: string, va: boolean) {
    limpiar();
    setDecisiones((previas) => new Map(previas).set(id, va));
  }

  const nombres = (lista: Jugador[]) => lista.map((j) => `${j.nombre} ${j.apellido}`).join(", ");

  return (
    <div className="mt-4 space-y-2">
      <Button type="button" size="sm" variant="secondary" className="gap-2" onClick={abrir}>
        <UserPlus className="h-4 w-4" aria-hidden />
        Editar convocatoria
      </Button>
      <MensajeAccion
        exito={exito?.data ? mensajeConvocatoriaGuardada(exito.data) : null}
        reservarAltura={false}
      />

      <Modal open={abierto} onClose={cerrar} title="Editar convocatoria">
        <form onSubmit={enviar} className="space-y-4">
          <input type="hidden" name="eventoId" value={eventoId} />
          {entran.map((j) => (
            <input key={j.jugadorId} type="hidden" name="agregar" value={j.jugadorId} />
          ))}
          {salen.map((j) => (
            <input key={j.jugadorId} type="hidden" name="quitar" value={j.jugadorId} />
          ))}

          <p className="text-sm text-muted">
            Marca a quienes van. Solo cambia este evento, y quienes siguen conservan su
            respuesta.
          </p>

          {filas.length === 0 ? (
            <p className="text-sm text-muted">No hay jugadores activos en esta categoría.</p>
          ) : (
            <fieldset
              disabled={pendiente}
              className="max-h-[45dvh] space-y-1.5 overflow-y-auto border-0 p-0"
            >
              <legend className="sr-only">Jugadores de la categoría</legend>
              {filas.map((f) => {
                const va = f.conRegistro || (decisiones.get(f.jugadorId) ?? f.estaba);
                const cambia = va !== f.estaba;
                return (
                  <label
                    key={f.jugadorId}
                    className={cn(
                      "flex min-h-11 items-center gap-3 rounded-lg border px-3 py-2 text-sm transition-colors",
                      va ? "border-pitch/40 bg-pitch/10" : "border-subtle bg-surface-2/50",
                      f.conRegistro ? "cursor-not-allowed" : "cursor-pointer",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={va}
                      disabled={f.conRegistro}
                      onChange={(e) => decidir(f.jugadorId, e.target.checked)}
                      className="h-4 w-4 accent-[color:var(--brand)]"
                    />
                    <span className="min-w-0 flex-1">
                      {f.nombre} {f.apellido}
                    </span>
                    <span
                      className={cn(
                        "text-xs",
                        cambia ? "font-semibold text-foreground" : "text-muted",
                      )}
                    >
                      {cambia ? (f.estaba ? "Sale" : "Entra") : f.nota}
                    </span>
                  </label>
                );
              })}
            </fieldset>
          )}

          <div aria-live="polite" className="space-y-1 text-sm">
            {entran.length > 0 && (
              <p>
                <strong>Entran:</strong> {nombres(entran)}
              </p>
            )}
            {salen.length > 0 && (
              <p>
                <strong>Salen:</strong> {nombres(salen)}
              </p>
            )}
            {quedaVacia && hayCambios ? (
              <p className="text-alerta">
                Deja al menos un convocado. Si el evento no se va a hacer, cancélalo.
              </p>
            ) : (
              hayCambios && (
                <p className="text-muted">Al guardar se avisa solo a las familias de esta lista.</p>
              )
            )}
          </div>
          <MensajeAccion error={error} reservarAltura={false} />

          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="ghost" onClick={cerrar} disabled={pendiente}>
              Volver
            </Button>
            <Button
              type="submit"
              disabled={pendiente || !hayCambios || quedaVacia}
              aria-busy={pendiente}
            >
              {pendiente ? "Guardando…" : "Guardar y avisar"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
