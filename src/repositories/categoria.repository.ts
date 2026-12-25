import { cache } from "react";
import { db } from "@/lib/db";

// Repositorio de categorías (Capa 4). Firma con escuelaId (multi-tenant).
/** `cache()`: una lectura por render aunque la pidan varios servicios. */
export const listarCategorias = cache((escuelaId: string) =>
  db.categoria.findMany({
    where: { escuelaId },
    orderBy: { nombre: "asc" },
    include: { _count: { select: { jugadores: true } } },
  }),
);

export function contarCategoriasDeEscuela(escuelaId: string, ids: string[]) {
  return db.categoria.count({ where: { escuelaId, id: { in: ids } } });
}
