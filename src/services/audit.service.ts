import type { AuthContext } from "@/lib/auth/context";
import { requirePermiso } from "@/lib/auth/guards";
import { rangoDeFiltro } from "@/lib/fecha-calendario";
import {
  crearAuditGlobal,
  listarAuditGlobal,
  facetasAuditGlobal,
  type CrearAuditInput,
} from "@/repositories/audit.repository";
import { nombresDeEscuelas } from "@/repositories/escuela.repository";
import { nombresDeUsuarios } from "@/repositories/user.repository";

export interface AuditDTO {
  id: string;
  actorRol: string;
  /** null si la cuenta ya no existe. */
  actorNombre: string | null;
  accion: string;
  entidad: string;
  entidadId: string;
  escuelaId: string | null;
  /** null si la acción es de plataforma o la escuela ya no existe. */
  escuelaNombre: string | null;
  motivo: string | null;
  createdAt: string;
}

/** Registra una acción sensible (AGENTS.md §5). */
export async function registrarAuditoria(
  ctx: AuthContext,
  input: Omit<CrearAuditInput, "actorId" | "actorRol">,
): Promise<void> {
  await crearAuditGlobal({
    actorId: ctx.userId,
    actorRol: ctx.rol,
    ...input,
  });
}

export interface FiltrosAuditoria {
  escuelaId?: string;
  accion?: string;
  entidad?: string;
  actorRol?: string;
  /** Fechas en formato "yyyy-MM-dd" (las envía el form de la vista). */
  desde?: string;
  hasta?: string;
  pagina?: number;
  porPagina?: number;
}

export interface PaginaAuditoria {
  registros: AuditDTO[];
  total: number;
  pagina: number;
  porPagina: number;
  totalPaginas: number;
  facetas: { acciones: string[]; entidades: string[]; roles: string[] };
}

const POR_PAGINA_DEFAULT = 50;

/**
 * Lista el AuditLog paginado y con filtros (solo SUPER_ADMIN). Devuelve también
 * las facetas (valores distintos de acción/entidad/rol) para poblar los filtros
 * de la vista, y el total para calcular la paginación.
 */
export async function listarAuditoria(
  ctx: AuthContext,
  filtros: FiltrosAuditoria = {},
): Promise<PaginaAuditoria> {
  requirePermiso(ctx, "VER_AUDITORIA");
  const porPagina = Math.min(Math.max(1, filtros.porPagina ?? POR_PAGINA_DEFAULT), 200);
  const pagina = Math.max(1, filtros.pagina ?? 1);

  const [{ rows, total }, facetas] = await Promise.all([
    listarAuditGlobal({
      escuelaId: filtros.escuelaId,
      accion: filtros.accion,
      entidad: filtros.entidad,
      actorRol: filtros.actorRol,
      ...rangoDeFiltro(filtros.desde, filtros.hasta),
      skip: (pagina - 1) * porPagina,
      take: porPagina,
    }),
    facetasAuditGlobal(),
  ]);

  // Una página que ya no existe muestra la última, no «sin registros».
  const totalPaginas = Math.max(1, Math.ceil(total / porPagina));
  if (pagina > totalPaginas) {
    return listarAuditoria(ctx, { ...filtros, pagina: totalPaginas });
  }

  const [actores, escuelas] = await Promise.all([
    nombresDeUsuarios([...new Set(rows.map((r) => r.actorId))]),
    nombresDeEscuelas([
      ...new Set(rows.map((r) => r.escuelaId).filter((id): id is string => !!id)),
    ]),
  ]);
  const nombreActor = new Map(actores.map((a) => [a.id, a.nombre]));
  const nombreEscuela = new Map(escuelas.map((e) => [e.id, e.nombre]));

  return {
    registros: rows.map((r) => ({
      id: r.id,
      actorRol: r.actorRol,
      actorNombre: nombreActor.get(r.actorId) ?? null,
      accion: r.accion,
      entidad: r.entidad,
      entidadId: r.entidadId,
      escuelaId: r.escuelaId,
      escuelaNombre: r.escuelaId ? (nombreEscuela.get(r.escuelaId) ?? null) : null,
      motivo: r.motivo,
      createdAt: r.createdAt.toISOString(),
    })),
    total,
    pagina,
    porPagina,
    totalPaginas,
    facetas,
  };
}
