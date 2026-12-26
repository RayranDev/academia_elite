import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { buttonVariants } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { Asunto } from "@/lib/panel-plataforma";
import { plural } from "@/lib/plural";
import { DIAS_META } from "@/lib/primeros-pasos";

const TEXTOS: Record<
  Asunto,
  { titulo: (n: number) => string; detalle: string; accion: string; href: string }
> = {
  LEAD_NUEVO: {
    titulo: (n) => plural(n, "escuela pidió información", "escuelas pidieron información"),
    detalle: "Sin contactar todavía.",
    accion: "Contactar",
    href: "/admin/leads?estado=NUEVO",
  },
  LEAD_PAGO: {
    titulo: (n) => plural(n, "escuela está por pagar", "escuelas están por pagar"),
    detalle: "Confirma el pago y crea la cuenta.",
    accion: "Revisar pago",
    href: "/admin/leads?estado=PENDIENTE_PAGO",
  },
  LEAD_RECONTACTAR: {
    titulo: (n) => plural(n, "lead por recontactar", "leads por recontactar"),
    detalle: "Quedó una conversación por retomar.",
    accion: "Recontactar",
    href: "/admin/leads?estado=RECONTACTAR",
  },
  ESCUELA_TRABADA: {
    titulo: (n) =>
      plural(n, "escuela nueva no terminó de arrancar", "escuelas nuevas no terminaron de arrancar"),
    detalle: `Pasaron los ${DIAS_META} días. Más abajo está el paso que les falta.`,
    accion: "Ver escuelas",
    href: "/admin/escuelas",
  },
};

/** Lo primero del inicio del súper admin: qué espera una acción suya. */
export function PorAtender({ asuntos }: { asuntos: { asunto: Asunto; cantidad: number }[] }) {
  return (
    <section aria-labelledby="titulo-por-atender" className="space-y-3">
      <h2 id="titulo-por-atender" className="text-lg font-bold">
        Por atender
      </h2>
      {asuntos.length === 0 ? (
        <Card className="flex items-center gap-2 p-4 text-sm text-muted">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-pitch" aria-hidden />
          <p>Nada pendiente: ningún lead ni escuela nueva espera por ti.</p>
        </Card>
      ) : (
        <Card className="p-0">
          <ul className="divide-y divide-subtle">
            {asuntos.map(({ asunto, cantidad }, i) => {
              const { titulo, detalle, accion, href } = TEXTOS[asunto];
              return (
                <li key={asunto} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
                  <span className="w-10 text-3xl font-black tabular">{cantidad}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{titulo(cantidad)}</p>
                    <p className="text-sm text-muted">{detalle}</p>
                  </div>
                  {/* Un solo botón fuerte: el de lo más urgente. */}
                  <Link
                    href={href}
                    className={buttonVariants({
                      variant: i === 0 ? "primary" : "secondary",
                      className: "w-full sm:w-36",
                    })}
                  >
                    {accion}
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </section>
  );
}
