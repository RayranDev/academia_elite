"use client";

import { useState } from "react";
import { UserCheck } from "lucide-react";
import { resolverVinculoAction } from "@/actions/vinculo.actions";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FechaLocal } from "@/components/ui/FechaLocal";
import { MensajeAccion } from "@/components/ui/MensajeAccion";
import { useEnvioAccion } from "@/components/ui/useEnvioAccion";
import type { VinculoPendienteDTO } from "@/services/vinculo.service";

type Decision = "confirmar" | "rechazar";

/**
 * Cuentas que pidieron vincularse con un jugador y esperan a la escuela. Cada
 * decisión se pide dos veces: confirmar abre los datos de un menor y rechazar
 * puede desactivar la cuenta.
 */
export function VinculosPorConfirmar({ pendientes }: { pendientes: VinculoPendienteDTO[] }) {
  // El envío vive en la lista, no en la fila: al resolver, la fila desaparece y
  // el mensaje tiene que seguir a la vista.
  const envio = useEnvioAccion(resolverVinculoAction, { alExito: () => setElegido(null) });
  const [elegido, setElegido] = useState<{ jugadorId: string; decision: Decision } | null>(null);
  const exito = envio.exito?.data?.mensaje ?? null;

  if (pendientes.length === 0 && !exito) return null;

  return (
    <Card className="space-y-3 border-info/40">
      <section aria-label="Vínculos por confirmar" className="space-y-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <UserCheck className="h-5 w-5 text-brand" aria-hidden />
            Vínculos por confirmar ({pendientes.length})
          </h2>
          <p className="text-sm text-muted">
            Estas cuentas no ven nada del jugador hasta que confirmes. Confirma solo si sabes
            que es su padre, madre o representante legal.
          </p>
        </div>

        <ul className="space-y-2">
          {pendientes.map((p) => {
            const decision = elegido?.jugadorId === p.jugadorId ? elegido.decision : null;
            return (
              <li key={p.jugadorId} className="space-y-2 rounded-xl border border-subtle p-3">
                <div className="flex flex-wrap items-start justify-between gap-2 text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold">
                      {p.jugadorNombre}{" "}
                      <span className="font-normal text-muted">· {p.categoriaNombre}</span>
                    </p>
                    <p className="break-words">
                      Lo pide {p.solicitanteNombre} ({p.solicitanteEmail})
                    </p>
                    {p.inscritoPorNombre && (
                      <p className="mt-1 text-xs">
                        <Badge tono="alerta">Inscripción de un entrenador</Badge>{" "}
                        <span className="text-muted">
                          {p.inscritoPorNombre} inscribió al jugador y creó esta cuenta. La
                          familia no lo pidió con el código: confirma solo si conoces a la
                          persona y sabes que es su acudiente.
                        </span>
                      </p>
                    )}
                    {p.cuentaExistente && (
                      <p className="mt-1 text-xs">
                        <Badge tono="info">Cuenta existente</Badge>{" "}
                        <span className="text-muted">
                          Suma otro hijo: ya es acudiente de {p.hijosConfirmados.join(", ")}.
                        </span>
                      </p>
                    )}
                    <p className="text-xs text-muted">
                      Desde el <FechaLocal iso={p.desde} formato="d MMM yyyy" />
                    </p>
                    <Badge tono={p.correoVerificado ? "pitch" : "alerta"} className="mt-1">
                      {p.correoVerificado ? "Correo verificado" : "Correo sin verificar"}
                    </Badge>
                    {!p.correoVerificado && (
                      <p className="mt-1 text-xs text-muted">
                        Podrás confirmar cuando la familia verifique su correo desde su cuenta.
                      </p>
                    )}
                  </div>
                  {!decision && (
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        disabled={!p.correoVerificado}
                        onClick={() => {
                          envio.limpiar();
                          setElegido({ jugadorId: p.jugadorId, decision: "confirmar" });
                        }}
                      >
                        Confirmar
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => {
                          envio.limpiar();
                          setElegido({ jugadorId: p.jugadorId, decision: "rechazar" });
                        }}
                      >
                        Rechazar
                      </Button>
                    </div>
                  )}
                </div>

                {decision && (
                  <form onSubmit={envio.enviar} className="space-y-2">
                    <input type="hidden" name="jugadorId" value={p.jugadorId} />
                    <input type="hidden" name="solicitanteId" value={p.solicitanteId} />
                    <input type="hidden" name="decision" value={decision} />
                    <p className="text-sm font-semibold">
                      {decision === "confirmar"
                        ? `${p.solicitanteNombre} podrá ver todo lo de ${p.jugadorNombre}. ¿Confirmas?`
                        : "Se quita el vínculo y, si la cuenta no tiene otro jugador, se desactiva. ¿Rechazas?"}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" disabled={envio.pendiente}>
                        {envio.pendiente
                          ? "Guardando…"
                          : decision === "confirmar"
                            ? "Sí, confirmar"
                            : "Sí, rechazar"}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={envio.pendiente}
                        onClick={() => setElegido(null)}
                      >
                        Cancelar
                      </Button>
                    </div>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
        <MensajeAccion exito={exito} error={envio.error} reservarAltura={false} />
      </section>
    </Card>
  );
}
