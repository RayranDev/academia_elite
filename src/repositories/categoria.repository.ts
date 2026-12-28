import { cache } from "react";
import { db } from "@/lib/db";
import type { FilaRangoFisico } from "@/lib/stats-engine";

// Repositorio de categorías (Capa 4). Firma con escuelaId (multi-tenant).
/** `cache()`: una lectura por render aunque la pidan varios servicios. */
export const listarCategorias = cache((escuelaId: string) =>
  db.categoria.findMany({
    where: { escuelaId },
    orderBy: { nombre: "asc" },
    include: { _count: { select: { jugadores: true } } },
  }),
);

/** La categoría nace con su calibración física: las dos filas o ninguna. */
export function crearCategoriaConRangos(
  escuelaId: string,
  data: { nombre: string; anioDesde?: number | null; anioHasta?: number | null },
  rangos: FilaRangoFisico,
) {
  return db.$transaction(async (tx) => {
    const categoria = await tx.categoria.create({ data: { escuelaId, ...data } });
    await tx.categoriaRangoFisico.create({
      data: { escuelaId, categoriaId: categoria.id, ...rangos },
    });
    return categoria;
  });
}

export function contarCategoriasDeEscuela(escuelaId: string, ids: string[]) {
  return db.categoria.count({ where: { escuelaId, id: { in: ids } } });
}
