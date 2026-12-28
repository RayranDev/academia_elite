import { cache } from "react";
import { db } from "@/lib/db";

/** Id del entrenador que corresponde a este usuario, si lo es. */
export async function entrenadorIdDeUsuario(userId: string): Promise<string | null> {
  // tenant-global: identidad de la sesión, por clave única (userId)
  const entrenador = await db.entrenador.findUnique({
    where: { userId },
    select: { id: true },
  });
  return entrenador?.id ?? null;
}

/**
 * Ids de las categorías asignadas a un entrenador (para acotar sus consultas).
 * `cache()`: cada servicio del DT lo pide; se lee una sola vez por render.
 */
export const categoriaIdsDeEntrenador = cache(
  async (entrenadorId: string): Promise<string[]> => {
    const rows = await db.entrenadorCategoria.findMany({
      where: { entrenadorId },
      select: { categoriaId: true },
    });
    return rows.map((r) => r.categoriaId);
  },
);

/** Un entrenador asignado a una categoría (para imputar evaluaciones del SA). */
export async function entrenadorDeCategoria(
  categoriaId: string,
): Promise<string | null> {
  const row = await db.entrenadorCategoria.findFirst({
    where: { categoriaId },
    select: { entrenadorId: true },
  });
  return row?.entrenadorId ?? null;
}

/** Categorías (id + nombre) asignadas a un entrenador. */
export async function categoriasDeEntrenador(entrenadorId: string) {
  const rows = await db.entrenadorCategoria.findMany({
    where: { entrenadorId },
    include: { categoria: { select: { id: true, nombre: true } } },
    orderBy: { categoria: { nombre: "asc" } },
  });
  return rows.map((r) => r.categoria);
}

// Repositorio de entrenadores/DT (Capa 4). Firma con escuelaId (multi-tenant).
/** Usuario (rol DT), entrenador y sus categorías: todo o nada. */
export function crearEntrenadorConUsuario(
  escuelaId: string,
  data: { email: string; passwordHash: string; nombre: string; categoriaIds: string[] },
) {
  return db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        debeCambiarClave: true,
        email: data.email,
        passwordHash: data.passwordHash,
        nombre: data.nombre,
        rol: "DT",
        escuelaId,
      },
    });
    const entrenador = await tx.entrenador.create({
      data: { userId: user.id, escuelaId },
    });
    await tx.entrenadorCategoria.createMany({
      data: data.categoriaIds.map((categoriaId) => ({
        entrenadorId: entrenador.id,
        categoriaId,
      })),
    });
    return entrenador;
  });
}

export function listarEntrenadores(escuelaId: string) {
  return db.entrenador.findMany({
    where: { escuelaId },
    include: {
      user: { select: { id: true, nombre: true, email: true, activo: true } },
      categorias: { include: { categoria: { select: { id: true, nombre: true } } } },
    },
    orderBy: { user: { nombre: "asc" } },
  });
}

export function obtenerEntrenador(escuelaId: string, id: string) {
  return db.entrenador.findFirst({
    where: { id, escuelaId },
    include: {
      user: { select: { id: true, nombre: true, email: true, activo: true } },
      categorias: { select: { categoriaId: true } },
    },
  });
}

/** Sustituye las categorías asignadas a un entrenador (atómico). */
export function reemplazarCategoriasEntrenador(
  entrenadorId: string,
  categoriaIds: string[],
) {
  return db.$transaction([
    db.entrenadorCategoria.deleteMany({ where: { entrenadorId } }),
    db.entrenadorCategoria.createMany({
      data: categoriaIds.map((categoriaId) => ({ entrenadorId, categoriaId })),
    }),
  ]);
}
