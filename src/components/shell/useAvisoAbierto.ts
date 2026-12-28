"use client";

import { useSyncExternalStore } from "react";

/**
 * Si la ventana de «Avisos importantes» está abierta. La escribe `AvisoImportante`
 * (vive en el layout) y la leen las ventanas de una pantalla que deben esperar su
 * turno en vez de encimarse.
 */
let abierto = false;
const oyentes = new Set<() => void>();

export function marcarAvisoAbierto(valor: boolean) {
  if (valor === abierto) return;
  abierto = valor;
  oyentes.forEach((avisar) => avisar());
}

function suscribir(avisar: () => void) {
  oyentes.add(avisar);
  return () => {
    oyentes.delete(avisar);
  };
}

export function useAvisoAbierto() {
  return useSyncExternalStore(
    suscribir,
    () => abierto,
    () => false,
  );
}
