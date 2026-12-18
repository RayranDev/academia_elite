"use client";

import { guardarDatosPagoAction } from "@/actions/pago.actions";
import { useEnvioAccion } from "@/components/ui/useEnvioAccion";
import { MensajeAccion } from "@/components/ui/MensajeAccion";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

/**
 * Lo que las familias ven en su pantalla de Pagos para saber a dónde consignar.
 * Vive en la bandeja de pagos: es donde la escuela piensa en cobrar.
 */
export function DatosPagoForm({ datosPago }: { datosPago: string | null }) {
  const { enviar, pendiente, exito, error, limpiar } = useEnvioAccion(guardarDatosPagoAction);

  return (
    <Card>
      <h2 className="mb-1 text-lg font-bold">Datos de pago para las familias</h2>
      <p className="mb-3 text-sm text-muted">
        Cuenta, Nequi, Daviplata o dónde pagar en efectivo. Las familias lo ven
        antes de reportar un pago.
      </p>
      {!datosPago && (
        <p className="mb-3 text-sm text-alerta">
          Todavía no los publicaste: las familias no saben a dónde pagarte.
        </p>
      )}
      <form onSubmit={enviar} className="space-y-2">
        <textarea
          name="datosPago"
          aria-label="Datos de pago"
          defaultValue={datosPago ?? ""}
          onChange={limpiar}
          rows={4}
          maxLength={500}
          placeholder={"Nequi 300 000 0000\nCuenta de ahorros 000-000000-00\nA nombre de…"}
          className="w-full rounded-lg border border-subtle bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand"
        />
        <Button type="submit" disabled={pendiente}>
          {pendiente ? "Guardando…" : "Guardar datos"}
        </Button>
        <MensajeAccion exito={exito ? "Datos de pago guardados." : null} error={error} />
      </form>
    </Card>
  );
}
