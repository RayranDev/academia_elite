"use client";

import { useCallback, useEffect, useState } from "react";
import { obtenerFichaFisicaAction } from "@/actions/ficha-fisica.actions";
import { FichaFisica } from "@/components/ficha-fisica/FichaFisica";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import type { FichaFisicaDTO } from "@/services/ficha-fisica.service";

/**
 * Estatura, peso y lesiones desde la gestión de la escuela. Igual que la ficha
 * médica, los datos se piden al abrir: la lectura queda auditada.
 */
export function FichaFisicaModal({
  jugadorId,
  nombreCompleto,
  onClose,
}: {
  jugadorId: string;
  nombreCompleto: string;
  onClose: () => void;
}) {
  const [ficha, setFicha] = useState<FichaFisicaDTO | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    const res = await obtenerFichaFisicaAction(jugadorId);
    if (!res.ok) setErrorCarga(res.error);
    else if (res.data) setFicha(res.data);
  }, [jugadorId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargar();
  }, [cargar]);

  return (
    <Modal open onClose={onClose} title={`Físico — ${nombreCompleto}`} className="max-w-lg">
      {errorCarga ? (
        <p className="text-sm text-alerta" role="alert">
          {errorCarga}
        </p>
      ) : !ficha ? (
        <p className="text-sm text-muted">Cargando…</p>
      ) : (
        <FichaFisica ficha={ficha} vista="personal" alCambiar={cargar} />
      )}
      <Button type="button" variant="secondary" className="mt-4 w-full" onClick={onClose}>
        Cerrar
      </Button>
    </Modal>
  );
}
