"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { eliminarAnuncioAction } from "@/actions/mensaje.actions";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { MensajeAccion } from "@/components/ui/MensajeAccion";
import { useConfirmacion } from "@/components/ui/useConfirmacion";
import { FechaLocal } from "@/components/ui/FechaLocal";
import { FechaCalendario } from "@/components/ui/FechaCalendario";
import { diaEscuelaDe } from "@/lib/fecha-calendario";
import type { AnuncioDTO } from "@/services/mensaje.service";

/**
 * Lista de anuncios publicados tal como los ve el destinatario (título, cuerpo,
 * alcance y badges), con opción de borrarlos. Compartida por el DT y la escuela;
 * la autorización real del borrado la aplica el servicio.
 */
export function ListaAnuncios({
  anuncios,
  nombreCat,
}: {
  anuncios: AnuncioDTO[];
  nombreCat: Record<string, string>;
}) {
  const { confirmar, dialogo } = useConfirmacion();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);

  async function borrar(id: string, titulo: string) {
    const acepta = await confirmar({
      titulo: `¿Borrar el anuncio "${titulo}"?`,
      detalle: "No se puede deshacer.",
      confirmar: "Borrar",
    });
    if (!acepta) return;
    setError(null);
    setExito(null);
    const fd = new FormData();
    fd.set("anuncioId", id);
    startTransition(async () => {
      const res = await eliminarAnuncioAction(undefined, fd);
      if (res.ok) setExito(`Anuncio "${titulo}" eliminado.`);
      else setError(res.error);
    });
  }

  return (
    <div className="space-y-3">
      {dialogo}
      <MensajeAccion exito={exito} error={error} reservarAltura={false} />
      {anuncios.length === 0 && (
        <Card>
          <p className="text-muted">Todavía no publicaste anuncios.</p>
        </Card>
      )}
      {anuncios.map((a) => (
        <Card key={a.id} className={a.caducado ? "opacity-70" : undefined}>
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-bold">{a.titulo}</h3>
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
              {a.fijado && <Badge tono="oro">Fijado</Badge>}
              {a.visibleJugador && <Badge tono="pitch">Visible al jugador</Badge>}
              {a.caducado && <Badge tono="alerta">Caducado</Badge>}
            </div>
          </div>
          <p className="mt-1 whitespace-pre-wrap text-sm text-muted">{a.cuerpo}</p>
          <div className="mt-2 flex items-center justify-between gap-2">
            <p className="text-xs text-muted">
              {a.categoriaId ? nombreCat[a.categoriaId] ?? "Categoría" : "Global"}
              {a.autorNombre ? ` · por ${a.autorNombre}` : ""} ·{" "}
              <FechaLocal iso={a.createdAt} />
              {a.caducaEn && !a.caducado && (
                <>
                  {" "}
                  · vence <FechaCalendario iso={diaEscuelaDe(new Date(a.caducaEn))} />
                </>
              )}
            </p>
            <button
              type="button"
              onClick={() => borrar(a.id, a.titulo)}
              disabled={pending}
              className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-alerta hover:underline disabled:opacity-60"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden /> Borrar
            </button>
          </div>
        </Card>
      ))}
    </div>
  );
}
