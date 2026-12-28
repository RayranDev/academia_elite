import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAuthContext } from "@/lib/auth/session";
import { leerHijoActivo } from "@/lib/auth/cookie-hijo-activo";
import { resolverHijoActivo } from "@/services/hijo-activo.service";
import { listarHijosParaInforme, obtenerInforme } from "@/services/informe.service";
import { DomainError } from "@/lib/errors";
import { primerValor, type Parametro } from "@/lib/parametros-url";
import { VistaInforme } from "@/components/informe/VistaInforme";
import { Card } from "@/components/ui/Card";
import { ViendoA } from "@/components/jugador/ViendoA";

export const metadata = { title: "Informe de progreso" };

export default async function InformeFamiliaPage({
  searchParams,
}: {
  searchParams: Promise<{ jugadorId?: Parametro; desde?: Parametro; hasta?: Parametro }>;
}) {
  const query = await searchParams;
  const jugadorId = primerValor(query.jugadorId);
  const desde = primerValor(query.desde);
  const hasta = primerValor(query.hasta);
  const ctx = await requireAuthContext();
  const hijos = await listarHijosParaInforme(ctx);
  // Sin `?jugadorId=`, el informe es del hijo que la familia está mirando.
  const activo = await resolverHijoActivo(ctx, await leerHijoActivo());
  const elegido = jugadorId ?? activo?.activoId ?? hijos[0]?.id;
  if (!elegido) {
    return (
      <Card>
        <p className="text-muted">Aún no hay un jugador vinculado a tu cuenta.</p>
      </Card>
    );
  }
  const informe = await obtenerInforme(ctx, elegido, { desde, hasta }).catch((e: unknown) => {
    if (e instanceof DomainError) notFound();
    throw e;
  });

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-display italic uppercase print:hidden">
        Informe de progreso
      </h1>
      <ViendoA
        nombre={hijos.find((h) => h.id === elegido)?.nombre ?? ""}
        hay={hijos.length > 1 && hijos.some((h) => h.id === elegido)}
      />
      {hijos.length > 1 && (
        <nav className="flex flex-wrap gap-2 print:hidden" aria-label="Elegir jugador">
          {hijos.map((h) => (
            <Link
              key={h.id}
              href={`/jugador/informe?jugadorId=${h.id}`}
              aria-current={h.id === elegido ? "page" : undefined}
              className={`rounded-lg border px-3 py-1.5 text-sm font-semibold ${
                h.id === elegido
                  ? "border-brand bg-brand/10 text-brand"
                  : "border-subtle bg-surface-2 hover:border-brand"
              }`}
            >
              {h.nombre}
            </Link>
          ))}
        </nav>
      )}
      <VistaInforme informe={informe} accion="/jugador/informe" ocultos={{ jugadorId: elegido }} />
    </div>
  );
}
