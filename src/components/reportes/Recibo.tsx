import { Card } from "@/components/ui/Card";
import { formatearMonto } from "@/lib/cobranza";
import { diaAFormatoLatino } from "@/lib/fecha-calendario";
import { formatearRecibo } from "@/lib/reportes";
import { etiquetaMedioPago } from "@/lib/validators/membresia";
import type { ReciboDTO } from "@/services/reportes.service";

export function Recibo({ recibo }: { recibo: ReciboDTO }) {
  return (
    <Card className="mx-auto max-w-xl space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-lg font-bold">{recibo.escuelaNombre}</p>
          <h1 className="text-sm text-muted">Recibo de pago</h1>
        </div>
        <div className="text-right">
          <p className="text-2xl font-black tabular">N.º {formatearRecibo(recibo.numero)}</p>
          <p className="text-sm text-muted">{diaAFormatoLatino(recibo.fechaPago)}</p>
        </div>
      </div>

      {recibo.anulado && (
        <p
          role="alert"
          className="rounded-lg border-2 border-alerta p-2 text-center font-black uppercase text-alerta"
        >
          Anulado{recibo.motivoAnulacion ? `: ${recibo.motivoAnulacion}` : ""}
        </p>
      )}

      <table className="w-full text-left text-sm">
        <tbody>
          {recibo.lineas.map((l, i) => (
            <tr key={i} className="border-b border-subtle/50">
              <td className="py-2 pr-2">
                {l.jugadorNombre} · {l.concepto} {l.periodo}
              </td>
              <td className="whitespace-nowrap py-2 text-right tabular">$ {formatearMonto(l.monto)}</td>
            </tr>
          ))}
          <tr>
            <td className="py-2 font-bold">Total</td>
            <td className="whitespace-nowrap py-2 text-right text-lg font-black tabular">
              $ {formatearMonto(recibo.total)}
            </td>
          </tr>
        </tbody>
      </table>

      <ul className="text-sm text-muted">
        {recibo.medios.map((m, i) => (
          <li key={i}>
            {etiquetaMedioPago(m.medio)}: $ {formatearMonto(m.monto)}
            {m.referencia ? ` · Ref. ${m.referencia}` : ""}
          </li>
        ))}
      </ul>

      <p className="text-xs text-muted">
        Este comprobante soporta el pago recibido. No es una factura.
      </p>
    </Card>
  );
}
