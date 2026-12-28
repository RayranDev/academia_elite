import Link from "next/link";
import { startOfMonth, endOfMonth, addMonths } from "date-fns";
import { requireAuthContext } from "@/lib/auth/session";
import { leerHijoActivo } from "@/lib/auth/cookie-hijo-activo";
import { resolverHijoActivo } from "@/services/hijo-activo.service";
import { ViendoA } from "@/components/jugador/ViendoA";
import { listarCalendarioJugador } from "@/services/evento-agenda.service";
import { MonthGrid } from "@/components/calendar/MonthGrid";

export const metadata = { title: "Calendario" };

export default async function CalendarioJugadorPage() {
  const ctx = await requireAuthContext();
  const desde = startOfMonth(addMonths(new Date(), -1));
  const hasta = endOfMonth(addMonths(new Date(), 2));
  const activo = await resolverHijoActivo(ctx, await leerHijoActivo());
  const eventos = await listarCalendarioJugador(ctx, desde, hasta, activo?.activoId);
  const elegido = activo?.hijos.find((h) => h.id === activo.activoId);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-display italic uppercase">Calendario</h1>
        <Link href="/jugador/eventos" className="text-sm font-semibold text-brand hover:underline">
          Ver todos los eventos →
        </Link>
      </div>
      <ViendoA nombre={elegido?.nombre ?? ""} hay={(activo?.hijos.length ?? 0) > 1} />
      <p className="text-sm text-muted">
        Entrenamientos, partidos y eventos de la categoría de tu hijo/a.
      </p>
      {/* La familia abre su propio detalle (confirmar convocatoria, ver resultado). */}
      <MonthGrid eventos={eventos} eventoBase="/jugador/eventos/" />
    </div>
  );
}
