import type { AuthContext } from "@/lib/auth/context";
import { requirePermiso } from "@/lib/auth/guards";
import {
  contarEscuelas,
  contarAltasEscuelas,
  leadsPorEstado,
  contarJugadores,
  fechasDeEvaluaciones,
  contarEventosProximos,
  contarCuotasSinPagar,
  contarAccionesSoporte,
} from "@/repositories/admin-metrics.repository";
import { listarAuditGlobal } from "@/repositories/audit.repository";
import { hoyISO } from "@/lib/fecha-calendario";
import { inicioDeActividad, semanasDeActividad, type SemanaActividad } from "@/lib/panel-plataforma";
import { ESTADOS_LEAD, type EstadoLead } from "@/types";

// Servicio del dashboard de salud de la plataforma (Capa 3, solo SUPER_ADMIN).
// Solo lectura y solo agregados: no expone ninguna acción de escritura.

const ACCIONES_EN_INICIO = 6;

export interface AccionAuditadaDTO {
  id: string;
  actorRol: string;
  accion: string;
  entidad: string;
  escuelaId: string | null;
  motivo: string | null;
  createdAt: string;
}

export interface SaludPlataformaDTO {
  escuelas: { activas: number; inactivas: number };
  altasEscuelas30d: number;
  leadsPorEstado: Record<EstadoLead, number>;
  jugadores: { total: number; activos: number };
  evaluacionesPorSemana: SemanaActividad[];
  eventosProximos7d: number;
  cuotasSinPagar: { cuotas: number; escuelas: number };
  accionesSoporte7d: number;
  ultimasAcciones: AccionAuditadaDTO[];
}

/** Período de facturación actual, "YYYY-MM" en la zona de la escuela (como Membresia.periodo). */
function periodoActual(): string {
  return hoyISO().slice(0, 7);
}

/**
 * Salud agregada de toda la plataforma para el SUPER_ADMIN. Son métricas
 * cross-tenant por diseño (NO pasan por assertTenant) y NO incluyen ninguna
 * acción de escritura sobre datos de un tenant. Para bajar al detalle de una
 * escuela, el camino es abrir una sesión de soporte (M2).
 */
export async function obtenerSaludPlataforma(
  ctx: AuthContext,
): Promise<SaludPlataformaDTO> {
  requirePermiso(ctx, "VER_AUDITORIA");

  const [escuelas, altas, leads, jugadores, evaluaciones, eventos, cuotasSinPagar, soporte, audit] =
    await Promise.all([
      contarEscuelas(),
      contarAltasEscuelas(30),
      leadsPorEstado(),
      contarJugadores(),
      fechasDeEvaluaciones(inicioDeActividad()),
      contarEventosProximos(7),
      contarCuotasSinPagar(periodoActual()),
      contarAccionesSoporte(7),
      listarAuditGlobal({ take: ACCIONES_EN_INICIO }),
    ]);

  const leadsMap = Object.fromEntries(
    ESTADOS_LEAD.map((e) => [e, 0]),
  ) as Record<EstadoLead, number>;
  for (const row of leads) leadsMap[row.estado as EstadoLead] = row._count._all;

  return {
    escuelas,
    altasEscuelas30d: altas,
    leadsPorEstado: leadsMap,
    jugadores,
    evaluacionesPorSemana: semanasDeActividad(evaluaciones),
    eventosProximos7d: eventos,
    cuotasSinPagar,
    accionesSoporte7d: soporte,
    ultimasAcciones: audit.rows.map((a) => ({
      id: a.id,
      actorRol: a.actorRol,
      accion: a.accion,
      entidad: a.entidad,
      escuelaId: a.escuelaId,
      motivo: a.motivo,
      createdAt: a.createdAt.toISOString(),
    })),
  };
}
