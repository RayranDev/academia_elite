import { FechaCalendario } from "@/components/ui/FechaCalendario";
import { cn } from "@/lib/cn";

export interface PuntoSemanal {
  desde: string;
  /** null: esa semana no hay dato, que no es lo mismo que cero. */
  valor: number | null;
}

/**
 * Barras por semana. Cada una lleva su número: en el celular no hay cursor que lo
 * muestre. La mitad anterior va en tono suave porque es contra la que se compara.
 */
export function GraficoSemanas({
  titulo,
  columna,
  semanas,
  maximo,
  unidad = "",
}: {
  titulo: string;
  columna: string;
  semanas: PuntoSemanal[];
  /** Tope de la escala; si falta, el valor más alto. */
  maximo?: number;
  unidad?: string;
}) {
  const tope = maximo ?? Math.max(1, ...semanas.map((s) => s.valor ?? 0));
  const mitad = semanas.length / 2;
  const texto = (valor: number | null) => (valor === null ? "—" : `${valor}${unidad}`);
  return (
    <figure>
      <div aria-hidden className="flex">
        {semanas.map((s, i) => (
          <div key={s.desde} className="min-w-0 flex-1 text-center">
            <div className="flex h-28 flex-col items-center justify-end border-b border-subtle">
              <span
                className={cn(
                  "mb-1 text-xs tabular",
                  i === semanas.length - 1 ? "font-bold" : "text-muted",
                )}
              >
                {texto(s.valor)}
              </span>
              <span
                className={cn("w-6 rounded-t", i < mitad ? "bg-pitch/40" : "bg-pitch")}
                style={{ height: `${((s.valor ?? 0) / tope) * 75}%` }}
              />
            </div>
            <span
              className={cn(
                "mt-1 whitespace-nowrap text-xs text-muted",
                // En pantallas angostas las ocho fechas no entran: se muestra una de cada dos.
                i % 2 === 0 && "invisible sm:visible",
              )}
            >
              <FechaCalendario iso={s.desde} formato="d MMM" />
            </span>
          </div>
        ))}
      </div>
      <figcaption className="mt-3 text-xs text-muted">
        {titulo}, según el día en que empieza. En tono suave, las 4 semanas anteriores.
      </figcaption>
      <table className="sr-only">
        <caption>{titulo}</caption>
        <thead>
          <tr>
            <th scope="col">Semana desde</th>
            <th scope="col">{columna}</th>
          </tr>
        </thead>
        <tbody>
          {semanas.map((s) => (
            <tr key={s.desde}>
              <th scope="row">
                <FechaCalendario iso={s.desde} />
              </th>
              <td>{s.valor === null ? "Sin datos" : texto(s.valor)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
