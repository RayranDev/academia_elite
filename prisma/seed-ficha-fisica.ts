import type { PrismaClient } from "../src/generated/prisma/client";

/**
 * Estatura, peso y lesiones de DEMO para un jugador con autorización de salud.
 * Solo lo usan los seeds de demostración: los datos son inventados.
 */

const DIA = 24 * 60 * 60 * 1000;

/** Día de almanaque (medianoche UTC) de hace `dias` días. */
function diaHace(dias: number): Date {
  return new Date(`${new Date(Date.now() - dias * DIA).toISOString().slice(0, 10)}T00:00:00.000Z`);
}

export async function sembrarFichaFisica(
  db: PrismaClient,
  datos: {
    escuelaId: string;
    jugadorId: string;
    registradaPorId: string;
    /** [días atrás, estatura en cm, peso en kg] */
    mediciones: [number, number, number][];
    lesion?: { zona: string; descripcion: string; inicio: number; regreso: number };
  },
): Promise<void> {
  const { escuelaId, jugadorId, registradaPorId, lesion } = datos;
  await db.medicionCorporal.createMany({
    data: datos.mediciones.map(([dias, estaturaCm, pesoKg]) => ({
      escuelaId,
      jugadorId,
      registradaPorId,
      fecha: diaHace(dias),
      estaturaCm,
      pesoKg,
    })),
  });
  if (!lesion) return;
  await db.lesionJugador.create({
    data: {
      escuelaId,
      jugadorId,
      registradaPorId,
      zona: lesion.zona,
      descripcion: lesion.descripcion,
      fechaInicio: diaHace(lesion.inicio),
      fechaRegreso: diaHace(lesion.regreso),
    },
  });
}
