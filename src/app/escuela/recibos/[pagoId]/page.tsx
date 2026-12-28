import { notFound } from "next/navigation";
import { requireAuthContext } from "@/lib/auth/session";
import { obtenerRecibo } from "@/services/reportes.service";
import { NotFoundError } from "@/lib/errors";
import { Recibo } from "@/components/reportes/Recibo";
import { BotonImprimir } from "@/components/reportes/BotonImprimir";

export const metadata = { title: "Recibo de pago" };

export default async function ReciboEscuelaPage({
  params,
}: {
  params: Promise<{ pagoId: string }>;
}) {
  const ctx = await requireAuthContext();
  const { pagoId } = await params;
  const recibo = await obtenerRecibo(ctx, pagoId).catch((e: unknown) => {
    if (e instanceof NotFoundError) notFound();
    throw e;
  });

  return (
    <div className="space-y-4">
      <div className="mx-auto flex max-w-xl justify-end">
        <BotonImprimir />
      </div>
      <Recibo recibo={recibo} />
    </div>
  );
}
