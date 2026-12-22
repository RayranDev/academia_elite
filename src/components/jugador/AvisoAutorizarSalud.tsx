import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import type { SaludPorAutorizarDTO } from "@/services/salud-familia.service";

const nombres = new Intl.ListFormat("es", { type: "conjunction" });

/** Pide a la familia que decida sobre los datos de salud de sus hijos. */
export function AvisoAutorizarSalud({
  pendientes,
}: {
  pendientes: SaludPorAutorizarDTO[];
}) {
  if (pendientes.length === 0) return null;
  const quienes = nombres.format(pendientes.map((p) => p.nombre));

  return (
    <aside
      aria-label="Autorización de datos de salud pendiente"
      className="flex items-start gap-3 rounded-2xl border border-info/40 bg-info/10 p-4 text-sm"
    >
      <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <div className="space-y-1">
        <p className="font-bold">Falta tu autorización de datos de salud</p>
        <p>
          {`Sin ella la escuela no puede guardar ni consultar la EPS, las alergias, la estatura, el peso ni las lesiones de ${quienes}. Es voluntaria.`}
        </p>
        <Link
          href={`/jugador/perfil#salud-${pendientes[0].jugadorId}`}
          className="inline-block py-1 font-semibold underline"
        >
          Revisar la autorización
        </Link>
      </div>
    </aside>
  );
}
