"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

/**
 * "mm:ss" y, desde la primera hora, "h:mm:ss". Una sesión que quedó abierta
 * (o un reloj del teléfono desfasado) ya no muestra "1856:18": se lee como
 * horas, y se nota enseguida que algo no cuadra.
 */
export function formatearCronometro(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/**
 * Cronómetro derivado de `sesionIniciadaAt` (del servidor): no guarda estado
 * propio, así que recargar o volver a entrar no lo altera. 100% local: no
 * necesita red, que en cancha es lo primero que falla.
 */
export function Cronometro({
  inicio,
  className,
}: {
  inicio: string | null;
  className?: string;
}) {
  // `Date.now()` en el render (o en el inicializador de useState) daría un
  // texto distinto en el servidor y en el navegador: hydration mismatch. El
  // reloj arranca recién al montar; mientras tanto se ve "--:--".
  const [ahora, setAhora] = useState<number | null>(null);

  useEffect(() => {
    if (!inicio) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAhora(Date.now());
    const id = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(id);
  }, [inicio]);

  if (!inicio) return null;

  return (
    <span className={cn("tabular font-display", className)} aria-live="off">
      {ahora === null
        ? "--:--"
        : formatearCronometro(ahora - new Date(inicio).getTime())}
    </span>
  );
}
