import { requireAuthContext } from "@/lib/auth/session";
import { leerHijoActivo } from "@/lib/auth/cookie-hijo-activo";
import { resolverHijoActivo } from "@/services/hijo-activo.service";
import { ViendoA } from "@/components/jugador/ViendoA";
import { listarEventosJugador } from "@/services/evento-agenda.service";
import { EventosListado } from "@/components/eventos/EventosListado";
import { ESTADOS_EVENTO, TIPOS_EVENTO } from "@/types";
import {
  enteroPositivo,
  opcionValida,
  primerValor,
  type Parametro,
} from "@/lib/parametros-url";
import { rangoDeFiltro } from "@/lib/fecha-calendario";

export const metadata = { title: "Eventos" };

interface PageProps {
  searchParams: Promise<{
    tipo?: string;
    estado?: string;
    desde?: Parametro;
    hasta?: Parametro;
    page?: Parametro;
  }>;
}

export default async function EventosJugadorPage({ searchParams }: PageProps) {
  const ctx = await requireAuthContext();
  const params = await searchParams;

  const activo = await resolverHijoActivo(ctx, await leerHijoActivo());
  const elegido = activo?.hijos.find((h) => h.id === activo.activoId);

  const res = await listarEventosJugador(
    ctx,
    {
      tipo: opcionValida(params.tipo, TIPOS_EVENTO),
      estado: opcionValida(params.estado, ESTADOS_EVENTO),
      ...rangoDeFiltro(primerValor(params.desde), primerValor(params.hasta)),
      pagina: enteroPositivo(params.page),
    },
    activo?.activoId,
  );

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-display italic uppercase">Eventos</h1>
      <ViendoA nombre={elegido?.nombre ?? ""} hay={(activo?.hijos.length ?? 0) > 1} />
      <p className="text-sm text-muted">
        Entrenamientos, partidos y evaluaciones de la categoría de tu hijo/a.
      </p>
      <EventosListado
        eventos={res.registros}
        pagina={res.pagina}
        totalPaginas={res.totalPaginas}
        total={res.total}
        rutaDetalle="/jugador/eventos/"
      />
    </div>
  );
}
