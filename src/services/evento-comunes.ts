import { EventoCanceladoError } from "@/lib/errors";
import { cuentasDelJugador } from "@/lib/vinculo";
import { padresDeJugadores } from "@/repositories/evento.repository";

// Lo que comparten los servicios de eventos.

export async function idsUsuariosDePadres(jugadorIds: string[]): Promise<string[]> {
  return (await padresDeJugadores(jugadorIds)).flatMap(cuentasDelJugador);
}

export function exigirNoCancelado(e: { cancelado: boolean }): void {
  if (e.cancelado) throw new EventoCanceladoError();
}
