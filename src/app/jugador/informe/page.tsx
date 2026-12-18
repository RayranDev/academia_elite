import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAuthContext } from "@/lib/auth/session";
import { listarHijosParaInforme, obtenerInforme } from "@/services/informe.service";
import { DomainError } from "@/lib/errors";
import { VistaInforme } from "@/components/informe/VistaInforme";
import { Card } from "@/components/ui/Card";

export default async function InformeFamiliaPage({
  searchParams,
}: {
  searchParams: Promise<{ jugadorId?: string; desde?: string; hasta?: string }>;
}) {
  const { jugadorId, desde, hasta } = await searchParams;
  const ctx = await requireAuthContext();
  const hijos = await listarHijosParaInforme(ctx);
  const elegido = jugadorId ?? hijos[0]?.id;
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
