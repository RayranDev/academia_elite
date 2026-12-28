import { requireAuthContext } from "@/lib/auth/session";
import { leerDatosPagoEscuela, listarPagosEscuela } from "@/services/pago.service";
import { listarJugadoresParaSelector } from "@/services/gestion-jugadores.service";
import { ESTADOS_PAGO } from "@/lib/validators/pago";
import { BandejaPagos } from "@/components/escuela/BandejaPagos";
import { DatosPagoForm } from "@/components/escuela/DatosPagoForm";
import { RegistrarPagoEscuelaForm } from "@/components/escuela/RegistrarPagoEscuelaForm";
import { enteroPositivo, opcionValida } from "@/lib/parametros-url";

export const metadata = { title: "Pagos" };

/**
 * Bandeja de validación de pagos. `REPORTADO` es la cola de trabajo real de la
 * escuela; el resto de las pestañas son historial de lo ya resuelto.
 */
export default async function PagosPage({
  searchParams,
}: {
  // Next 16: las APIs de request son asíncronas (AGENTS.md §2).
  searchParams: Promise<{ estado?: string; page?: string }>;
}) {
  const ctx = await requireAuthContext();
  const { estado: estadoParam, page: pageStr } = await searchParams;
  const estado = opcionValida(estadoParam, ESTADOS_PAGO);
  const page = enteroPositivo(pageStr);

  const [pagos, jugadoresRes, datosPago] = await Promise.all([
    listarPagosEscuela(ctx, { estado, pagina: page, limit: 20 }),
    listarJugadoresParaSelector(ctx),
    leerDatosPagoEscuela(ctx),
  ]);

  const jugadores = jugadoresRes.map((j) => ({
    id: j.id,
    nombre: `${j.apellido}, ${j.nombre}`,
  }));

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-display italic uppercase">Pagos</h1>
      <p className="max-w-2xl text-sm text-muted">
        Los pagos que las familias reportan quedan aquí <strong>en revisión</strong>{" "}
        hasta que los apruebes o rechaces. Lo que cobras directo (efectivo en la
        cancha) lo registras tú aquí y queda aprobado al instante.
      </p>

      <DatosPagoForm datosPago={datosPago} />
      <RegistrarPagoEscuelaForm jugadores={jugadores} />
      <BandejaPagos pagos={pagos} estadoActual={estado} />
    </div>
  );
}
