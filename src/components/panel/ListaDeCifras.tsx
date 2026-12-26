import Link from "next/link";
import { cn } from "@/lib/cn";

export interface Cifra {
  titulo: string;
  valor: number | string;
  detalle?: string;
  href?: string;
  alerta?: boolean;
}

/** Cifras de apoyo al costado de un gráfico: una por renglón, con la lista que las explica. */
export function ListaDeCifras({ cifras }: { cifras: Cifra[] }) {
  return (
    <dl className="divide-y divide-subtle self-center border-t border-subtle lg:border-l lg:border-t-0 lg:pl-8">
      {cifras.map((c) => (
        <div key={c.titulo} className="flex items-center justify-between gap-4 py-3">
          <dt className="min-w-0 text-sm">
            {c.href ? (
              <Link href={c.href} className="font-semibold text-pitch hover:underline">
                {c.titulo} →
              </Link>
            ) : (
              <span className="font-semibold">{c.titulo}</span>
            )}
            {c.detalle && <span className="block text-xs text-muted">{c.detalle}</span>}
          </dt>
          <dd className={cn("shrink-0 text-2xl font-black tabular", c.alerta && "text-alerta")}>
            {c.valor}
          </dd>
        </div>
      ))}
    </dl>
  );
}
