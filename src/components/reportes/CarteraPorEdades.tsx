import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { formatearMonto } from "@/lib/cobranza";
import { TRAMOS_ANTIGUEDAD } from "@/lib/reportes";
import type { CarteraDTO } from "@/services/reportes.service";

/** `tel:` solo admite dígitos y el `+`: el teléfono se guarda como lo escribieron. */
const marcable = (telefono: string) => telefono.replace(/[^\d+]/g, "");

export function CarteraPorEdades({ cartera }: { cartera: CarteraDTO }) {
  if (cartera.filas.length === 0) {
    return (
      <Card>
        <p className="text-sm text-muted">Nadie le debe nada a la escuela hoy.</p>
      </Card>
    );
  }

  const resumen: [string, number][] = [
    ["Por vencer", cartera.porVencer],
    ...TRAMOS_ANTIGUEDAD.map((t, i): [string, number] => [t, cartera.tramos[i]]),
    ["Total vencido", cartera.vencido],
  ];

  return (
    <div className="hoja-ancha space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {resumen.map(([titulo, valor]) => (
          <Card key={titulo} className="p-4">
            <p className="text-2xl font-black tabular">{formatearMonto(valor)}</p>
            <p className="mt-1 text-xs text-muted">{titulo}</p>
          </Card>
        ))}
      </div>

      <Card className="overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-subtle text-xs uppercase text-muted">
            <tr>
              <th className="px-3 py-2">Jugador</th>
              <th className="px-3 py-2">Contacto</th>
              <th className="px-3 py-2 text-right">Por vencer</th>
              {TRAMOS_ANTIGUEDAD.map((t) => (
                <th key={t} className="px-3 py-2 text-right">
                  {t}
                </th>
              ))}
              <th className="px-3 py-2 text-right">Vencido</th>
            </tr>
          </thead>
          <tbody>
            {cartera.filas.map((f) => (
              <tr key={f.jugadorId} className="border-b border-subtle/50 align-top">
                <td className="px-3 py-2">
                  <p className="font-semibold">{f.jugadorNombre}</p>
                  <p className="text-xs text-muted">{f.categoriaNombre}</p>
                  {f.bloqueado && <Badge tono="alerta">Bloqueado</Badge>}
                  {f.enRevision > 0 && (
                    <p className="text-xs text-pitch">
                      {formatearMonto(f.enRevision)} en revisión: revisa el pago antes de llamar
                    </p>
                  )}
                  {f.cuotasSinMonto > 0 && (
                    <p className="text-xs text-alerta">{f.cuotasSinMonto} cuota(s) sin monto</p>
                  )}
                </td>
                <td className="px-3 py-2 text-xs">
                  {f.acudiente && <p>{f.acudiente}</p>}
                  {f.telefono ? (
                    <a
                      href={`tel:${marcable(f.telefono)}`}
                      className="font-semibold text-brand underline"
                    >
                      {f.telefono}
                    </a>
                  ) : (
                    <p className="text-muted">Sin teléfono</p>
                  )}
                  {f.email && <p className="text-muted">{f.email}</p>}
                </td>
                <td className="px-3 py-2 text-right tabular text-muted">
                  {f.porVencer ? formatearMonto(f.porVencer) : "—"}
                </td>
                {f.tramos.map((valor, i) => (
                  <td key={TRAMOS_ANTIGUEDAD[i]} className="px-3 py-2 text-right tabular">
                    {valor ? formatearMonto(valor) : "—"}
                  </td>
                ))}
                <td className="px-3 py-2 text-right font-bold tabular">
                  {formatearMonto(f.vencido)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
