"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/** Antes de esto la página ya llegó: mostrar algo sería un parpadeo. */
const ESPERA_MS = 150;
/** Si la navegación se corta (sin señal, se canceló), la barra no queda para siempre. */
const TOPE_MS = 15_000;

/** ¿Este clic lleva a otra pantalla de la app en esta misma pestaña? */
function navega(e: MouseEvent): boolean {
  if (e.defaultPrevented || e.button !== 0) return false;
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false;
  const enlace = (e.target as Element | null)?.closest?.("a");
  if (!enlace?.href || enlace.hasAttribute("download")) return false;
  if (enlace.target && enlace.target !== "_self") return false;
  const destino = new URL(enlace.href);
  if (destino.origin !== location.origin || destino.pathname.startsWith("/api/")) return false;
  return destino.pathname + destino.search !== location.pathname + location.search;
}

/**
 * Barra fina arriba mientras carga una pantalla. Cubre las que no tienen pantalla de
 * carga propia (los detalles): sin ella, tocar un jugador parecía no hacer nada.
 */
export function BarraNavegacion() {
  const ruta = `${usePathname()}?${useSearchParams()}`;
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    let espera: ReturnType<typeof setTimeout>;
    // En captura: `Link` cancela el clic nativo antes de que llegue al documento.
    const alClic = (e: MouseEvent) => {
      if (!navega(e)) return;
      clearTimeout(espera);
      espera = setTimeout(() => setCargando(true), ESPERA_MS);
    };
    document.addEventListener("click", alClic, true);
    return () => {
      // Cambió la ruta: la pantalla ya llegó.
      clearTimeout(espera);
      setCargando(false);
      document.removeEventListener("click", alClic, true);
    };
  }, [ruta]);

  useEffect(() => {
    if (!cargando) return;
    const tope = setTimeout(() => setCargando(false), TOPE_MS);
    return () => clearTimeout(tope);
  }, [cargando]);

  if (!cargando) return null;
  return (
    <div role="status" className="fixed inset-x-0 top-0 z-60 h-1 overflow-hidden bg-brand/20 print:hidden">
      <span className="sr-only">Cargando…</span>
      <div className="barra-navegacion h-full w-1/3 bg-brand" />
    </div>
  );
}
