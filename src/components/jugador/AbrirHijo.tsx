"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { elegirHijoActivoAction } from "@/actions/hijo-activo.actions";
import { Card } from "@/components/ui/Card";

/**
 * Llega desde un aviso que habla de OTRO hijo que el que se está mirando: cambia la
 * elección y abre su carta. Sin esto, «La carta de Ana ya está lista» abriría la de
 * su hermano. La elección la valida el servidor, igual que en `SelectorHijo`.
 */
export function AbrirHijo({ jugadorId, nombre }: { jugadorId: string; nombre: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const datos = new FormData();
    datos.set("jugadorId", jugadorId);
    elegirHijoActivoAction(datos)
      .then((r) => (r.ok ? router.replace("/jugador") : setError(r.error)))
      .catch(() => setError("No pudimos abrir esta carta. Revisa tu conexión e inténtalo de nuevo."));
  }, [jugadorId, router]);

  return (
    <Card>
      {error ? (
        <div role="alert" className="space-y-2">
          <p>{error}</p>
          <Link href="/jugador" className="text-sm font-semibold text-brand underline">
            Ir al inicio
          </Link>
        </div>
      ) : (
        <p role="status" className="text-muted">
          Abriendo la carta de {nombre}…
        </p>
      )}
    </Card>
  );
}
