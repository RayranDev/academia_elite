import { addWeeks } from "date-fns";
import type { AuthContext } from "@/lib/auth/context";
import { cuentasDelJugador } from "@/lib/vinculo";
import { requireRole, assertTenant, assertOwnPlayer } from "@/lib/auth/guards";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { categoriasDelDt } from "@/services/dt-scope";
import {
  idsActivosDeCategoria,
  listarHijos,
  listarPlantilla,
} from "@/repositories/jugador.repository";
import { notificar } from "@/services/notificacion.service";
import {
  crearEvento,
  convocarJugadores,
  editarConvocatoria,
  obtenerEvento,
  actualizarConfirmacion,
  obtenerConvocatoria,
  registrarAsistencias,
  editarEvento,
  cancelarEvento,
  padresDeJugadores,
} from "@/repositories/evento.repository";
import { listarSedes, obtenerCancha } from "@/repositories/sede.repository";
import type {
  EventoInput,
  EditarConvocatoriaInput,
  EditarEventoInput,
} from "@/lib/validators/evento";
import {
  avisoConvocado,
  avisoFueraDeConvocatoria,
  MENSAJE_CONVOCATORIA_CERRADA,
  type ResultadoEditarConvocatoria,
} from "@/lib/eventos/convocatoria";
import { estadoDeEvento, MENSAJE_CANCELACION_CON_DATOS } from "@/lib/eventos/estado";
import { periodoDe } from "@/lib/partido/periodos";
import {
  resumirAsistencia,
  type RegistroAsistencia,
  type ResultadoAsistencia,
} from "@/lib/eventos/asistencia";
import { diaDeISO, finDeDiaEscuela } from "@/lib/fecha-calendario";
import type { TipoEvento, Confirmacion } from "@/types";
import { idsUsuariosDePadres, exigirNoCancelado } from "@/services/evento-comunes";

// Escritura de eventos: crear, editar, convocar, confirmar, pasar lista y cancelar.

/**
 * La cancha viene del form: se acepta solo si es de una sede de la escuela. Sin
 * esto, quien conociera el id de una cancha ajena podía asignarla a su evento y
 * su nombre terminaba visible para las familias. Un id ajeno falla como NotFound,
 * igual que uno inexistente. Devuelve el id normalizado (`null` si no hay).
 */
async function validarCancha(
  escuelaId: string,
  canchaId: string | null | undefined,
): Promise<string | null> {
  if (!canchaId) return null;
  const cancha = await obtenerCancha(escuelaId, canchaId);
  if (!cancha) throw new NotFoundError("Cancha no encontrada.");
  return cancha.id;
}

/** Un año de semanas: sin tope, una fecha final lejana crea miles de eventos. */
const MAXIMO_REPETICIONES = 53;

/**
 * Crea un evento (o serie semanal). PARTIDO convoca a quien elija el DT;
 * ENTRENAMIENTO convoca automáticamente a todo el plantel activo. En ambos
 * casos, si hay convocados, se notifica a los padres.
 */
export async function crearEventoDt(
  ctx: AuthContext,
  input: EventoInput,
): Promise<{ creados: number }> {
  const { escuelaId, categoriaIds } = await categoriasDelDt(ctx);
  if (!categoriaIds.includes(input.categoriaId)) {
    throw new ValidationError("Esa categoría no está entre las tuyas.");
  }
  const canchaId = await validarCancha(escuelaId, input.canchaId);

  // Fechas de la serie (recurrencia semanal opcional).
  const fechas: { inicio: Date; fin: Date }[] = [];
  let inicio = input.inicio;
  let fin = input.fin;
  if (input.repetirSemanal && input.repetirHasta) {
    // El último día es de almanaque (medianoche UTC): entra completo, hasta que
    // termina en la escuela.
    const hasta = finDeDiaEscuela(diaDeISO(input.repetirHasta.toISOString()));
    while (inicio <= hasta) {
      if (fechas.length === MAXIMO_REPETICIONES) {
        throw new ValidationError(
          `La repetición no puede superar ${MAXIMO_REPETICIONES} semanas. Elige una fecha final más cercana.`,
        );
      }
      fechas.push({ inicio, fin });
      inicio = addWeeks(inicio, 1);
      fin = addWeeks(fin, 1);
    }
    if (fechas.length === 0) {
      throw new ValidationError("La fecha final de la repetición no puede ser anterior al evento.");
    }
  } else {
    fechas.push({ inicio, fin });
  }

  // PARTIDO: convocatoria manual (la elige el DT en el form). ENTRENAMIENTO:
  // convocatoria automática a todo el plantel activo de la categoría -no
  // tenía sentido pedirle al DT que tildara jugador por jugador algo que va
  // a convocar siempre igual. EVALUACION/OTRO quedan sin convocatoria.
  //
  // En PARTIDO se INTERSECTA input.convocados con el plantel real de la
  // categoría: el categoriaId ya está validado, pero los ids de convocados
  // vienen del form y no hay que confiarlos (un request armado a mano podría
  // convocar a un jugador de OTRA escuela y filtrarle una notificación / su
  // nombre en el detalle del evento).
  let convocados: string[] = [];
  if (input.tipo === "PARTIDO" || input.tipo === "ENTRENAMIENTO") {
    const plantel = await listarPlantilla(escuelaId, [input.categoriaId]);
    const idsPlantel = plantel.map((j) => j.id);
    convocados =
      input.tipo === "PARTIDO"
        ? idsPlantel.filter((id) => (input.convocados ?? []).includes(id))
        : idsPlantel;
  }

  for (const f of fechas) {
    const evento = await crearEvento(escuelaId, {
      categoriaId: input.categoriaId,
      tipo: input.tipo,
      titulo: input.titulo,
      canchaId,
      rival: input.rival || null,
      esLocal: input.esLocal ?? null,
      inicio: f.inicio,
      fin: f.fin,
      notas: input.notas || null,
    });
    if (convocados.length > 0) {
      await convocarJugadores(evento.id, convocados);
    }
  }

  if (convocados.length > 0) {
    const padres = await idsUsuariosDePadres(convocados);
    await notificar(padres, {
      tipo: "CONVOCATORIA",
      titulo: "Nueva convocatoria",
      cuerpo: `Tu hijo/a está en la convocatoria de "${input.titulo}".`,
      url: "/jugador/calendario",
      prioridad: "alta",
    });
  }

  return { creados: fechas.length };
}

/** Canchas de la escuela del DT (para asignar al crear/editar eventos). */
export async function listarCanchasDt(
  ctx: AuthContext,
): Promise<{ id: string; nombre: string }[]> {
  const { escuelaId } = await categoriasDelDt(ctx);
  const sedes = await listarSedes(escuelaId);
  return sedes.flatMap((s) =>
    s.canchas.map((c) => ({ id: c.id, nombre: `${s.nombre} · ${c.nombre}` })),
  );
}

/** El padre confirma o rechaza una convocatoria de su hijo. */
export async function confirmarConvocatoria(
  ctx: AuthContext,
  eventoId: string,
  jugadorId: string,
  confirmacion: Confirmacion,
): Promise<void> {
  requireRole(ctx, ["JUGADOR"]);
  const hijos = await listarHijos(ctx.userId);
  if (hijos.length === 0) throw new NotFoundError("Jugador no encontrado.");
  assertTenant(ctx, hijos[0].escuelaId);
  assertOwnPlayer(
    ctx,
    jugadorId,
    hijos.map((h) => h.id),
  );
  const conv = await obtenerConvocatoria(eventoId, jugadorId);
  if (!conv) throw new NotFoundError("Convocatoria no encontrada.");
  // La pantalla abierta antes de la cancelación todavía ofrece los botones.
  const evento = await obtenerEvento(hijos[0].escuelaId, eventoId);
  if (!evento) throw new NotFoundError("Convocatoria no encontrada.");
  exigirNoCancelado(evento);
  await actualizarConfirmacion(eventoId, jugadorId, confirmacion);
}

export async function pasarListaDt(
  ctx: AuthContext,
  eventoId: string,
  registros: RegistroAsistencia[],
): Promise<ResultadoAsistencia> {
  const { escuelaId, categoriaIds } = await categoriasDelDt(ctx);
  const e = await obtenerEvento(escuelaId, eventoId);
  if (!e || !categoriaIds.includes(e.categoriaId)) {
    throw new NotFoundError("Evento no encontrado.");
  }
  exigirNoCancelado(e);
  // Solo se acepta lista de jugadores del plantel de la categoría del evento:
  // sin esto, un form armado a mano podía crear una Asistencia para un jugador
  // ajeno bajo esta escuela (mismo criterio que cargarEstadisticasDt).
  const plantel = await listarPlantilla(escuelaId, [e.categoriaId]);
  const validos = new Set(plantel.map((j) => j.id));
  const registrosValidos = registros.filter((r) => validos.has(r.jugadorId));
  // Antes esto salía en silencio y la pantalla parecía haber guardado: ahora el
  // DT se entera de que no se guardó nada y por qué.
  if (registrosValidos.length === 0) {
    throw new ValidationError(
      "No hay jugadores del plantel para guardar la asistencia.",
    );
  }
  await registrarAsistencias(escuelaId, eventoId, registrosValidos);
  return resumirAsistencia(registros, registrosValidos);
}

/** Edita los datos de un evento (no cambia la categoría ni los convocados). */
export async function editarEventoDt(
  ctx: AuthContext,
  eventoId: string,
  input: EditarEventoInput,
): Promise<void> {
  const { escuelaId, categoriaIds } = await categoriasDelDt(ctx);
  const e = await obtenerEvento(escuelaId, eventoId);
  if (!e || !categoriaIds.includes(e.categoriaId)) {
    throw new NotFoundError("Evento no encontrado.");
  }
  // Antes solo se ocultaba el botón en la UI; un evento ya cerrado/cancelado
  // no debe poder editarse aunque alguien fuerce la request.
  const estado = estadoDeEvento({
    tipo: e.tipo as TipoEvento,
    cancelado: e.cancelado,
    periodo: periodoDe(e.periodo),
    sesionCerradaAt: e.sesionCerradaAt,
    inicio: e.inicio,
    fin: e.fin,
  });
  if (estado === "CANCELADO" || estado === "FINALIZADO") {
    throw new ValidationError("No se puede editar un evento cancelado o finalizado.");
  }
  const canchaId = await validarCancha(escuelaId, input.canchaId);
  await editarEvento(escuelaId, eventoId, {
    titulo: input.titulo,
    canchaId,
    rival: input.rival || null,
    esLocal: input.esLocal ?? null,
    inicio: input.inicio,
    fin: input.fin,
    notas: input.notas || null,
  });
}

/**
 * Suma o quita convocados de un evento que no empezó. Quien sigue conserva su
 * respuesta; quien entra queda sin confirmar. Solo se avisa a las familias de quienes
 * cambiaron, con el nombre del jugador: una familia puede tener dos en el equipo.
 */
export async function editarConvocatoriaDt(
  ctx: AuthContext,
  input: EditarConvocatoriaInput,
): Promise<ResultadoEditarConvocatoria> {
  const { escuelaId, categoriaIds } = await categoriasDelDt(ctx);
  const e = await obtenerEvento(escuelaId, input.eventoId);
  if (!e || !categoriaIds.includes(e.categoriaId)) {
    throw new NotFoundError("Evento no encontrado.");
  }
  exigirNoCancelado(e);
  if (e.tipo !== "PARTIDO" && e.tipo !== "ENTRENAMIENTO") {
    throw new ValidationError("Este tipo de evento no lleva convocatoria.");
  }
  // Los ids vienen del form: solo entra el plantel activo de la categoría del evento
  // (si no, se podría convocar, y avisar, a un jugador de otra escuela).
  const agregar = [...new Set(input.agregar)];
  if (agregar.length > 0) {
    const activos = await idsActivosDeCategoria(escuelaId, e.categoriaId, agregar);
    if (activos.length !== agregar.length) {
      throw new ValidationError(
        "Uno de los jugadores ya no está activo en la categoría. Actualiza la página e inténtalo de nuevo.",
      );
    }
  }

  const cambio = await editarConvocatoria(escuelaId, e.id, {
    agregar,
    quitar: [...new Set(input.quitar)],
  });
  if (!cambio.ok) {
    if (cambio.motivo === "CERRADA") throw new ValidationError(MENSAJE_CONVOCATORIA_CERRADA);
    if (cambio.motivo === "VACIA") {
      throw new ValidationError(
        "Deja al menos un convocado. Si el evento no se va a hacer, cancélalo.",
      );
    }
    const nombres = e.convocados
      .filter((c) => cambio.jugadorIds.includes(c.jugadorId))
      .map((c) => `${c.jugador.nombre} ${c.jugador.apellido}`);
    throw new ValidationError(
      `No se puede quitar a ${nombres.join(", ") || "un jugador"}: ya tiene asistencia o estadística registrada.`,
    );
  }

  const agregados = new Set(cambio.agregados);
  const jugadores = await padresDeJugadores([...cambio.agregados, ...cambio.quitados]);
  const sinAviso: string[] = [];
  for (const j of jugadores) {
    const cuentas = cuentasDelJugador(j);
    if (cuentas.length === 0) {
      sinAviso.push(`${j.nombre} ${j.apellido}`);
      continue;
    }
    const entra = agregados.has(j.id);
    await notificar(cuentas, {
      tipo: "CONVOCATORIA",
      ...(entra ? avisoConvocado(j.nombre, e.titulo) : avisoFueraDeConvocatoria(j.nombre, e.titulo)),
      url: entra ? `/jugador/eventos/${e.id}` : "/jugador/calendario",
      prioridad: "alta",
    });
  }
  return {
    agregados: cambio.agregados.length,
    quitados: cambio.quitados.length,
    sinAviso,
  };
}

/** Cancela un evento y avisa a las familias de los convocados. */
export async function cancelarEventoDt(
  ctx: AuthContext,
  eventoId: string,
): Promise<void> {
  const { escuelaId, categoriaIds } = await categoriasDelDt(ctx);
  const e = await obtenerEvento(escuelaId, eventoId);
  if (!e || !categoriaIds.includes(e.categoriaId)) {
    throw new NotFoundError("Evento no encontrado.");
  }
  if (e.cancelado) {
    throw new ValidationError("El evento ya está cancelado.");
  }
  const estado = estadoDeEvento({
    tipo: e.tipo as TipoEvento,
    cancelado: e.cancelado,
    periodo: periodoDe(e.periodo),
    sesionCerradaAt: e.sesionCerradaAt,
    inicio: e.inicio,
    fin: e.fin,
  });
  if (estado === "FINALIZADO") {
    throw new ValidationError("No se puede cancelar un evento que ya finalizó.");
  }
  const { count } = await cancelarEvento(escuelaId, eventoId);
  if (count === 0) throw new ValidationError(MENSAJE_CANCELACION_CON_DATOS);
  const padres = await idsUsuariosDePadres(e.convocados.map((c) => c.jugadorId));
  if (padres.length > 0) {
    await notificar(padres, {
      tipo: "SISTEMA",
      titulo: "Evento cancelado",
      cuerpo: `Se canceló "${e.titulo}".`,
      url: "/jugador/calendario",
    });
  }
}
