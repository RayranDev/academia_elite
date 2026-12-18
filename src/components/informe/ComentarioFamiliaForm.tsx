"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { crearObservacionAction } from "@/actions/sesion.actions";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

/** El DT le deja a la familia un comentario que sale en el informe. */
export function ComentarioFamiliaForm({ jugadorId }: { jugadorId: string }) {
  const router = useRouter();
  const [texto, setTexto] = useState("");
  const [resultado, setResultado] = useState<{ ok: boolean; mensaje: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    setResultado(null);
    startTransition(async () => {
      const res = await crearObservacionAction({
        jugadorId,
        texto: texto.trim(),
        visiblePadre: true,
      });
      if (res.ok) {
        setTexto("");
        setResultado({ ok: true, mensaje: "Comentario guardado. Sale en los informes que incluyan la fecha de hoy." });
        router.refresh();
      } else {
        setResultado({ ok: false, mensaje: res.error });
      }
    });
  }

  return (
    <Card className="p-4">
      <form onSubmit={enviar} className="space-y-2">
        <label className="block text-sm font-bold" htmlFor="comentario-familia">
          Comentario para la familia
        </label>
        <textarea
          id="comentario-familia"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          rows={3}
          maxLength={500}
          required
          placeholder="Lo que hizo bien y en qué seguir trabajando."
          className="w-full rounded-lg border border-subtle bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand"
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" size="sm" disabled={pending || !texto.trim()}>
            {pending ? "Guardando…" : "Agregar al informe"}
          </Button>
          {resultado && (
            <p
              role={resultado.ok ? "status" : "alert"}
              className={`text-sm ${resultado.ok ? "text-pitch" : "text-alerta"}`}
            >
              {resultado.mensaje}
            </p>
          )}
        </div>
      </form>
    </Card>
  );
}
