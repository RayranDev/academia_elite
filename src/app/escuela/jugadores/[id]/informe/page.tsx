import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAuthContext } from "@/lib/auth/session";
import { obtenerInforme } from "@/services/informe.service";
import { DomainError } from "@/lib/errors";
import { primerValor, type Parametro } from "@/lib/parametros-url";
import { VistaInforme } from "@/components/informe/VistaInforme";

export const metadata = { title: "Informe de progreso" };

export default async function InformeEscuelaPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ desde?: Parametro; hasta?: Parametro }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const rango = { desde: primerValor(query.desde), hasta: primerValor(query.hasta) };
  const ctx = await requireAuthContext();
  const informe = await obtenerInforme(ctx, id, rango).catch((e: unknown) => {
    if (e instanceof DomainError) notFound();
    throw e;
  });

  return (
    <div className="space-y-4">
      <Link
        href="/escuela/jugadores"
        className="text-sm text-muted hover:text-foreground print:hidden"
      >
        ← Volver a jugadores
      </Link>
      <VistaInforme informe={informe} accion={`/escuela/jugadores/${id}/informe`} />
    </div>
  );
}
