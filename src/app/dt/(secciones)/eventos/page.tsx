import { requireAuthContext } from "@/lib/auth/session";
import { listarEventosDt } from "@/services/evento-agenda.service";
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

export default async function EventosDtPage({ searchParams }: PageProps) {
  const ctx = await requireAuthContext();
  const params = await searchParams;

  const res = await listarEventosDt(ctx, {
    tipo: opcionValida(params.tipo, TIPOS_EVENTO),
    estado: opcionValida(params.estado, ESTADOS_EVENTO),
    ...rangoDeFiltro(primerValor(params.desde), primerValor(params.hasta)),
    pagina: enteroPositivo(params.page),
  });

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-display italic uppercase">Eventos</h1>
      <p className="text-sm text-muted">
        Todos los entrenamientos, partidos, evaluaciones y otros eventos de tus categorías.
      </p>
      <EventosListado
        eventos={res.registros}
        pagina={res.pagina}
        totalPaginas={res.totalPaginas}
        total={res.total}
        rutaDetalle="/dt/eventos/"
      />
    </div>
  );
}
