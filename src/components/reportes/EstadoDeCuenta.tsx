import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { formatearMonto } from "@/lib/cobranza";
import { diaAFormatoLatino } from "@/lib/fecha-calendario";
import { formatearRecibo } from "@/lib/reportes";
import { etiquetaEstado, etiquetaMedioPago } from "@/lib/validators/membresia";
import type { EstadoCuentaDTO } from "@/services/reportes.service";

const TONO: Record<string, "pitch" | "oro" | "alerta"> = {
  PAGADA: "pitch",
  PENDIENTE: "oro",
  VENCIDA: "alerta",
};

/** La misma cuenta para la escuela y para la familia; cambia a dónde lleva el recibo. */
export function EstadoDeCuenta({
  cuenta,
  rutaRecibos,
}: {
  cuenta: EstadoCuentaDTO;
  rutaRecibos: "/escuela/recibos" | "/jugador/recibos";
}) {
  return (
    <Card className="p-0">
      <div className="p-4">
        <h3 className="text-lg font-bold">{cuenta.jugadorNombre}</h3>
        <p className="text-sm text-muted">
          Total {formatearMonto(cuenta.facturado)} · Pagado {formatearMonto(cuenta.pagado)} ·{" "}
          <span className="font-semibold text-foreground">
            Saldo {formatearMonto(cuenta.saldo)}
          </span>
          {cuenta.vencido > 0 && (
            <span className="text-alerta"> (vencido {formatearMonto(cuenta.vencido)})</span>
          )}
        </p>
      </div>
      {cuenta.filas.length === 0 ? (
        <p className="p-4 pt-0 text-sm text-muted">Todavía no hay cuotas.</p>
      ) : (
        // Lista y no tabla: en el celular de la familia el recibo tiene que verse
        // sin arrastrar de costado.
        <ul className="divide-y divide-subtle/50 border-t border-subtle">
          {cuenta.filas.map((f) => (
            <li key={f.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
              <div className="min-w-0">
                <p className="font-semibold">
                  {f.concepto} <span className="whitespace-nowrap tabular">{f.periodo}</span>
                </p>
                {f.pagadaEl && (
                  <p className="text-xs text-muted">
                    Pagada el {diaAFormatoLatino(f.pagadaEl)}
                    {f.medio
                      ? ` · ${f.medio.split(" + ").map(etiquetaMedioPago).join(" + ")}`
                      : ""}
                  </p>
                )}
                {f.enRevision && <p className="text-xs text-muted">Pago en revisión</p>}
                {f.recibo && (
                  <Link
                    href={`${rutaRecibos}/${f.recibo.pagoId}`}
                    className="inline-block py-1 text-xs font-semibold text-brand underline"
                  >
                    Recibo N.º {formatearRecibo(f.recibo.numero)}
                  </Link>
                )}
              </div>
              <div className="shrink-0 space-y-1 text-right">
                <p className="font-semibold tabular">
                  {f.neto == null ? "Sin monto" : formatearMonto(f.neto)}
                </p>
                <Badge tono={TONO[f.estado] ?? "oro"}>{etiquetaEstado(f.estado)}</Badge>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
