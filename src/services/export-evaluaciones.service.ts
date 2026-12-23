import ExcelJS from "exceljs";
import type { AuthContext } from "@/lib/auth/context";
import { requireRole, requireEscuela, assertTenant } from "@/lib/auth/guards";
import { ValidationError, NotFoundError } from "@/lib/errors";
import { hoyISO, diaEscuelaDe, diaAFormatoLatino } from "@/lib/fecha-calendario";
import { etiquetaNivel } from "@/lib/nivel";
import { protegerCelda } from "@/lib/xlsx";
import {
  listarJugadoresGestion,
  ultimasStatsPorJugadores,
} from "@/repositories/jugador.repository";
import { obtenerEscuela } from "@/repositories/escuela.repository";
import { registrarAuditoria } from "@/services/audit.service";
import { evaluacionVencida } from "@/lib/evaluacion";

/**
 * Exporta el OVR y estado de evaluación de todos los jugadores de la escuela
 * a Excel. Solo ESCUELA_ADMIN y SUPER_ADMIN. Las celdas con datos de usuario
 * se protegen contra inyección de fórmulas (CSV/Excel injection).
 */
const CABECERAS = [
  "Apellido",
  "Nombre",
  "Categoría",
  "Posición",
  "OVR",
  "Nivel",
  "Última evaluación",
  "Estado evaluación",
] as const;

interface FilaExport {
  apellido: string;
  nombre: string;
  categoria: string;
  posicion: string;
  ovr: number | string;
  nivel: string;
  ultimaEvaluacion: string;
  estadoEvaluacion: string;
}

function escuelaObjetivo(ctx: AuthContext, escuelaId?: string): string {
  requireRole(ctx, ["ESCUELA_ADMIN", "SUPER_ADMIN"]);
  if (ctx.rol === "SUPER_ADMIN") {
    if (!escuelaId) throw new ValidationError("Falta la escuela.");
    // PII de un tenant: el SA solo accede con sesión de soporte activa (M2).
    assertTenant(ctx, escuelaId);
    return escuelaId;
  }
  return requireEscuela(ctx);
}

/** Genera el .xlsx con evaluaciones/OVR de todos los jugadores de la escuela. */
export async function exportarEvaluaciones(
  ctx: AuthContext,
  escuelaId?: string,
): Promise<{ filename: string; buffer: Buffer }> {
  const id = escuelaObjetivo(ctx, escuelaId);

  // Fetch en paralelo: escuela y jugadores (todos los estados).
  const [escuela, jugadoresGestion] = await Promise.all([
    obtenerEscuela(id),
    listarJugadoresGestion(id, {
      estados: ["PENDIENTE", "ACTIVO", "INACTIVO"],
    }),
  ]);

  if (!escuela) throw new NotFoundError("Escuela no encontrada.");

  // Descarga de datos de menores → AuditLog (§5.1).
  await registrarAuditoria(ctx, {
    accion: "EXPORT_EVALUACIONES",
    entidad: "Evaluacion",
    entidadId: id,
    escuelaId: id,
  });

  // Última carta de CADA jugador (incluye INACTIVO/PENDIENTE que sí fueron
  // evaluados y no aparecen en listarPlantilla). El repositorio ya devuelve una
  // sola fila por jugador, la vigente — la misma que muestra la carta.
  const statsRows = await ultimasStatsPorJugadores(
    id,
    jugadoresGestion.map((j) => j.id),
  );
  const statsMap = new Map(statsRows.map((s) => [s.jugadorId, s]));

  const frecuencia = escuela.frecuenciaEvaluacionDias ?? 30;
  const ahora = Date.now();

  const filas: FilaExport[] = jugadoresGestion.map((j) => {
    const stats = statsMap.get(j.id) ?? null;

    let estadoEvaluacion: string;
    let ultimaEvaluacion: string;
    let ovr: number | string;
    let nivel: string;

    if (!stats) {
      estadoEvaluacion = "Sin evaluar";
      ultimaEvaluacion = "—";
      ovr = "—";
      nivel = "—";
    } else {
      // Punto único de la regla de vencimiento, compartido con el dashboard y la
      // plantilla del DT: si se duplica acá, el Excel vuelve a divergir.
      const vencida = evaluacionVencida(stats.fecha, frecuencia, ahora);
      estadoEvaluacion = vencida ? "Vencida" : "Al día";
      ultimaEvaluacion = diaAFormatoLatino(diaEscuelaDe(stats.fecha));
      ovr = stats.ovr;
      nivel = etiquetaNivel(stats.nivel);
    }

    return {
      apellido: j.apellido,
      nombre: j.nombre,
      categoria: j.categoria.nombre,
      posicion: j.posicion,
      ovr,
      nivel,
      ultimaEvaluacion,
      estadoEvaluacion,
    };
  });

  const wb = new ExcelJS.Workbook();
  wb.creator = "Academia Élite";
  wb.created = new Date();
  const ws = wb.addWorksheet("Evaluaciones");
  ws.addRow([...CABECERAS]);
  ws.getRow(1).font = { bold: true };

  for (const f of filas) {
    ws.addRow([
      protegerCelda(f.apellido),
      protegerCelda(f.nombre),
      protegerCelda(f.categoria),
      f.posicion,
      f.ovr,
      f.nivel,
      f.ultimaEvaluacion,
      f.estadoEvaluacion,
    ]);
  }

  ws.columns.forEach((c) => {
    c.width = 20;
  });

  const buf = await wb.xlsx.writeBuffer();
  const fecha = hoyISO().replace(/-/g, "");
  return {
    filename: `evaluaciones-${escuela.slug}-${fecha}.xlsx`,
    buffer: Buffer.from(buf),
  };
}
