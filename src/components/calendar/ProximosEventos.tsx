"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { FechaLocal } from "@/components/ui/FechaLocal";
import { RespuestaConvocatoria } from "@/components/eventos/RespuestaConvocatoria";
import { TEXTO_TIPO, ETIQUETA_TIPO, ICONO_TIPO } from "@/components/calendar/tipos";
import { juegaDeLocal } from "@/lib/eventos/localia";
import type { ProximoEventoDTO } from "@/services/evento-jugador.service";

const EVENTOS_POR_PAGINA = 10;

export function ProximosEventos({
  eventos,
  jugadorId,
}: {
  eventos: ProximoEventoDTO[];
  jugadorId: string;
}) {
  const [paginaElegida, setPagina] = useState(1);
  const totalPaginas = Math.ceil(eventos.length / EVENTOS_POR_PAGINA);
  // La lista puede acortarse al refrescar: nunca una página que ya no existe.
  const pagina = Math.max(1, Math.min(paginaElegida, totalPaginas));

  if (eventos.length === 0) {
    return <p className="text-sm text-muted">No hay eventos próximos.</p>;
  }

  const inicio = (pagina - 1) * EVENTOS_POR_PAGINA;
  const visibles = eventos.slice(inicio, inicio + EVENTOS_POR_PAGINA);

  return (
    <div className="space-y-4">
      <ul className="space-y-3">
        {visibles.map((e) => {
          const Icono = ICONO_TIPO[e.tipo];
          return (
            <li
              key={e.id}
              className="rounded-lg border border-subtle bg-surface-2 p-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Icono
                    className={`h-4 w-4 shrink-0 ${TEXTO_TIPO[e.tipo]}`}
                    aria-hidden
                  />
                  <span className="font-semibold">{e.titulo}</span>
                  {e.tipo === "PARTIDO" && e.rival && (
                    <span className="text-muted">
                      {" "}
                      {juegaDeLocal(e.esLocal) ? "vs" : "@"} {e.rival}
                    </span>
                  )}
                </div>
                <Badge>{ETIQUETA_TIPO[e.tipo]}</Badge>
              </div>
              <p className="mt-1 text-xs text-muted">
                <FechaLocal iso={e.inicio} formato="EEEE d 'de' MMMM · HH:mm" />
                {e.canchaNombre ? ` · ${e.canchaNombre}` : ""}
              </p>

              {e.convocado && (
                <div className="mt-2">
                  <RespuestaConvocatoria
                    eventoId={e.id}
                    jugadorId={jugadorId}
                    confirmacion={e.confirmacion}
                    variante="compacta"
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {totalPaginas > 1 && (
        <div className="flex items-center justify-between border-t border-subtle pt-3">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setPagina(Math.max(1, pagina - 1))}
            disabled={pagina === 1}
          >
            Anterior
          </Button>
          <span className="text-xs text-muted">
            Página {pagina} de {totalPaginas}
          </span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setPagina(Math.min(totalPaginas, pagina + 1))}
            disabled={pagina === totalPaginas}
          >
            Siguiente
          </Button>
        </div>
      )}
    </div>
  );
}
