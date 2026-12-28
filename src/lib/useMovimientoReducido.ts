"use client";

import { useSyncExternalStore } from "react";

const CONSULTA = "(prefers-reduced-motion: reduce)";

/**
 * La preferencia leída en el momento. SOLO para efectos y manejadores de eventos:
 * en el render rompe la hidratación.
 */
export function prefiereMovimientoReducido(): boolean {
  return window.matchMedia(CONSULTA).matches;
}

function suscribir(cb: () => void) {
  const medio = window.matchMedia(CONSULTA);
  medio.addEventListener("change", cb);
  return () => medio.removeEventListener("change", cb);
}

/**
 * Preferencia "reducir movimiento", segura para la hidratación.
 *
 * El servidor no la conoce: el primer render del navegador tiene que coincidir
 * con el HTML servido (`false`) y recién después aplica la preferencia real. El
 * `useReducedMotion` de framer-motion la lee ya en ese primer render; si el
 * marcado depende de ella, React falla al hidratar (#418), vuelve a montar el
 * árbol y se pierde `data-tema` del `<html>`. Para decidir QUÉ se renderiza usa
 * este hook; para duraciones dentro de efectos sirve cualquiera de los dos.
 */
export function useMovimientoReducido(): boolean {
  return useSyncExternalStore(
    suscribir,
    prefiereMovimientoReducido,
    () => false,
  );
}
