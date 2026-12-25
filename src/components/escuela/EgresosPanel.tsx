"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  registrarEgresoAction,
  eliminarEgresoAction,
} from "@/actions/egreso.actions";
import {
  CONCEPTOS_EGRESO,
  etiquetaConceptoEgreso,
} from "@/lib/validators/egreso";
import { MEDIOS_PAGO, etiquetaMedioPago } from "@/lib/validators/membresia";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { useConfirmacion } from "@/components/ui/useConfirmacion";
import { FechaCalendario } from "@/components/ui/FechaCalendario";
import { MensajeAccion } from "@/components/ui/MensajeAccion";
import { useEnvioAccion } from "@/components/ui/useEnvioAccion";
import { formatearMonto } from "@/lib/cobranza";
import type { EgresoDTO, ResumenCajaDTO } from "@/services/egreso.service";

const input =
  "w-full rounded-lg border border-subtle bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand";

export function EgresosPanel({
  egresos,
  resumen,
}: {
  egresos: EgresoDTO[];
  resumen: ResumenCajaDTO;
}) {
  const router = useRouter();
  // El resultado de borrar vive aquí: la fila que lo pidió desaparece.
  const [borrado, setBorrado] = useState<ResultadoBorrado | null>(null);
  const { enviar, pendiente, exito, error, limpiar } = useEnvioAccion(
    (fd) => registrarEgresoAction(undefined, fd),
    {
      alExito: (_data, form) => {
        setBorrado(null);
        form.reset();
        router.refresh();
      },
    },
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <div className="text-3xl font-black tabular">
            {formatearMonto(resumen.ingresos)}
          </div>
          <div className="mt-1 text-sm text-muted">Ingresos del mes</div>
        </Card>
        <Card>
          <div className="text-3xl font-black tabular">
            {formatearMonto(resumen.egresos)}
          </div>
          <div className="mt-1 text-sm text-muted">Egresos del mes</div>
        </Card>
        <Card className={resumen.neto < 0 ? "border-alerta/50" : ""}>
          <div
            className={`text-3xl font-black tabular ${resumen.neto < 0 ? "text-alerta" : ""}`}
          >
            {formatearMonto(resumen.neto)}
          </div>
          <div className="mt-1 text-sm text-muted">Caja neta del mes</div>
        </Card>
      </div>

      <Card>
        <h2 className="mb-3 text-lg font-bold">Registrar egreso</h2>
        <form onSubmit={enviar} onChange={limpiar} className="grid gap-3 sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs text-muted" htmlFor="concepto-egreso">
              Concepto
            </label>
            <select
              id="concepto-egreso"
              name="concepto"
              defaultValue={CONCEPTOS_EGRESO[0]}
              className={input}
            >
              {CONCEPTOS_EGRESO.map((c) => (
                <option key={c} value={c}>{etiquetaConceptoEgreso(c)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted" htmlFor="monto-egreso">
              Monto
            </label>
            <input
              id="monto-egreso"
              name="monto"
              type="number"
              min={0.01}
              step="any"
              required
              className={input}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted" htmlFor="fecha-egreso">
              Fecha
            </label>
            <input
              id="fecha-egreso"
              name="fecha"
              type="date"
              required
              className={input}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted" htmlFor="medio-egreso">
              Medio de pago (opcional)
            </label>
            <select id="medio-egreso" name="medioPago" defaultValue="" className={input}>
              <option value="">—</option>
              {MEDIOS_PAGO.map((m) => (
                <option key={m} value={m}>{etiquetaMedioPago(m)}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs text-muted" htmlFor="descripcion-egreso">
              Descripción (opcional)
            </label>
            <textarea
              id="descripcion-egreso"
              name="descripcion"
              rows={1}
              maxLength={200}
              className={input}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted" htmlFor="referencia-egreso">
              Referencia (opcional)
            </label>
            <input
              id="referencia-egreso"
              name="referenciaPago"
              maxLength={60}
              className={input}
            />
          </div>
          <div className="flex items-end">
            <Button type="submit" disabled={pendiente} className="w-full">
              {pendiente ? "Guardando…" : "Guardar egreso"}
            </Button>
          </div>
        </form>
        <MensajeAccion exito={exito ? "Egreso guardado." : null} error={error} className="mt-2" />
      </Card>

      <Card className="p-0">
        <div className="flex items-center justify-between p-4">
          <h2 className="text-lg font-bold">Egresos</h2>
        </div>
        <MensajeAccion
          exito={borrado?.exito}
          error={borrado?.error}
          reservarAltura={false}
          className="px-4 pb-2"
        />
        {egresos.length === 0 ? (
          <p className="p-4 pt-0 text-sm text-muted">Sin egresos registrados.</p>
        ) : (
          <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-subtle text-xs uppercase text-muted">
              <tr>
                <th className="px-2 py-2 sm:px-4">Fecha</th>
                <th className="px-2 py-2 sm:px-4">Concepto</th>
                <th className="px-2 py-2 sm:px-4">Monto</th>
                <th className="hidden px-4 py-2 sm:table-cell">Descripción</th>
                <th className="hidden px-4 py-2 sm:table-cell">Pago</th>
                <th className="px-2 py-2 sm:px-4" />
              </tr>
            </thead>
            <tbody>
              {egresos.map((e) => (
                <FilaEgreso
                  key={e.id}
                  egreso={e}
                  alBorrar={(resultado) => {
                    limpiar();
                    setBorrado(resultado);
                  }}
                />
              ))}
            </tbody>
          </table>
          </div>
        )}
      </Card>
    </div>
  );
}

type ResultadoBorrado = { exito?: string; error?: string };

function FilaEgreso({
  egreso,
  alBorrar,
}: {
  egreso: EgresoDTO;
  alBorrar: (resultado: ResultadoBorrado | null) => void;
}) {
  const router = useRouter();
  const { confirmar, dialogo } = useConfirmacion();
  const [pending, startTransition] = useTransition();

  async function eliminar() {
    const acepta = await confirmar({
      titulo: "¿Eliminar este egreso?",
      detalle: `${etiquetaConceptoEgreso(egreso.concepto)}: ${formatearMonto(egreso.monto)}. No se puede deshacer.`,
      confirmar: "Eliminar",
    });
    if (!acepta) return;
    const fd = new FormData();
    fd.set("id", egreso.id);
    alBorrar(null);
    startTransition(async () => {
      const res = await eliminarEgresoAction(undefined, fd);
      if (res.ok) {
        alBorrar({ exito: "Egreso eliminado." });
        router.refresh();
      } else {
        alBorrar({ error: res.error });
      }
    });
  }

  return (
    <tr className="border-b border-subtle/50">
      <td className="whitespace-nowrap px-2 py-2 tabular sm:px-4">
        <FechaCalendario iso={egreso.fecha} formato="d MMM yyyy" />
      </td>
      <td className="px-2 py-2 text-muted sm:px-4">
        {etiquetaConceptoEgreso(egreso.concepto)}
        {egreso.descripcion && (
          <span className="block text-xs sm:hidden">{egreso.descripcion}</span>
        )}
        {egreso.medioPago && (
          <span className="block text-xs sm:hidden">
            {etiquetaMedioPago(egreso.medioPago)}
            {egreso.referenciaPago && ` #${egreso.referenciaPago}`}
          </span>
        )}
      </td>
      <td className="px-2 py-2 tabular sm:px-4">{formatearMonto(egreso.monto)}</td>
      <td className="hidden px-4 py-2 text-muted sm:table-cell">{egreso.descripcion ?? "—"}</td>
      <td className="hidden px-4 py-2 text-xs text-muted sm:table-cell">
        {egreso.medioPago ? (
          <>
            {etiquetaMedioPago(egreso.medioPago)}
            {egreso.referenciaPago && (
              <span className="ml-1 opacity-70">#{egreso.referenciaPago}</span>
            )}
          </>
        ) : (
          "—"
        )}
      </td>
      <td className="px-2 py-2 text-right sm:px-4">
        {dialogo}
        <Button
          type="button"
          variant="danger"
          size="sm"
          disabled={pending}
          onClick={eliminar}
        >
          {pending ? "…" : "Eliminar"}
        </Button>
      </td>
    </tr>
  );
}
