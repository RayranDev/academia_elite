import type { AuthContext } from "@/lib/auth/context";
import { cuentasDelJugador, esDeLaCuenta } from "@/lib/vinculo";
import { requireRole, requireEscuela, assertTenant, escuelaDeTrabajo } from "@/lib/auth/guards";
import { ForbiddenError, NotFoundError } from "@/lib/errors";
import { notificar } from "@/services/notificacion.service";
import {
  obtenerJugadorParaFoto,
  listarHijos,
  jugadorIdsDeCategorias,
  obtenerJugadoresMinimos,
} from "@/repositories/jugador.repository";
import { categoriaIdsDeEntrenador } from "@/repositories/entrenador.repository";
import { contarCategoriasDeEscuela } from "@/repositories/categoria.repository";
import {
  crearConversacionConMensaje,
  agregarMensaje,
  obtenerConversacion,
  listarConversacionesDeJugadores,
  listarConversacionesEscuela,
  marcarMensajesLeidos,
} from "@/repositories/conversacion.repository";
import {
  crearAnuncio,
  listarAnunciosParaCategorias,
  listarAnunciosEscuela,
  obtenerAnuncio,
  borrarAnuncio,
} from "@/repositories/anuncio.repository";
import { nombresDeUsuarios } from "@/repositories/user.repository";
import { registrarAuditoria } from "@/services/audit.service";

type JugadorAcc = NonNullable<
  Awaited<ReturnType<typeof obtenerJugadorParaFoto>>
>;

/** Verifica que el ctx puede acceder a la conversación de un jugador concreto. */
async function autorizarJugador(
  ctx: AuthContext,
  jugadorId: string,
): Promise<JugadorAcc> {
  const jugador = await obtenerJugadorParaFoto(escuelaDeTrabajo(ctx), jugadorId);
  if (!jugador) throw new NotFoundError("Jugador no encontrado.");
  assertTenant(ctx, jugador.escuelaId);

  if (ctx.rol === "JUGADOR") {
    if (!esDeLaCuenta(ctx.userId, jugador)) {
      throw new NotFoundError("Jugador no encontrado.");
    }
  } else if (ctx.rol === "DT") {
    if (!ctx.entrenadorId) throw new ForbiddenError();
    const cats = await categoriaIdsDeEntrenador(ctx.entrenadorId);
    if (!cats.includes(jugador.categoriaId)) {
      throw new NotFoundError("Jugador no encontrado.");
    }
  } else if (ctx.rol !== "ESCUELA_ADMIN" && ctx.rol !== "SUPER_ADMIN") {
    throw new ForbiddenError();
  }
  return jugador;
}

export interface ConversacionResumenDTO {
  id: string;
  asunto: string;
  jugadorId: string;
  jugadorNombre: string;
  categoriaId: string | null;
  categoriaNombre: string | null;
  ultimoMensaje: string | null;
  actualizada: string;
}

export interface MensajeDTO {
  id: string;
  cuerpo: string;
  remitenteNombre: string;
  remitenteRol: string;
  esMio: boolean;
  createdAt: string;
}

export interface ConversacionDetalleDTO {
  id: string;
  asunto: string;
  jugadorId: string;
  mensajes: MensajeDTO[];
}

/** Crea una conversación anclada a un jugador con un primer mensaje. */
export async function crearConversacion(
  ctx: AuthContext,
  jugadorId: string,
  asunto: string,
  cuerpo: string,
): Promise<{ id: string }> {
  requireRole(ctx, ["DT", "ESCUELA_ADMIN", "JUGADOR"]);
  const escuelaId = requireEscuela(ctx);
  await autorizarJugador(ctx, jugadorId);
  const conv = await crearConversacionConMensaje(
    escuelaId,
    jugadorId,
    asunto,
    ctx.userId,
    cuerpo,
  );
  await notificarOtros(ctx, jugadorId, asunto);
  return { id: conv.id };
}

export async function responder(
  ctx: AuthContext,
  conversacionId: string,
  cuerpo: string,
): Promise<void> {
  requireRole(ctx, ["DT", "ESCUELA_ADMIN", "JUGADOR"]);
  const escuelaId = requireEscuela(ctx);
  const conv = await obtenerConversacion(escuelaId, conversacionId);
  if (!conv) throw new NotFoundError("Conversación no encontrada.");
  await autorizarJugador(ctx, conv.jugadorId);
  await agregarMensaje(conversacionId, ctx.userId, cuerpo);
  await notificarOtros(ctx, conv.jugadorId, conv.asunto);
}

/** Notifica a la contraparte (padre o DT) de un nuevo mensaje. */
async function notificarOtros(
  ctx: AuthContext,
  jugadorId: string,
  asunto: string,
): Promise<void> {
  const jugador = await obtenerJugadorParaFoto(escuelaDeTrabajo(ctx), jugadorId);
  if (!jugador) return;
  // De la familia al DT: avisarle no es trivial sin su userId; se omite en Fase 1.
  const destinos = ctx.rol === "JUGADOR" ? [] : cuentasDelJugador(jugador);
  await notificar(
    destinos.filter((d) => d !== ctx.userId),
    {
      tipo: "MENSAJE",
      titulo: "Nuevo mensaje",
      cuerpo: asunto,
      url: "/jugador/mensajes",
    },
  );
}

export async function listarConversaciones(
  ctx: AuthContext,
): Promise<ConversacionResumenDTO[]> {
  const escuelaId = requireEscuela(ctx);
  let rows;
  if (ctx.rol === "JUGADOR") {
    const hijos = await listarHijos(ctx.userId);
    rows = await listarConversacionesDeJugadores(
      escuelaId,
      hijos.map((h) => h.id),
    );
  } else if (ctx.rol === "DT") {
    if (!ctx.entrenadorId) throw new ForbiddenError();
    const cats = await categoriaIdsDeEntrenador(ctx.entrenadorId);
    const jugadorIds = await jugadorIdsDeCategorias(escuelaId, cats);
    rows = await listarConversacionesDeJugadores(escuelaId, jugadorIds);
  } else if (ctx.rol === "ESCUELA_ADMIN") {
    rows = await listarConversacionesEscuela(escuelaId);
  } else {
    throw new ForbiddenError();
  }

  // Etiqueta cada conversación con el jugador y su categoría (para filtrar).
  const jugadores = await obtenerJugadoresMinimos(
    escuelaId,
    [...new Set(rows.map((c) => c.jugadorId))],
  );
  const porId = new Map(jugadores.map((j) => [j.id, j]));

  return rows.map((c) => {
    const j = porId.get(c.jugadorId);
    return {
      id: c.id,
      asunto: c.asunto,
      jugadorId: c.jugadorId,
      jugadorNombre: j ? `${j.nombre} ${j.apellido}` : "—",
      categoriaId: j?.categoriaId ?? null,
      categoriaNombre: j?.categoria.nombre ?? null,
      ultimoMensaje: c.mensajes[0]?.cuerpo ?? null,
      actualizada: c.updatedAt.toISOString(),
    };
  });
}

export async function obtenerConversacionDetalle(
  ctx: AuthContext,
  conversacionId: string,
): Promise<ConversacionDetalleDTO> {
  const escuelaId = requireEscuela(ctx);
  const conv = await obtenerConversacion(escuelaId, conversacionId);
  if (!conv) throw new NotFoundError("Conversación no encontrada.");
  await autorizarJugador(ctx, conv.jugadorId);
  await marcarMensajesLeidos(conversacionId, ctx.userId);
  return {
    id: conv.id,
    asunto: conv.asunto,
    jugadorId: conv.jugadorId,
    mensajes: conv.mensajes.map((m) => ({
      id: m.id,
      cuerpo: m.cuerpo,
      remitenteNombre: m.remitente.nombre,
      remitenteRol: m.remitente.rol,
      esMio: m.remitenteId === ctx.userId,
      createdAt: m.createdAt.toISOString(),
    })),
  };
}

// --- Anuncios ---

export async function publicarAnuncio(
  ctx: AuthContext,
  data: {
    categoriaId?: string;
    titulo: string;
    cuerpo: string;
    visibleJugador?: boolean;
    fijado?: boolean;
    caducaEn?: Date | null;
  },
): Promise<void> {
  requireRole(ctx, ["DT", "ESCUELA_ADMIN"]);
  const escuelaId = requireEscuela(ctx);
  // El DT solo publica en sus categorías; la escuela puede global o por categoría
  // (pero si elige una, tiene que ser DE SU escuela: sin esto, un ESCUELA_ADMIN
  // podía pasar el categoriaId de OTRA escuela a mano y el anuncio quedaba
  // "filtrado" hacia esa otra escuela).
  if (ctx.rol === "DT") {
    if (!ctx.entrenadorId) throw new ForbiddenError();
    const cats = await categoriaIdsDeEntrenador(ctx.entrenadorId);
    if (!data.categoriaId || !cats.includes(data.categoriaId)) {
      throw new ForbiddenError();
    }
  } else if (data.categoriaId) {
    const cuenta = await contarCategoriasDeEscuela(escuelaId, [data.categoriaId]);
    if (cuenta !== 1) throw new ForbiddenError();
  }
  await crearAnuncio(escuelaId, {
    categoriaId: data.categoriaId || null,
    autorRol: ctx.rol,
    autorId: ctx.userId,
    titulo: data.titulo,
    cuerpo: data.cuerpo,
    visibleJugador: data.visibleJugador,
    fijado: data.fijado,
    caducaEn: data.caducaEn ?? null,
  });
}

export interface AnuncioDTO {
  id: string;
  categoriaId: string | null;
  autorRol: string;
  /** Nombre de quién lo publicó; null si es un anuncio viejo sin autor guardado. */
  autorNombre: string | null;
  titulo: string;
  cuerpo: string;
  visibleJugador: boolean;
  fijado: boolean;
  /** Vencimiento (ISO) o null si no vence. */
  caducaEn: string | null;
  /** Ya venció. Se decide en el servidor: con el reloj del navegador podría diferir al hidratar. */
  caducado: boolean;
  createdAt: string;
}

/**
 * Elimina un anuncio. El DT solo puede borrar los de SUS categorías (no los
 * globales de la escuela ni los de otras categorías); la escuela, cualquiera del
 * tenant. Auditado.
 */
export async function eliminarAnuncio(
  ctx: AuthContext,
  anuncioId: string,
): Promise<void> {
  requireRole(ctx, ["DT", "ESCUELA_ADMIN"]);
  const escuelaId = requireEscuela(ctx);
  const anuncio = await obtenerAnuncio(escuelaId, anuncioId);
  if (!anuncio) throw new NotFoundError("Anuncio no encontrado.");

  if (ctx.rol === "DT") {
    if (!ctx.entrenadorId) throw new ForbiddenError();
    const cats = await categoriaIdsDeEntrenador(ctx.entrenadorId);
    if (!anuncio.categoriaId || !cats.includes(anuncio.categoriaId)) {
      throw new ForbiddenError();
    }
  }

  await borrarAnuncio(escuelaId, anuncioId);
  await registrarAuditoria(ctx, {
    accion: "ELIMINAR_ANUNCIO",
    entidad: "Anuncio",
    entidadId: anuncioId,
    escuelaId,
  });
}

export async function listarAnuncios(ctx: AuthContext): Promise<AnuncioDTO[]> {
  const escuelaId = requireEscuela(ctx);
  let rows;
  if (ctx.rol === "DT") {
    if (!ctx.entrenadorId) throw new ForbiddenError();
    const cats = await categoriaIdsDeEntrenador(ctx.entrenadorId);
    rows = await listarAnunciosParaCategorias(escuelaId, cats);
  } else if (ctx.rol === "ESCUELA_ADMIN") {
    rows = await listarAnunciosEscuela(escuelaId);
  } else {
    throw new ForbiddenError();
  }
  // Resolvemos el nombre del autor en un solo lookup por los ids presentes.
  const autorIds = [...new Set(rows.map((a) => a.autorId).filter((id): id is string => !!id))];
  const nombres = new Map(
    (autorIds.length ? await nombresDeUsuarios(autorIds) : []).map((u) => [u.id, u.nombre]),
  );
  const ahora = new Date();
  return rows.map((a) => ({
    id: a.id,
    categoriaId: a.categoriaId,
    autorRol: a.autorRol,
    autorNombre: a.autorId ? nombres.get(a.autorId) ?? null : null,
    titulo: a.titulo,
    cuerpo: a.cuerpo,
    visibleJugador: a.visibleJugador,
    fijado: a.fijado,
    caducaEn: a.caducaEn?.toISOString() ?? null,
    caducado: a.caducaEn != null && a.caducaEn <= ahora,
    createdAt: a.createdAt.toISOString(),
  }));
}
