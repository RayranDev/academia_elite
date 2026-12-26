import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { buttonVariants } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

export interface FilaPorAtender {
  clave: string;
  cantidad: number;
  titulo: string;
  detalle: string;
  accion: string;
  href: string;
}

/** Lo primero de un inicio: qué espera una acción de quien entra, de más a menos urgente. */
export function PorAtender({ filas, vacio }: { filas: FilaPorAtender[]; vacio: string }) {
  return (
    <section aria-labelledby="titulo-por-atender" className="space-y-3">
      <h2 id="titulo-por-atender" className="text-lg font-bold">
        Por atender
      </h2>
      {filas.length === 0 ? (
        <Card className="flex items-center gap-2 p-4 text-sm text-muted">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-pitch" aria-hidden />
          <p>{vacio}</p>
        </Card>
      ) : (
        <Card className="p-0">
          <ul className="divide-y divide-subtle">
            {filas.map((f, i) => (
              <li key={f.clave} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
                <span className="min-w-10 text-3xl font-black tabular">{f.cantidad}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{f.titulo}</p>
                  <p className="text-sm text-muted">{f.detalle}</p>
                </div>
                {/* Un solo botón fuerte: el de lo más urgente. */}
                <Link
                  href={f.href}
                  className={buttonVariants({
                    variant: i === 0 ? "primary" : "secondary",
                    className: "w-full sm:w-36",
                  })}
                >
                  {f.accion}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </section>
  );
}
