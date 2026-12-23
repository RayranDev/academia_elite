import type { AuthContext } from "@/lib/auth/context";
import { requireRole, requireEscuela, assertTenant } from "@/lib/auth/guards";
import { ValidationError, NotFoundError } from "@/lib/errors";
import ExcelJS from "exceljs";
import { hoyISO, diaEscuelaDe, diaAFormatoLatino } from "@/lib/fecha-calendario";
import { juegaDeLocal } from "@/lib/eventos/localia";
import { protegerCelda } from "@/lib/xlsx";
import { obtenerEscuela } from "@/repositories/escuela.repository";
import { partidosParaExport } from "@/repositories/gestion-deportiva.repository";
import { registrarAuditoria } from "@/services/audit.service";

/**
 * Exporta los resultados de partidos a Excel (PLAN-UX-DT PR-5 §5.1). Hoja 1:
 * un partido por fila (fecha, categoría, rival, local/visita, marcador y R/E/G).
 * Hoja 2: la línea individual de cada jugador por partido. Escuela (su tenant) y
 * Súper Admin (con sesión de soporte).
 */

const CABECERAS_PARTIDOS = [
  "Fecha",
  "Categoría",
  "Partido",
  "Condición",
  "Marcador",
  "Resultado",
] as const;

const CABECERAS_STATS = [
  "Fecha",
  "Categoría",
  "Partido",
  "Jugador",
  "Goles",
  "Asistencias",
  "Amarillas",
  "Roja",
  "Azul",
] as const;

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

/** Resultado desde la óptica del equipo propio. */
function signoResultado(
  propio: number,
  ajeno: number,
): "Ganó" | "Empató" | "Perdió" {
  if (propio > ajeno) return "Ganó";
  if (propio < ajeno) return "Perdió";
  return "Empató";
}

export async function exportarResultados(
  ctx: AuthContext,
  opciones: { escuelaId?: string } = {},
): Promise<{ filename: string; buffer: Buffer }> {
  const escuelaId = escuelaObjetivo(ctx, opciones.escuelaId);
  const escuela = await obtenerEscuela(escuelaId);
  if (!escuela) throw new NotFoundError("Escuela no encontrada.");

  await registrarAuditoria(ctx, {
    accion: "EXPORT_RESULTADOS",
    entidad: "Evento",
    entidadId: escuelaId,
    escuelaId,
  });

  const partidos = await partidosParaExport(escuelaId);

  const wb = new ExcelJS.Workbook();
  wb.creator = "Academia Élite";
  wb.created = new Date();

  const wsP = wb.addWorksheet("Partidos");
  wsP.addRow([...CABECERAS_PARTIDOS]);
  wsP.getRow(1).font = { bold: true };

  const wsS = wb.addWorksheet("Estadísticas");
  wsS.addRow([...CABECERAS_STATS]);
  wsS.getRow(1).font = { bold: true };

  for (const p of partidos) {
    const { resultadoLocal: local, resultadoVisitante: visitante } = p;
    // Un resultado a medias no es un resultado: tampoco se muestra en pantalla.
    if (local === null || visitante === null) continue;
    const fecha = diaAFormatoLatino(diaEscuelaDe(new Date(p.inicio)));
    const deLocal = juegaDeLocal(p.esLocal);
    const nombrePartido = p.rival
      ? `${deLocal ? "vs" : "@"} ${p.rival}`
      : p.titulo;
    // El marcador se muestra desde la óptica propia: mi equipo primero.
    const propio = deLocal ? local : visitante;
    const ajeno = deLocal ? visitante : local;

    wsP.addRow([
      fecha,
      protegerCelda(p.categoria.nombre),
      protegerCelda(nombrePartido),
      deLocal ? "Local" : "Visitante",
      `${propio}-${ajeno}`,
      signoResultado(propio, ajeno),
    ]);

    for (const s of p.estadisticas) {
      wsS.addRow([
        fecha,
        protegerCelda(p.categoria.nombre),
        protegerCelda(nombrePartido),
        protegerCelda(`${s.jugador.apellido}, ${s.jugador.nombre}`),
        s.goles,
        s.asistencias,
        s.amarillas,
        s.roja ? "Sí" : "",
        s.azul ? "Sí" : "",
      ]);
    }
  }

  wsP.columns.forEach((c) => {
    c.width = 18;
  });
  wsS.columns.forEach((c) => {
    c.width = 16;
  });

  const buf = await wb.xlsx.writeBuffer();
  const fecha = hoyISO().replace(/-/g, "");
  return {
    filename: `resultados-${escuela.slug}-${fecha}.xlsx`,
    buffer: Buffer.from(buf),
  };
}
