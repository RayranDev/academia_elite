import { requireAuthContext } from "@/lib/auth/session";
import { obtenerResumenPlantel } from "@/services/dashboard-escuela.service";
import { obtenerResumenCobranza } from "@/services/membresia.service";
import { obtenerResumenCaja } from "@/services/egreso.service";
import { contarAptosMedicosVencidosEscuela } from "@/services/gestion-jugadores.service";
import { contarPagosPorRevisar } from "@/services/pago.service";
import { contarVinculosPorConfirmar } from "@/services/vinculo.service";
import { obtenerPrimerosPasos } from "@/services/primeros-pasos.service";
import { CobranzaResumen } from "@/components/escuela/CobranzaResumen";
import { PlantelResumen } from "@/components/escuela/PlantelResumen";
import { PorAtenderEscuela } from "@/components/escuela/PorAtenderEscuela";
import { PrimerosPasos } from "@/components/escuela/PrimerosPasos";
import { asuntosDeEscuela } from "@/lib/panel-escuela";

export const metadata = { title: "Resumen" };

// Inicio de la escuela, en el orden en que se decide: qué espera una acción de la
// dirección, si los jugadores vienen y cómo va la plata del mes.
export default async function EscuelaResumenPage() {
  const ctx = await requireAuthContext();
  const [plantel, cobranza, caja, aptosVencidos, pagos, vinculos, pasos] = await Promise.all([
    obtenerResumenPlantel(ctx),
    obtenerResumenCobranza(ctx),
    obtenerResumenCaja(ctx),
    contarAptosMedicosVencidosEscuela(ctx),
    contarPagosPorRevisar(ctx),
    contarVinculosPorConfirmar(ctx),
    obtenerPrimerosPasos(ctx),
  ]);

  // Con la escuela vacía, los tableros en cero solo tapan el próximo paso.
  const hayJugadores = plantel.inscritos.total > 0;
  const hayCaja = hayJugadores || caja.egresos > 0 || caja.ingresos > 0;
  const asuntos = asuntosDeEscuela({
    PAGO_POR_REVISAR: pagos,
    VINCULO_POR_CONFIRMAR: vinculos,
    SOLICITUD_SIN_APROBAR: plantel.inscritos.pendientes,
    CUOTAS_SIN_GENERAR: cobranza.faltaGenerar ? 1 : 0,
    EN_MORA: cobranza.morosos.jugadores,
    // La guía de primeros pasos ya pide la primera evaluación: no se dice dos veces.
    SIN_CARTA: pasos && !pasos.EVALUACION ? 0 : plantel.sinCarta,
    EVALUACION_VENCIDA: plantel.evaluacionesVencidas,
    APTO_VENCIDO: aptosVencidos,
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h1 className="text-3xl font-display italic uppercase">Resumen</h1>
        {plantel.codigoRef && (
          <p className="flex items-center gap-3 text-sm text-muted">
            Código para las familias
            <span className="select-all whitespace-nowrap rounded-lg border border-subtle bg-surface px-3 py-1.5 font-mono text-lg font-black tracking-widest text-brand">
              {plantel.codigoRef}
            </span>
          </p>
        )}
      </div>

      {pasos && <PrimerosPasos hechos={pasos} />}
      {(asuntos.length > 0 || !pasos) && (
        <PorAtenderEscuela asuntos={asuntos} montoEnMora={cobranza.morosos.monto} />
      )}
      {hayJugadores && <PlantelResumen plantel={plantel} />}
      {hayCaja && <CobranzaResumen cobranza={cobranza} caja={caja} />}
    </div>
  );
}
