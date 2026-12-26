import Link from "next/link";
import { ListaDeCifras, type Cifra } from "@/components/panel/ListaDeCifras";
import { Card } from "@/components/ui/Card";
import { FechaCalendario } from "@/components/ui/FechaCalendario";
import { formatearMonto } from "@/lib/cobranza";
import { plural } from "@/lib/plural";
import type { ResumenCajaDTO } from "@/services/egreso.service";
import type { ResumenCobranzaDTO } from "@/services/membresia.service";

/** La plata del mes en curso: cuánto se cobró, cuánto falta y qué quedó en caja. */
export function CobranzaResumen({
  cobranza,
  caja,
}: {
  cobranza: ResumenCobranzaDTO;
  caja: ResumenCajaDTO;
}) {
  const { cuotasDelMes, montoVencido, morosos, familiasBloqueadas } = cobranza;
  const { pagadas, total } = cuotasDelMes;
  const cifras: Cifra[] = [
    { titulo: "Ingresos por cuotas", valor: formatearMonto(caja.ingresos) },
    { titulo: "Egresos", valor: formatearMonto(caja.egresos), href: "/escuela/egresos" },
    {
      titulo: "Caja del mes",
      valor: formatearMonto(caja.neto),
      detalle: "ingresos menos egresos",
      alerta: caja.neto < 0,
    },
  ];
  // La deuda de los activos ya está en «Por atender»: acá va el total solo si suma algo más.
  if (montoVencido > morosos.monto) {
    cifras.push({
      titulo: "Deuda de meses anteriores",
      valor: formatearMonto(montoVencido),
      detalle: "incluye a jugadores que ya no están activos",
      href: "/escuela/membresias?estado=VENCIDA",
    });
  }
  if (familiasBloqueadas > 0) {
    cifras.push({
      titulo: "Familias con el acceso bloqueado",
      valor: familiasBloqueadas,
      href: "/escuela/jugadores?bloqueado=1",
    });
  }

  return (
    <section aria-labelledby="titulo-cobranza" className="space-y-3">
      <h2 id="titulo-cobranza" className="text-lg font-bold">
        Cobranza de <FechaCalendario iso={`${cobranza.periodo}-01`} formato="MMMM" />
      </h2>
      <Card className="grid gap-8 lg:grid-cols-[3fr_2fr]">
        <div className="min-w-0 self-center">
          {total === 0 ? (
            <p className="text-sm text-muted">Este mes todavía no tiene cuotas generadas.</p>
          ) : (
            <>
              <p className="flex flex-wrap items-baseline gap-x-2">
                <span className="text-4xl font-black tabular">
                  {pagadas} de {total}
                </span>
                <span className="font-semibold">
                  {plural(total, "cuota pagada", "cuotas pagadas")}
                </span>
              </p>
              <div aria-hidden className="mt-4 h-3 overflow-hidden rounded-full bg-subtle">
                <div
                  className="h-full rounded-full bg-pitch"
                  style={{ width: `${(pagadas / total) * 100}%` }}
                />
              </div>
              <p className="mt-3 text-sm text-muted">
                {pagadas === total ? (
                  "Todo el mes está cobrado."
                ) : (
                  <>
                    {plural(total - pagadas, "Falta", "Faltan")} {total - pagadas}.{" "}
                    <Link
                      href={`/escuela/membresias?periodo=${cobranza.periodo}&estado=PENDIENTE`}
                      className="font-semibold text-pitch hover:underline"
                    >
                      Ver cuáles →
                    </Link>
                  </>
                )}
              </p>
            </>
          )}
        </div>
        <ListaDeCifras cifras={cifras} />
      </Card>
    </section>
  );
}
