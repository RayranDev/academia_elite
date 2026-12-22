import type { AuthContext } from "@/lib/auth/context";
import {
  requireRole,
  requireEscuela,
  assertTenant,
  assertMotivoSoporte,
  assertSoportePuedeEscribir,
} from "@/lib/auth/guards";
import { ForbiddenError, ValidationError } from "@/lib/errors";
import { hashPassword, generarPasswordTemporal } from "@/lib/auth/password";
import { mismoBuzon } from "@/lib/correo-normalizado";
import type { AltaJugadorInput } from "@/lib/validators/alta-jugador";
import {
  alcanceDeRol,
  datosDeJugador,
  datosDeFamilia,
  fichaParaGuardar,
  fichaTieneDatos,
  detalleAuditoriaAlta,
} from "@/lib/jugadores/alta";
import { categoriasDelDt } from "@/services/dt-scope";
import { registrarAuditoria } from "@/services/audit.service";
import { contarCategoriasDeEscuela } from "@/repositories/categoria.repository";
import { emailExisteGlobal } from "@/repositories/escuela.repository";
import {
  buscarFamiliaDeEscuela,
  listarPersonalDeJugador,
  obtenerUserSeguro,
} from "@/repositories/user.repository";
import { armarNotificaciones } from "@/services/notificacion.service";
import {
  crearJugadorConFamilia,
  type FamiliaParaAlta,
  type ResultadoAltaJugador as ResultadoRepoAlta,
} from "@/repositories/jugador.repository";

/** Qué pasó con la familia del jugador recién creado. */
export type FamiliaAlta =
  | {
      tipo: "CREADA";
      email: string;
      passwordTemporal: string;
      /** El alta es de un entrenador: la escuela debe confirmar el vínculo (la familia no ve nada hasta entonces). */
      vinculoPorConfirmar: boolean;
    }
  /** `passwordTemporal` solo si se le anuló la anterior (correo sin verificar). */
  | {
      tipo: "VINCULADA";
      email: string;
      nombre: string;
      passwordTemporal?: string;
      solicitudesDescartadas?: number;
    }
  | null;

export interface ResultadoAltaJugador {
  jugadorId: string;
  nombreCompleto: string;
  codigoJugador: string | null;
  /** Se guardó algún dato de la ficha administrativa o médica. */
  fichaCargada: boolean;
  familia: FamiliaAlta;
}

/**
 * Resuelve sobre qué escuela se escribe y valida que la categoría sea válida
 * PARA QUIEN da de alta: el DT solo en sus categorías, la escuela en las suyas y
 * el Súper Admin únicamente dentro de una sesión de soporte habilitada.
 */
async function resolverDestino(
  ctx: AuthContext,
  categoriaId: string,
): Promise<{ escuelaId: string; motivoSoporte?: string }> {
  requireRole(ctx, ["DT", "ESCUELA_ADMIN", "SUPER_ADMIN"]);

  if (ctx.rol === "DT") {
    const { escuelaId, categoriaIds } = await categoriasDelDt(ctx);
    if (!categoriaIds.includes(categoriaId)) {
      throw new ValidationError("Esa categoría no está entre las tuyas.");
    }
    return { escuelaId };
  }

  let escuelaId: string;
  let motivoSoporte: string | undefined;
  if (ctx.rol === "SUPER_ADMIN") {
    // Sin sesión de soporte no hay tenant al que escribir (M2): mismo patrón que
    // `assertTenant`, que además rechaza una escuela distinta a la de la sesión.
    if (!ctx.soporte) throw new ForbiddenError("Abre una sesión de soporte.");
    escuelaId = ctx.soporte.escuelaId;
    assertTenant(ctx, escuelaId);
    assertSoportePuedeEscribir(ctx);
    motivoSoporte = ctx.soporte.motivo;
    assertMotivoSoporte(ctx, motivoSoporte);
  } else {
    escuelaId = requireEscuela(ctx);
  }

  if ((await contarCategoriasDeEscuela(escuelaId, [categoriaId])) !== 1) {
    throw new ValidationError("Esa categoría no pertenece a la escuela.");
  }
  return { escuelaId, motivoSoporte };
}

/**
 * Decide qué hacer con el acudiente: nada, crear su cuenta o vincular al
 * jugador con una cuenta de familia que YA existe en esta escuela (hermanos).
 * Vincular es solo de la administración: al entrenador le daría alcance sobre una
 * familia que quizá no es de sus categorías. Un correo que pertenece a otra
 * escuela o a otro rol se rechaza SIN decir de quién es: no se confirma la
 * existencia de cuentas ajenas.
 *
 * La temporal se genera también al vincular: si la cuenta tiene el correo sin
 * verificar, la escritura anula la anterior y la deja en su lugar.
 */
async function resolverFamilia(
  ctx: AuthContext,
  escuelaId: string,
  input: AltaJugadorInput,
  motivoSoporte: string | undefined,
): Promise<{ familia: FamiliaParaAlta | null; passwordTemporal?: string; nombreExistente?: string }> {
  const datos = datosDeFamilia(input);
  if (!datos) return { familia: null };

  // Un entrenador no puede inscribir con su propio buzón (ni una variante: otra
  // etiqueta +algo, puntos de Gmail...): se quedaría con la cuenta de la familia.
  // Mismo mensaje para cualquier variante.
  const entrenador = ctx.rol === "DT" ? await obtenerUserSeguro(ctx.userId) : null;
  if (entrenador && mismoBuzon(entrenador.email, datos.email)) {
    throw new ValidationError(CORREO_NO_PERMITIDO);
  }

  const puedeVincular = ctx.rol === "ESCUELA_ADMIN" || ctx.rol === "SUPER_ADMIN";
  const existente = puedeVincular
    ? await buscarFamiliaDeEscuela(escuelaId, datos.email)
    : null;
  if (existente && !existente.activo) {
    // P. ej. la cuenta de un vínculo rechazado: vincular ahí dejaría al jugador
    // con una familia que no puede entrar.
    throw new ValidationError(
      "La cuenta de ese correo está desactivada. Pide al equipo de la plataforma que la reactive o usa otro correo.",
    );
  }
  if (existente) {
    const passwordTemporal = generarPasswordTemporal();
    return {
      familia: {
        tipo: "VINCULAR",
        userId: existente.id,
        passwordHashSiSinVerificar: await hashPassword(passwordTemporal),
        actor: { actorId: ctx.userId, actorRol: ctx.rol, motivo: motivoSoporte },
      },
      passwordTemporal,
      nombreExistente: existente.nombre,
    };
  }
  if (await emailExisteGlobal(datos.email)) {
    throw new ValidationError(
      puedeVincular
        ? "Ya existe una cuenta con ese correo."
        : "Ya existe una cuenta con ese correo. El alta de este jugador la debe hacer la administración de tu escuela.",
    );
  }

  const passwordTemporal = generarPasswordTemporal();
  return {
    familia: {
      tipo: "CREAR",
      ...datos,
      passwordHash: await hashPassword(passwordTemporal),
      // El alta de un entrenador no da acceso: la dirección de la escuela confirma
      // el vínculo (mismo flujo que quien pide un jugador con su código).
      // Se decide por el ROL de la sesión, no por haber encontrado al usuario.
      ...(ctx.rol === "DT"
        ? {
            porConfirmar: await vinculoDelEntrenador(
              escuelaId,
              input,
              ctx.userId,
              entrenador?.nombre ?? "Un entrenador",
            ),
          }
        : {}),
    },
    passwordTemporal,
  };
}

const CORREO_NO_PERMITIDO =
  "Ese correo no se puede usar para la familia. Escribe el correo del acudiente.";

/** Quién inscribe y el aviso a la dirección, que es la que decide. */
async function vinculoDelEntrenador(
  escuelaId: string,
  input: AltaJugadorInput,
  entrenadorId: string,
  entrenadorNombre: string,
) {
  const direccion = (await listarPersonalDeJugador(escuelaId, input.categoriaId))
    .filter((u) => u.rol === "ESCUELA_ADMIN")
    .map((u) => u.id);
  return {
    inscritoPorId: entrenadorId,
    avisos: armarNotificaciones(direccion, {
      tipo: "SISTEMA",
      titulo: "Vínculo por confirmar",
      cuerpo: `${entrenadorNombre} inscribió a ${input.nombre} ${input.apellido} y creó la cuenta de su acudiente. Confirma o rechaza el vínculo en Jugadores; la familia no ve nada hasta entonces.`,
      url: "/escuela/jugadores",
      prioridad: "alta",
    }),
  };
}

function esViolacionDeUnico(e: unknown): boolean {
  return (
    typeof e === "object" &&
    e !== null &&
    "code" in e &&
    (e as { code?: unknown }).code === "P2002"
  );
}

/**
 * Alta completa de un jugador: identidad, ficha administrativa y de emergencia y
 * acudiente, todo en UNA transacción. Lo usan el DT y la escuela (y el Súper
 * Admin en soporte); cambia el alcance sobre la ficha, no el flujo.
 *
 * Seguridad y habeas data (HABEAS-DATA.md §6-7):
 *  - el alcance se decide por ROL en el servidor: el DT no guarda el documento
 *    aunque el request lo traiga;
 *  - no se guarda ningún dato de salud ni ninguna autorización: eso es solo de
 *    la familia;
 *  - la contraseña del acudiente es temporal y cripto-segura, se devuelve UNA
 *    vez y no se almacena ni se audita en claro;
 *  - el AuditLog dice QUÉ se cargó, no los valores sensibles.
 */
export async function crearJugadorCompleto(
  ctx: AuthContext,
  input: AltaJugadorInput,
): Promise<ResultadoAltaJugador> {
  const alcance = alcanceDeRol(ctx.rol);
  const { escuelaId, motivoSoporte } = await resolverDestino(ctx, input.categoriaId);
  const { familia, passwordTemporal, nombreExistente } = await resolverFamilia(
    ctx,
    escuelaId,
    input,
    motivoSoporte,
  );

  const ficha = fichaParaGuardar(input, alcance);
  const datos = { ...datosDeJugador(input), ...ficha };

  let res: ResultadoRepoAlta;
  try {
    res = await crearJugadorConFamilia(escuelaId, datos, familia);
  } catch (e) {
    // Carrera: dos altas con el mismo correo a la vez. La restricción única de
    // la base es la guarda final; la transacción ya revirtió todo.
    if (esViolacionDeUnico(e)) throw new ValidationError("Ya existe una cuenta con ese correo.");
    throw e;
  }
  if (!res.ok) throw new ValidationError("No encontramos la cuenta de la familia. Vuelve a intentarlo.");

  const tipoFamilia = familia?.tipo === "CREAR" ? "CREADA" : familia ? "VINCULADA" : "NINGUNA";
  const vinculoPorConfirmar = res.vinculoPorConfirmar;
  await registrarAuditoria(ctx, {
    accion: "CREAR_JUGADOR",
    entidad: "Jugador",
    entidadId: res.jugadorId,
    escuelaId,
    motivo: detalleAuditoriaAlta({ ficha, familia: tipoFamilia, motivoSoporte, vinculoPorConfirmar }),
  });
  if (res.familiaCreadaId) {
    await registrarAuditoria(ctx, {
      accion: "CREAR_CUENTA_FAMILIA",
      entidad: "User",
      entidadId: res.familiaCreadaId,
      escuelaId,
      motivo: motivoSoporte,
    });
  }
  return {
    jugadorId: res.jugadorId,
    nombreCompleto: `${input.nombre} ${input.apellido}`,
    codigoJugador: res.codigoJugador,
    fichaCargada: fichaTieneDatos(ficha),
    familia:
      familia?.tipo === "CREAR" && passwordTemporal
        ? { tipo: "CREADA", email: familia.email, passwordTemporal, vinculoPorConfirmar }
        : familia?.tipo === "VINCULAR"
          ? {
              tipo: "VINCULADA",
              email: datosDeFamilia(input)?.email ?? "",
              nombre: nombreExistente ?? "",
              ...(res.claveAnulada
                ? { passwordTemporal, solicitudesDescartadas: res.solicitudesDescartadas }
                : {}),
            }
          : null,
  };
}
