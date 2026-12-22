"use client";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { MensajeAccion } from "@/components/ui/MensajeAccion";
import { useEnvioAccion } from "@/components/ui/useEnvioAccion";
import {
  retirarAutorizacionFotoAction,
  retirarAutorizacionSaludBloqueadaAction,
} from "@/actions/privacidad.actions";

const TIPOS = {
  foto: {
    etiqueta: "Foto del jugador",
    boton: "Retirar autorización de foto",
    accion: retirarAutorizacionFotoAction,
  },
  salud: {
    etiqueta: "Datos de salud",
    boton: "Retirar autorización de salud",
    accion: retirarAutorizacionSaludBloqueadaAction,
  },
};

/** Una autorización de un hijo: su estado y, si está dada, el botón de retirarla. */
export function RetirarAutorizacion({
  jugadorId,
  nombre,
  tipo,
  autorizada,
}: {
  jugadorId: string;
  nombre: string;
  tipo: keyof typeof TIPOS;
  autorizada: boolean;
}) {
  const { etiqueta, boton, accion } = TIPOS[tipo];
  const envio = useEnvioAccion(accion);

  return (
    <div className="space-y-2 rounded-xl border border-subtle p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold">{etiqueta}</span>
        {autorizada ? (
          <Badge tono="pitch">Autorizada</Badge>
        ) : (
          <Badge tono="neutral">Sin autorización</Badge>
        )}
      </div>
      {autorizada && (
        <form onSubmit={envio.enviar}>
          <input type="hidden" name="jugadorId" value={jugadorId} />
          <Button
            type="submit"
            variant="secondary"
            size="sm"
            className="w-full"
            disabled={envio.pendiente}
            aria-label={`${boton} de ${nombre}`}
          >
            {envio.pendiente ? "Guardando…" : boton}
          </Button>
        </form>
      )}
      <MensajeAccion
        exito={envio.exito && !envio.pendiente && !autorizada ? "Autorización retirada." : null}
        error={envio.error}
        reservarAltura={false}
      />
    </div>
  );
}
