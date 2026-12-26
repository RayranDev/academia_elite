import Link from "next/link";
import { LABEL_ESTADO_LEAD } from "@/components/admin/EstadoLeadBadge";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/cn";
import { ESTADOS_LEAD, type EstadoLead } from "@/types";

const CERRADOS: EstadoLead[] = ["CONVERTIDO", "DESCARTADO", "NO_INTERESADO"];
const ABIERTOS = ESTADOS_LEAD.filter((e) => !CERRADOS.includes(e));

/** Leads en conversación por etapa y, aparte, cómo terminaron los demás. */
export function EmbudoLeads({ porEstado }: { porEstado: Record<EstadoLead, number> }) {
  const abiertos = ABIERTOS.reduce((total, e) => total + porEstado[e], 0);
  const maximo = Math.max(1, ...ABIERTOS.map((e) => porEstado[e]));
  return (
    <Card className="flex flex-col p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-bold">Leads en conversación</h2>
        <span className="text-2xl font-black tabular">{abiertos}</span>
      </div>
      <ul className="-mx-2 mt-3 flex-1">
        {ABIERTOS.map((e) => {
          const cantidad = porEstado[e];
          return (
            <li key={e}>
              <Link
                href={`/admin/leads?estado=${e}`}
                className="flex min-h-11 items-center gap-3 rounded-lg px-2 text-sm hover:bg-surface-2 lg:min-h-9"
              >
                <span className={cn("w-36 shrink-0", cantidad > 0 ? "font-semibold" : "text-muted")}>
                  {LABEL_ESTADO_LEAD[e]}
                </span>
                <span aria-hidden className="flex-1">
                  <span
                    className="block h-2 rounded-r bg-pitch"
                    style={{ width: `${(cantidad / maximo) * 100}%` }}
                  />
                </span>
                <span className={cn("w-8 text-right tabular", cantidad > 0 ? "font-bold" : "text-muted")}>
                  {cantidad}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <dl className="mt-3 grid grid-cols-3 gap-3 border-t border-subtle pt-3">
        {CERRADOS.map((e) => (
          <div key={e}>
            <dt className="text-xs text-muted">{LABEL_ESTADO_LEAD[e]}</dt>
            <dd className="font-bold tabular">{porEstado[e]}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
