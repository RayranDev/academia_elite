/**
 * Ficha física del jugador: estatura, peso, lesiones y pie hábil.
 *
 * Estatura, peso y lesiones son DATOS DE SALUD de un menor (HABEAS-DATA.md): sin
 * la autorización de la familia (`saludAutorizada`) no se guardan, no se borran y
 * ni siquiera se consultan. Lo ya guardado se conserva oculto, igual que el resto
 * de la ficha médica. El pie hábil es un dato deportivo y no depende de ella.
 * La cuenta de la familia necesita además el correo verificado.
 *
 * Registran el DT (solo sus categorías), la escuela y la familia (solo sus
 * propios jugadores); el Súper Admin, dentro de una sesión de soporte. Cada
 * registro dice quién lo cargó, y la familia solo corrige o elimina lo suyo.
 */
import type { AuthContext } from "@/lib/auth/context";
import {
  assertMotivoSoporte,
  assertSoportePuedeEscribir,
  assertTenant,
  requireEscuela,
  requireRole,
} from "@/lib/auth/guards";
import { ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import { diaDeISO } from "@/lib/fecha-calendario";
import {
  resumirMedida,
  separarLesiones,
  type LesionDTO,
  type LesionesSeparadas,
  type MedicionDTO,
  type ResumenMedida,
} from "@/lib/ficha-fisica";
import { aPieHabil } from "@/lib/mappers/pie-habil";
import { saludAutorizada } from "@/lib/salud-autorizacion";
import type {
  LesionInput,
  MedicionInput,
  RegresoLesionInput,
} from "@/lib/validators/ficha-fisica";
import * as repo from "@/repositories/ficha-fisica.repository";
import {
  actualizarPieHabilJugador,
  obtenerJugador,
} from "@/repositories/jugador.repository";
import { registrarAuditoria } from "@/services/audit.service";
import { categoriasDelDt } from "@/services/dt-scope";
import {
  cargarJugadorPropio,
  exigirCorreoVerificado,
} from "@/services/jugador-propio";
import type { PieHabil, Rol, ZonaLesion } from "@/types";

export interface FichaFisicaDTO {
  jugadorId: string;
  nombre: string;
  pieHabil: PieHabil | null;
  saludAutorizada: boolean;
  estatura: ResumenMedida | null;
  peso: ResumenMedida | null;
  mediciones: MedicionDTO[]; // la más reciente primero
  lesiones: LesionesSeparadas;
}

const ROLES_PERSONAL: Rol[] = ["DT", "ESCUELA_ADMIN", "SUPER_ADMIN"];
const ROLES_REGISTRO: Rol[] = [...ROLES_PERSONAL, "JUGADOR"];
const SIN_CONSENTIMIENTO =
  "La familia no ha autorizado el tratamiento de los datos de salud de este jugador.";
const SIN_CONSENTIMIENTO_FAMILIA = "Primero autoriza el tratamiento de los datos de salud.";
const NO_ENCONTRADO = "Jugador no encontrado.";

/** Lo que este módulo necesita saber de un jugador, venga de donde venga. */
interface JugadorFicha {
  id: string;
  escuelaId: string;
  nombre: string;
  apellido: string;
  estado: string;
  pieHabil: string | null;
  autorizaDatosSalud: boolean;
  saludDecididaPorFamiliaEn: Date | null;
  fechaNacimiento: Date;
}

/** Jugador que este usuario (personal de la escuela o soporte) puede ver. */
async function cargarComoStaff(ctx: AuthContext, jugadorId: string): Promise<JugadorFicha> {
  requireRole(ctx, ROLES_PERSONAL);
  let escuelaId: string;
  let categoriaIds: string[] | null = null;
  if (ctx.rol === "DT") {
    ({ escuelaId, categoriaIds } = await categoriasDelDt(ctx));
  } else if (ctx.rol === "SUPER_ADMIN") {
    if (!ctx.soporte) throw new ForbiddenError("Abre una sesión de soporte.");
    escuelaId = ctx.soporte.escuelaId;
  } else {
    escuelaId = requireEscuela(ctx);
  }

  const jugador = await obtenerJugador(escuelaId, jugadorId);
  if (
    !jugador ||
    jugador.estado === "ELIMINADO" ||
    (categoriaIds && !categoriaIds.includes(jugador.categoriaId))
  ) {
    throw new NotFoundError(NO_ENCONTRADO);
  }
  assertTenant(ctx, jugador.escuelaId);
  return jugador;
}

/** Jugador sobre el que escribe el personal. La sesión de soporte exige motivo. */
async function cargarParaEscribir(ctx: AuthContext, jugadorId: string) {
  requireRole(ctx, ROLES_PERSONAL);
  assertSoportePuedeEscribir(ctx);
  const motivo = ctx.soporte?.motivo;
  const jugador = await cargarComoStaff(ctx, jugadorId);
  assertMotivoSoporte(ctx, motivo);
  return { jugador, motivo };
}

/** El jugador propio de la familia, ya con el correo verificado. */
async function cargarPropioVerificado(ctx: AuthContext, jugadorId: string) {
  const jugador = await cargarJugadorPropio(ctx, jugadorId);
  await exigirCorreoVerificado(ctx.userId, "Para ver o cambiar los datos de salud");
  return jugador;
}

/**
 * Escritura de datos de salud: el personal, o la familia sobre su hijo; en ambos
 * casos solo con la autorización vigente.
 */
async function cargarParaEscribirSalud(ctx: AuthContext, jugadorId: string) {
  requireRole(ctx, ROLES_REGISTRO);
  const porFamilia = ctx.rol === "JUGADOR";
  const carga: { jugador: JugadorFicha; motivo?: string } = porFamilia
    ? { jugador: await cargarPropioVerificado(ctx, jugadorId) }
    : await cargarParaEscribir(ctx, jugadorId);
  if (!saludAutorizada(carga.jugador)) {
    throw new ValidationError(porFamilia ? SIN_CONSENTIMIENTO_FAMILIA : SIN_CONSENTIMIENTO);
  }
  return { ...carga, porFamilia };
}

/** La auditoría registra QUÉ se hizo y sobre quién, nunca los valores de salud. */
function auditar(ctx: AuthContext, accion: string, jugador: JugadorFicha, motivo?: string) {
  return registrarAuditoria(ctx, {
    accion,
    entidad: "Jugador",
    entidadId: jugador.id,
    escuelaId: jugador.escuelaId,
    motivo,
  });
}

function exigirPosteriorAlNacimiento(jugador: JugadorFicha, fecha: Date) {
  if (diaDeISO(fecha.toISOString()) < diaDeISO(jugador.fechaNacimiento.toISOString())) {
    throw new ValidationError("La fecha no puede ser anterior al nacimiento del jugador.");
  }
}

/**
 * Ficha de un jugador que el llamador YA comprobó que el usuario puede ver.
 * `oculta` deja fuera los datos de salud aunque estén autorizados.
 */
export async function armarFichaFisica(
  jugador: JugadorFicha,
  { oculta = false }: { oculta?: boolean } = {},
): Promise<FichaFisicaDTO> {
  const autorizada = saludAutorizada(jugador);
  const [filasMediciones, filasLesiones] = autorizada && !oculta
    ? await Promise.all([
        repo.listarMediciones(jugador.escuelaId, jugador.id),
        repo.listarLesiones(jugador.escuelaId, jugador.id),
      ])
    : [[], []];

  const mediciones: MedicionDTO[] = filasMediciones.map((m) => ({
    id: m.id,
    fecha: m.fecha.toISOString(),
    estaturaCm: m.estaturaCm,
    pesoKg: m.pesoKg,
    porFamilia: m.porFamilia,
  }));
  const lesiones: LesionDTO[] = filasLesiones.map((l) => ({
    id: l.id,
    zona: l.zona as ZonaLesion,
    descripcion: l.descripcion,
    fechaInicio: l.fechaInicio.toISOString(),
    fechaRegreso: l.fechaRegreso?.toISOString() ?? null,
    porFamilia: l.porFamilia,
  }));

  return {
    jugadorId: jugador.id,
    nombre: `${jugador.nombre} ${jugador.apellido}`,
    pieHabil: aPieHabil(jugador.pieHabil),
    saludAutorizada: autorizada,
    estatura: resumirMedida(mediciones, "estaturaCm"),
    peso: resumirMedida(mediciones, "pesoKg"),
    mediciones,
    lesiones: separarLesiones(lesiones),
  };
}

export async function obtenerFichaFisica(
  ctx: AuthContext,
  jugadorId: string,
): Promise<FichaFisicaDTO> {
  requireRole(ctx, ROLES_REGISTRO);
  if (ctx.rol === "JUGADOR") {
    return armarFichaFisica(await cargarPropioVerificado(ctx, jugadorId));
  }

  const jugador = await cargarComoStaff(ctx, jugadorId);
  // Lectura deliberada de datos de salud por la escuela o el soporte: se audita.
  // La del DT es parte de la ficha que ya consulta en la cancha.
  if (ctx.rol !== "DT" && saludAutorizada(jugador)) {
    await auditar(ctx, "LEER_SALUD_JUGADOR", jugador, ctx.soporte?.motivo);
  }
  return armarFichaFisica(jugador);
}

export async function registrarMedicion(ctx: AuthContext, data: MedicionInput): Promise<void> {
  const { jugador, motivo, porFamilia } = await cargarParaEscribirSalud(ctx, data.jugadorId);
  exigirPosteriorAlNacimiento(jugador, data.fecha);
  try {
    await repo.crearMedicion(jugador.escuelaId, {
      jugadorId: jugador.id,
      fecha: data.fecha,
      estaturaCm: data.estaturaCm,
      pesoKg: data.pesoKg,
      porFamilia,
      registradaPorId: ctx.userId,
    });
  } catch (e) {
    if ((e as { code?: unknown }).code === "P2002") {
      throw new ValidationError(
        porFamilia
          ? "Ya hay una medición de ese día. Si la cargaste tú, elimínala y regístrala de nuevo; si la cargó la escuela, pídele que la corrija."
          : "Ya hay una medición de ese día. Bórrala para registrarla de nuevo.",
      );
    }
    throw e;
  }
  await auditar(ctx, "REGISTRAR_MEDICION", jugador, motivo);
}

export async function eliminarMedicion(
  ctx: AuthContext,
  jugadorId: string,
  medicionId: string,
): Promise<void> {
  const { jugador, motivo, porFamilia } = await cargarParaEscribirSalud(ctx, jugadorId);
  const res = await repo.eliminarMedicion(
    jugador.escuelaId,
    jugador.id,
    medicionId,
    porFamilia,
  );
  if (res.count === 0) throw new NotFoundError("Esa medición ya no existe.");
  await auditar(ctx, "ELIMINAR_MEDICION", jugador, motivo);
}

export async function registrarLesion(ctx: AuthContext, data: LesionInput): Promise<void> {
  const { jugador, motivo, porFamilia } = await cargarParaEscribirSalud(ctx, data.jugadorId);
  exigirPosteriorAlNacimiento(jugador, data.fechaInicio);
  await repo.crearLesion(jugador.escuelaId, {
    jugadorId: jugador.id,
    zona: data.zona,
    descripcion: data.descripcion,
    fechaInicio: data.fechaInicio,
    fechaRegreso: data.fechaRegreso,
    porFamilia,
    registradaPorId: ctx.userId,
  });
  await auditar(ctx, "REGISTRAR_LESION", jugador, motivo);
}

export async function registrarRegresoDeLesion(
  ctx: AuthContext,
  data: RegresoLesionInput,
): Promise<void> {
  const { jugador, motivo, porFamilia } = await cargarParaEscribirSalud(ctx, data.jugadorId);
  const lesion = await repo.obtenerLesion(
    jugador.escuelaId,
    jugador.id,
    data.lesionId,
    porFamilia,
  );
  if (!lesion) throw new NotFoundError("Esa lesión ya no existe.");
  if (data.fechaRegreso < lesion.fechaInicio) {
    throw new ValidationError("El regreso no puede ser anterior al inicio.");
  }
  const res = await repo.registrarRegresoLesion(
    jugador.escuelaId,
    jugador.id,
    data.lesionId,
    data.fechaRegreso,
    porFamilia,
  );
  if (res.count === 0) throw new ValidationError("Esa lesión ya tiene fecha de regreso.");
  await auditar(ctx, "REGISTRAR_REGRESO_LESION", jugador, motivo);
}

export async function eliminarLesion(
  ctx: AuthContext,
  jugadorId: string,
  lesionId: string,
): Promise<void> {
  const { jugador, motivo, porFamilia } = await cargarParaEscribirSalud(ctx, jugadorId);
  const res = await repo.eliminarLesion(jugador.escuelaId, jugador.id, lesionId, porFamilia);
  if (res.count === 0) throw new NotFoundError("Esa lesión ya no existe.");
  await auditar(ctx, "ELIMINAR_LESION", jugador, motivo);
}

export async function actualizarPieHabil(
  ctx: AuthContext,
  jugadorId: string,
  pieHabil: PieHabil | null,
): Promise<void> {
  const { jugador, motivo } = await cargarParaEscribir(ctx, jugadorId);
  const res = await actualizarPieHabilJugador(jugador.escuelaId, jugador.id, pieHabil);
  if (res.count === 0) throw new NotFoundError(NO_ENCONTRADO);
  await auditar(ctx, "EDITAR_PIE_HABIL", jugador, motivo);
}
