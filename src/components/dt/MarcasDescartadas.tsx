"use client";

import { useEffect, useState } from "react";
import { AVISO_MARCAS_DESCARTADAS, descartarColaGuardada } from "@/lib/eventos/cola-asistencia";

/**
 * Las marcas tomadas sin señal de un evento que luego se canceló ya no se pueden
 * enviar: al abrir su detalle se descartan y se avisa.
 */
export function MarcasDescartadas({ eventoId }: { eventoId: string }) {
  const [descartadas, setDescartadas] = useState(false);

  useEffect(() => {
    // localStorage solo existe en el cliente. El efecto puede correr dos veces:
    // la segunda ya no encuentra nada y no apaga el aviso.
    if (descartarColaGuardada(localStorage, eventoId) > 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDescartadas(true);
    }
  }, [eventoId]);

  if (!descartadas) return null;
  return (
    <p role="status" className="mt-2 text-sm text-muted">
      {AVISO_MARCAS_DESCARTADAS}
    </p>
  );
}
