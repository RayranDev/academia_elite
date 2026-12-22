"use client";

import type { FormEvent } from "react";
import { cancelarSolicitudDeHijoAction, sumarOtroHijoAction } from "@/actions/vinculo.actions";
import { DeclaracionAcudiente } from "@/components/auth/AceptarTerminos";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { MensajeAccion } from "@/components/ui/MensajeAccion";
import { useEnvioAccion } from "@/components/ui/useEnvioAccion";
import type { EstadoSumarHijoDTO } from "@/services/vinculo.service";

const input =
  "w-full rounded-lg border border-subtle bg-surface-2 px-3 py-2 text-sm uppercase outline-none focus:border-brand";

/**
 * Una familia que ya tiene un hijo confirmado pide sumar a otro con el código de ese
 * jugador. La escuela es la de la cuenta. Hasta que la dirección lo confirme no se ve
 * nada de ese jugador: el mensaje lo dice antes y después de enviar.
 */
export function SumarOtroHijo({ estado }: { estado: EstadoSumarHijoDTO }) {
  const sumar = useEnvioAccion(sumarOtroHijoAction, {
    alExito: (_data, form) => form.reset(),
  });
  // El resultado de cada acción vive AQUÍ, no en la fila ni en el formulario que la
  // originó: al confirmarse, la pantalla se actualiza y esa fila (o el formulario, si se
  // llegó al tope) desaparece, y con ella su mensaje. Aquí no se desmonta.
  const cancelar = useEnvioAccion(cancelarSolicitudDeHijoAction);

  return (
    <Card id="sumar-hijo" className="max-w-md space-y-3 scroll-mt-4">
      <div>
        <h2 className="text-lg font-bold">Sumar otro hijo</h2>
        <p className="text-xs text-muted">
          Escribe el código del jugador que te dio la escuela. La escuela debe confirmar que eres
          su acudiente: hasta entonces no verás nada de ese jugador.
        </p>
      </div>

      {estado.esperas.length > 0 && (
        <div className="space-y-2 rounded-lg border border-info/40 bg-info/10 px-3 py-2 text-sm">
          <p>Esperando a la escuela. Te avisaremos cuando confirme.</p>
          <ul className="space-y-1">
            {estado.esperas.map((codigo) => (
              <EsperaPropia
                key={codigo}
                codigo={codigo}
                enviar={(e) => {
                  sumar.limpiar();
                  cancelar.enviar(e);
                }}
                pendiente={cancelar.pendiente}
              />
            ))}
          </ul>
        </div>
      )}
      <MensajeAccion
        exito={cancelar.exito?.data?.mensaje}
        error={cancelar.error}
        reservarAltura={false}
        className="empty:hidden"
      />

      {estado.disponible ? (
        <form
          onSubmit={(e) => {
            cancelar.limpiar();
            sumar.enviar(e);
          }}
          onChange={sumar.limpiar}
          className="space-y-3"
        >
          <div>
            <label htmlFor="codigoJugador" className="mb-1 block text-xs text-muted">
              Código del jugador
            </label>
            <input
              id="codigoJugador"
              name="codigoJugador"
              required
              minLength={4}
              maxLength={12}
              autoComplete="off"
              className={input}
            />
          </div>
          <DeclaracionAcudiente />
          <Button type="submit" disabled={sumar.pendiente}>
            {sumar.pendiente ? "Enviando…" : "Pedir vínculo"}
          </Button>
        </form>
      ) : (
        <p className="text-sm text-muted" role="status">
          {estado.motivo}
        </p>
      )}
      <MensajeAccion
        exito={sumar.exito?.data?.mensaje}
        error={sumar.error}
        reservarAltura={false}
        className="empty:hidden"
      />
    </Card>
  );
}

/** Un pedido propio pendiente, con la opción de retirarlo (libera el cupo). */
function EsperaPropia({
  codigo,
  enviar,
  pendiente,
}: {
  codigo: string;
  enviar: (e: FormEvent<HTMLFormElement>) => void;
  pendiente: boolean;
}) {
  return (
    <li>
      <form onSubmit={enviar} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="codigoJugador" value={codigo} />
        <span className="font-mono text-xs">{codigo}</span>
        <Button type="submit" variant="secondary" size="sm" disabled={pendiente}>
          {pendiente ? "Cancelando…" : "Cancelar solicitud"}
        </Button>
      </form>
    </li>
  );
}
