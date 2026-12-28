import Link from "next/link";
import { requireAuthContext } from "@/lib/auth/session";
import { obtenerSaludPlataforma, type SaludPlataformaDTO } from "@/services/admin-metrics.service";
import { medirPrimerosPasos } from "@/services/primeros-pasos.service";
import { ActividadPlataforma } from "@/components/admin/ActividadPlataforma";
import { EmbudoLeads } from "@/components/admin/EmbudoLeads";
import { PorAtenderPlataforma } from "@/components/admin/PorAtenderPlataforma";
import { PrimerosPasosMedidos } from "@/components/admin/PrimerosPasosMedidos";
import { Card } from "@/components/ui/Card";
import { FechaLocal } from "@/components/ui/FechaLocal";
import { etiquetaAccion, etiquetaEntidad } from "@/lib/auditoria";
import { asuntosPorAtender } from "@/lib/panel-plataforma";
import { contar } from "@/lib/plural";

export const metadata = { title: "Salud de la plataforma" };

// Inicio del SUPER_ADMIN, en el orden en que se decide: qué espera una acción suya, si
// las escuelas usan la plataforma y, al final, el detalle. Solo métricas agregadas y de
// lectura: para el detalle de una escuela hay que abrir una sesión de soporte.
export default async function AdminOverviewPage() {
  const ctx = await requireAuthContext();
  const [salud, pasos] = await Promise.all([obtenerSaludPlataforma(ctx), medirPrimerosPasos(ctx)]);

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-display italic uppercase">Salud de la plataforma</h1>
      <PorAtenderPlataforma asuntos={asuntosPorAtender(salud.leadsPorEstado, pasos.trabadas)} />
      <ActividadPlataforma salud={salud} />
      <PrimerosPasosMedidos datos={pasos} />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <EmbudoLeads porEstado={salud.leadsPorEstado} />
        <UltimasAcciones salud={salud} />
      </div>
    </div>
  );
}

function UltimasAcciones({ salud }: { salud: SaludPlataformaDTO }) {
  return (
    <Card className="p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-bold">Últimas acciones sensibles</h2>
        <Link href="/admin/auditoria" className="shrink-0 text-sm font-semibold text-pitch hover:underline">
          Ver auditoría →
        </Link>
      </div>
      <p className="mt-1 text-sm text-muted">
        {contar(salud.accionesSoporte7d, "acción", "acciones")} de soporte en 7 días.
      </p>
      {salud.ultimasAcciones.length === 0 ? (
        <p className="mt-4 text-sm text-muted">Sin acciones registradas todavía.</p>
      ) : (
        <ul className="mt-3 divide-y divide-subtle text-sm">
          {salud.ultimasAcciones.map((a) => (
            <li key={a.id} className="flex justify-between gap-3 py-2">
              <span className="min-w-0">
                <span className="font-semibold">{etiquetaAccion(a.accion)}</span>{" "}
                <span className="text-muted">
                  {etiquetaEntidad(a.entidad)}
                  {a.motivo ? ` · ${a.motivo}` : ""}
                </span>
              </span>
              <span className="shrink-0 text-xs text-muted">
                <FechaLocal iso={a.createdAt} formato="d MMM, HH:mm" />
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
