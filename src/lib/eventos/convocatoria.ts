import type { Confirmacion, TipoEvento } from "@/types";
import type { Periodo } from "@/lib/partido/periodos";
import { contar, plural } from "@/lib/plural";

/**
 * Mensaje de éxito que ve la familia al responder una convocatoria. El estado
 * (insignia "Asistencia confirmada" / "No asistirá") ya cambia en pantalla, pero
 * un mensaje explícito junto al botón cierra la duda de "¿se guardó?" y deja
 * claro que el entrenador ya lo puede ver.
 */
export function mensajeRespuestaConvocatoria(confirmacion: Confirmacion): string {
  switch (confirmacion) {
    case "CONFIRMADO":
      return "Listo, confirmaste la asistencia. El entrenador ya lo ve.";
    case "RECHAZADO":
      return "Listo, avisaste que no asistirá. El entrenador ya lo ve.";
    case "PENDIENTE":
      return "Listo, la respuesta quedó pendiente.";
  }
}

export const MENSAJE_CONVOCATORIA_CERRADA =
  "La convocatoria solo se puede cambiar antes de que empiece el evento.";

/**
 * Si el entrenador todavía puede sumar o quitar convocados: hasta la hora de inicio
 * y mientras no se haya abierto la sesión (desde ahí se suma gente en la cancha).
 * `editarConvocatoria` del repositorio repite esta regla como condición de
 * escritura: si cambia una, cambia la otra.
 */
export function convocatoriaEditable(
  e: {
    tipo: TipoEvento;
    cancelado: boolean;
    periodo: Periodo;
    sesionIniciadaAt: Date | null;
    sesionCerradaAt: Date | null;
    inicio: Date;
  },
  ahora: Date = new Date(),
): boolean {
  return (
    (e.tipo === "PARTIDO" || e.tipo === "ENTRENAMIENTO") &&
    !e.cancelado &&
    e.periodo === "NO_INICIADO" &&
    !e.sesionIniciadaAt &&
    !e.sesionCerradaAt &&
    ahora < e.inicio
  );
}

/**
 * Aviso a la familia de quien entra a la convocatoria de un evento ya creado. No dice
 * «convocado»: el género es opcional en la ficha y la frase tiene que servir para todos.
 */
export function avisoConvocado(nombre: string, tituloEvento: string) {
  return {
    titulo: "Nueva convocatoria",
    cuerpo: `${nombre} está en la convocatoria de "${tituloEvento}". Confirma si puede asistir.`,
  };
}

/** Aviso a la familia de quien sale: del otro lado hay un niño, el tono importa. */
export function avisoFueraDeConvocatoria(nombre: string, tituloEvento: string) {
  return {
    titulo: "Cambio en la convocatoria",
    cuerpo: `Esta vez ${nombre} no estará en la convocatoria de "${tituloEvento}". Si tienes preguntas, escríbele a su entrenador.`,
  };
}

export interface ResultadoEditarConvocatoria {
  agregados: number;
  quitados: number;
  /** Nombres de quienes no tienen una familia con cuenta a la que avisar. */
  sinAviso: string[];
}

/** Lo que ve el entrenador al guardar: qué cambió y a quién le toca avisar por su cuenta. */
export function mensajeConvocatoriaGuardada(r: ResultadoEditarConvocatoria): string {
  const total = r.agregados + r.quitados;
  if (total === 0) return "La convocatoria ya estaba así: no hubo cambios.";
  const cambios = [
    r.agregados > 0 &&
      `${plural(r.agregados, "entró", "entraron")} ${contar(r.agregados, "jugador", "jugadores")}`,
    r.quitados > 0 &&
      `${plural(r.quitados, "salió", "salieron")} ${contar(r.quitados, "jugador", "jugadores")}`,
  ].filter(Boolean);
  const partes = [`Convocatoria actualizada: ${cambios.join(" y ")}.`];
  if (r.sinAviso.length === 0) {
    partes.push(`Avisamos a ${plural(total, "su familia", "sus familias")}.`);
  } else {
    if (r.sinAviso.length < total) partes.push("Avisamos a las familias que tienen cuenta.");
    partes.push(
      `Sin familia con cuenta: ${r.sinAviso.join(", ")}. ${plural(r.sinAviso.length, "Avísale", "Avísales")} directamente.`,
    );
  }
  return partes.join(" ");
}
