"use client";

import type { FormEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { elegirHijoActivoAction } from "@/actions/hijo-activo.actions";
import { cn } from "@/lib/cn";
import { MensajeAccion } from "@/components/ui/MensajeAccion";
import { useEnvioAccion } from "@/components/ui/useEnvioAccion";
import type { HijoSelectorDTO } from "@/services/hijo-activo.service";

/**
 * Pantallas donde el selector global no aplica: las de la cuenta (no son de un
 * jugador) y el informe, que tiene sus propias fichas por hijo y manda en la URL;
 * dos selectores que cambian cosas distintas serían contradictorios.
 */
const RUTAS_DE_LA_CUENTA = [
  "/jugador/cuenta",
  "/jugador/pagos",
  "/jugador/recibos",
  "/jugador/mensajes",
  "/jugador/informe",
];

/**
 * Selector de jugador de una familia con más de un hijo. Dice con claridad a quién
 * se está mirando y recuerda la elección. La elección se valida en el servidor
 * (`elegirHijoActivoAction`): esto es solo la interfaz.
 */
export function SelectorHijo({
  hijos,
  activoId,
}: {
  hijos: HijoSelectorDTO[];
  activoId: string;
}) {
  const router = useRouter();
  const ruta = usePathname();
  const { enviar, pendiente, error } = useEnvioAccion(elegirHijoActivoAction, {
    alExito: () => router.refresh(),
  });

  if (RUTAS_DE_LA_CUENTA.some((r) => ruta === r || ruta.startsWith(`${r}/`))) return null;

  /** Elegir al que ya se está viendo no hace nada. */
  function elegir(e: FormEvent<HTMLFormElement>, jugadorId: string) {
    if (jugadorId === activoId || pendiente) {
      e.preventDefault();
      return;
    }
    enviar(e);
  }

  return (
    <section
      aria-label="Jugador que estás viendo"
      className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-subtle bg-surface px-3 py-2"
    >
      <span className="text-xs font-bold uppercase tracking-wide text-muted">Viendo a</span>
      <div role="group" aria-label="Elegir jugador" className="flex flex-wrap gap-2">
        {hijos.map((h) => {
          const activo = h.id === activoId;
          return (
            <form key={h.id} onSubmit={(e) => elegir(e, h.id)}>
              <input type="hidden" name="jugadorId" value={h.id} />
              <button
                type="submit"
                aria-pressed={activo}
                disabled={pendiente}
                className={cn(
                  "min-h-9 rounded-lg border px-3 py-1 text-left text-sm font-semibold transition-colors disabled:opacity-60",
                  activo
                    ? "border-brand bg-brand/10 text-brand"
                    : "border-subtle bg-surface-2 hover:border-brand",
                )}
              >
                {h.nombre}
                <span className="ml-1 text-xs font-normal text-muted">· {h.categoriaNombre}</span>
              </button>
            </form>
          );
        })}
      </div>
      <Link
        href="/jugador/cuenta#sumar-hijo"
        className="ml-auto text-xs font-semibold text-brand underline"
      >
        Sumar otro hijo
      </Link>
      {error && <MensajeAccion error={error} reservarAltura={false} className="w-full" />}
    </section>
  );
}
