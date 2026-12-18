import { Card } from "@/components/ui/Card";
import { formatearMonto } from "@/lib/cobranza";
import { diaAFormatoLatino } from "@/lib/fecha-calendario";
import { etiquetaMedioPago } from "@/lib/validators/membresia";
import type { LibroCaja } from "@/lib/reportes";

const medioDe = (medio: string | null) =>
  medio ? medio.split(" + ").map(etiquetaMedioPago).join(" + ") : "Sin medio";

export function LibroDeCaja({ libro }: { libro: LibroCaja }) {
  if (libro.movimientos.length === 0) {
    return (
      <Card>
        <p className="text-sm text-muted">Este mes no hay dinero registrado, ni entradas ni salidas.</p>
      </Card>
    );
  }

  const resumen = [
    ["Entradas", libro.entradas],
    ["Salidas", libro.salidas],
    ["Saldo del mes", libro.saldo],
  ] as const;

  return (
    <div className="hoja-ancha space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        {resumen.map(([titulo, valor]) => (
          <Card key={titulo}>
            <p className="text-3xl font-black tabular">{formatearMonto(valor)}</p>
            <p className="mt-1 text-sm text-muted">{titulo}</p>
          </Card>
        ))}
      </div>

      <Card className="overflow-x-auto p-0">
        <h2 className="p-4 text-lg font-bold">Por medio de pago</h2>
        <table className="w-full text-left text-sm">
          <thead className="border-b border-subtle text-xs uppercase text-muted">
            <tr>
              <th className="px-4 py-2">Medio</th>
              <th className="px-4 py-2 text-right">Entradas</th>
              <th className="px-4 py-2 text-right">Salidas</th>
              <th className="px-4 py-2 text-right">Saldo</th>
            </tr>
          </thead>
          <tbody>
            {libro.porMedio.map((t) => (
              <tr key={t.medio ?? "sin"} className="border-b border-subtle/50">
                <td className="px-4 py-2">{medioDe(t.medio)}</td>
                <td className="px-4 py-2 text-right tabular">{formatearMonto(t.entradas)}</td>
                <td className="px-4 py-2 text-right tabular">{formatearMonto(t.salidas)}</td>
                <td className="px-4 py-2 text-right tabular">{formatearMonto(t.saldo)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card className="overflow-x-auto p-0">
        <h2 className="p-4 text-lg font-bold">Movimientos</h2>
        <table className="w-full text-left text-sm">
          <thead className="border-b border-subtle text-xs uppercase text-muted">
            <tr>
              <th className="px-4 py-2">Fecha</th>
              <th className="px-4 py-2">Detalle</th>
              <th className="px-4 py-2">Medio</th>
              <th className="px-4 py-2 text-right">Entrada</th>
              <th className="px-4 py-2 text-right">Salida</th>
              <th className="px-4 py-2 text-right">Saldo</th>
            </tr>
          </thead>
          <tbody>
            {libro.movimientos.map((m) => (
              <tr key={m.id} className="border-b border-subtle/50">
                <td className="whitespace-nowrap px-4 py-2 tabular">
                  {diaAFormatoLatino(m.fecha)}
                </td>
                <td className="px-4 py-2">{m.detalle}</td>
                <td className="px-4 py-2 text-muted">
                  {medioDe(m.medio)}
                  {m.referencia ? ` · ${m.referencia}` : ""}
                </td>
                <td className="px-4 py-2 text-right tabular text-pitch">
                  {m.tipo === "INGRESO" ? formatearMonto(m.monto) : ""}
                </td>
                <td className="px-4 py-2 text-right tabular text-alerta">
                  {m.tipo === "EGRESO" ? formatearMonto(m.monto) : ""}
                </td>
                <td className="px-4 py-2 text-right tabular">{formatearMonto(m.saldo)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
