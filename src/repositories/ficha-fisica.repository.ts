import { db } from "@/lib/db";
import { datosDeAuditoria, type CrearAuditInput } from "@/repositories/audit.repository";

// Repositorio de la ficha física (datos de salud). Todo filtra por escuela y
// jugador; el consentimiento lo decide el servicio. `soloFamilia` limita la
// operación a lo que cargó la familia.

const origen = (soloFamilia: boolean) => (soloFamilia ? { porFamilia: true } : {});

export function listarMediciones(escuelaId: string, jugadorId: string) {
  return db.medicionCorporal.findMany({
    where: { escuelaId, jugadorId },
    select: { id: true, fecha: true, estaturaCm: true, pesoKg: true, porFamilia: true },
    orderBy: { fecha: "desc" },
  });
}

export function crearMedicion(
  escuelaId: string,
  data: {
    jugadorId: string;
    fecha: Date;
    estaturaCm: number | null;
    pesoKg: number | null;
    porFamilia: boolean;
    registradaPorId: string;
  },
) {
  return db.medicionCorporal.create({ data: { escuelaId, ...data } });
}

export function eliminarMedicion(
  escuelaId: string,
  jugadorId: string,
  id: string,
  soloFamilia: boolean,
) {
  return db.medicionCorporal.deleteMany({
    where: { id, escuelaId, jugadorId, ...origen(soloFamilia) },
  });
}

export function listarLesiones(escuelaId: string, jugadorId: string) {
  return db.lesionJugador.findMany({
    where: { escuelaId, jugadorId },
    select: {
      id: true,
      zona: true,
      descripcion: true,
      fechaInicio: true,
      fechaRegreso: true,
      porFamilia: true,
    },
    orderBy: { fechaInicio: "desc" },
  });
}

export function obtenerLesion(
  escuelaId: string,
  jugadorId: string,
  id: string,
  soloFamilia: boolean,
) {
  return db.lesionJugador.findFirst({
    where: { id, escuelaId, jugadorId, ...origen(soloFamilia) },
    select: { id: true, fechaInicio: true, fechaRegreso: true },
  });
}

export function crearLesion(
  escuelaId: string,
  data: {
    jugadorId: string;
    zona: string;
    descripcion: string;
    fechaInicio: Date;
    fechaRegreso: Date | null;
    porFamilia: boolean;
    registradaPorId: string;
  },
) {
  return db.lesionJugador.create({ data: { escuelaId, ...data } });
}

/** Solo cierra una lesión todavía activa (compare-and-set). */
export function registrarRegresoLesion(
  escuelaId: string,
  jugadorId: string,
  id: string,
  fechaRegreso: Date,
  soloFamilia: boolean,
) {
  return db.lesionJugador.updateMany({
    where: { id, escuelaId, jugadorId, fechaRegreso: null, ...origen(soloFamilia) },
    data: { fechaRegreso },
  });
}

export function eliminarLesion(
  escuelaId: string,
  jugadorId: string,
  id: string,
  soloFamilia: boolean,
) {
  return db.lesionJugador.deleteMany({
    where: { id, escuelaId, jugadorId, ...origen(soloFamilia) },
  });
}

/** Ficha médica, medidas y lesiones de un jugador, y su auditoría: todo o nada. */
export function borrarHistorialDeSalud(
  escuelaId: string,
  jugadorId: string,
  auditoria: CrearAuditInput,
) {
  return db.$transaction(async (tx) => {
    await tx.jugador.updateMany({
      where: { id: jugadorId, escuelaId },
      data: {
        eps: null,
        rh: null,
        alergias: null,
        condicionesMedicas: null,
        aptoMedicoVence: null,
      },
    });
    await tx.medicionCorporal.deleteMany({ where: { escuelaId, jugadorId } });
    await tx.lesionJugador.deleteMany({ where: { escuelaId, jugadorId } });
    await tx.auditLog.create({ data: datosDeAuditoria(auditoria) });
  });
}
