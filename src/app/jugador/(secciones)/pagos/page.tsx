import { requireAuthContext } from "@/lib/auth/session";
import Link from "next/link";
import { listarCuotasReportables, leerDatosPagoEscuela, listarMisPagos } from "@/services/pago.service";
import { Card } from "@/components/ui/Card";
import { estadosDeCuentaFamilia } from "@/services/reportes.service";
import { EstadoDeCuenta } from "@/components/reportes/EstadoDeCuenta";
import { ReportarPagoForm } from "@/components/jugador/ReportarPagoForm";
import { HistorialPagos } from "@/components/jugador/HistorialPagos";

export const metadata = { title: "Pagos" };

/**
 * Estado de cuenta y reporte de pagos. Accesible incluso con el acceso
 * bloqueado por mora (permitirBloqueado, igual que /jugador/mensajes): es
 * justamente la vía para salir del bloqueo, así que tiene que quedar
 * disponible para quien más la necesita.
 */
export default async function PagosPage() {
  const ctx = await requireAuthContext({ permitirBloqueado: true });
  const [cuotas, pagos, datosPago, cuentas] = await Promise.all([
    listarCuotasReportables(ctx),
    listarMisPagos(ctx),
    leerDatosPagoEscuela(ctx),
    estadosDeCuentaFamilia(ctx),
  ]);

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-display italic uppercase">Pagos</h1>
      <p className="max-w-2xl text-sm text-muted">
        Aquí ves lo que debes y puedes reportar lo que pagaste. Un pago reportado
        queda <strong>en revisión</strong> hasta que la escuela lo confirme —
        mientras tanto, la cuota sigue como estaba.
      </p>
      <Card>
        <h2 className="mb-2 text-lg font-bold">Cómo pagarle a la escuela</h2>
        {datosPago ? (
          <p className="whitespace-pre-line break-words text-sm">{datosPago}</p>
        ) : (
          <p className="text-sm text-muted">
            La escuela todavía no publicó sus datos de pago.{" "}
            <Link href="/jugador/mensajes" className="font-semibold text-brand underline">
              Pregúntalos por Mensajes
            </Link>
            .
          </p>
        )}
      </Card>
      <ReportarPagoForm cuotas={cuotas} />
      <HistorialPagos pagos={pagos} />
      {cuentas.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-black italic uppercase">Estado de cuenta</h2>
          <p className="text-sm text-muted">
            Todas las cuotas, también las que cobró la escuela, con su recibo.
            {cuentas.length > 1 && " Los pagos son de la cuenta: aquí ves a todos tus jugadores, uno debajo de otro."}
          </p>
          {cuentas.map((c) => (
            <EstadoDeCuenta key={c.jugadorId} cuenta={c} rutaRecibos="/jugador/recibos" />
          ))}
        </section>
      )}
    </div>
  );
}
