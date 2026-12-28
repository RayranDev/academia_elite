import { cache } from "react";
import { db } from "@/lib/db";
import { reinicioDeFamilia } from "@/repositories/user.repository";
import type { Prisma } from "@/generated/prisma/client";
import { generarCodigoInvitacion, generarCodigoRef } from "@/lib/codes";
import { DONDE_SALUD_AUTORIZADA } from "@/lib/salud-autorizacion";
import { dondeEsDeLaCuenta, sinFamiliaPorConfirmar } from "@/lib/vinculo";
import { datosDeAuditoria, type CrearAuditInput } from "@/repositories/audit.repository";
import type { NotificacionData } from "@/repositories/notificacion.repository";

// Repositorio de jugadores (Capa 4). Firma con escuelaId (multi-tenant).

/**
 * La carta vigente del jugador: su último snapshot de stats.
 *
 * "Último" se resuelve por la FECHA DE LA EVALUACIÓN, no por el orden en que
 * se insertó la fila: son dos cosas distintas en cuanto una evaluación se
 * carga fuera de orden, y el historial de la ficha (`listarEvaluacionesDeJugador`)
 * ya ordenaba por `fecha` — con `createdAt` acá, la carta y el historial de la
 * MISMA pantalla podían señalar evaluaciones distintas. `createdAt` queda de
 * desempate para dos evaluaciones con la misma fecha.
 *
 * Y se excluyen las ANULADAS: anular es la única forma de deshacer una
 * evaluación (son inmutables, AGENTS.md), pero el snapshot de stats sobrevive
 * en `StatsCalculados`. Sin este filtro, el historial escondía la evaluación
 * anulada mientras la carta seguía mostrándola — el mismo criterio de "no
 * anuladas" que ya aplican el historial, el perfil del DT y las métricas.
 *
 * Trae también `evaluacion.fecha`: quien muestre "última evaluación" o calcule
 * si está vencida tiene que usar ESA fecha y no `createdAt`, que es cuándo se
 * insertó la fila. Se exporta para que exista UNA sola definición de "carta
 * vigente" — estaba duplicada en `dashboard-escuela.repository.ts` con el
 * criterio viejo, y el dashboard promediaba OVR de evaluaciones anuladas.
 */
export const statsVigentes = {
  where: { evaluacion: { anulada: false } },
  orderBy: [
    { evaluacion: { fecha: "desc" as const } },
    { createdAt: "desc" as const },
  ],
  take: 1,
  include: { evaluacion: { select: { fecha: true } } },
  // `satisfies` y no una anotación: verifica la forma contra el schema —un typo
  // en `anulada` o un campo que desaparezca se cazan ACÁ y no en los 5 call
  // sites— sin perder el tipo literal que Prisma necesita para inferir el
  // resultado de cada consulta.
} satisfies Prisma.Jugador$statsArgs;

/** Plantilla: jugadores ACTIVO de las categorías indicadas, con su última carta. */
export function listarPlantilla(escuelaId: string, categoriaIds: string[]) {
  return db.jugador.findMany({
    where: { escuelaId, categoriaId: { in: categoriaIds }, estado: "ACTIVO" },
    include: {
      categoria: { select: { id: true, nombre: true } },
      stats: statsVigentes,
    },
    orderBy: [{ apellido: "asc" }, { nombre: "asc" }],
  });
}

/** Solicitudes pendientes de aprobación en las categorías del DT. */
export function listarSolicitudes(escuelaId: string, categoriaIds: string[]) {
  return leerSolicitudes(escuelaId, categoriaIds.join(","));
}

/**
 * `cache()`: el menú cuenta las pendientes y «Hoy» las lista; una lectura por render.
 * Las categorías van en un solo texto porque `cache()` compara los arreglos por referencia.
 */
const leerSolicitudes = cache(async (escuelaId: string, categoriaIds: string) => {
  const filas = await db.jugador.findMany({
    where: { escuelaId, categoriaId: { in: categoriaIds.split(",") }, estado: "PENDIENTE" },
    include: {
      categoria: { select: { id: true, nombre: true } },
      padre: { select: { nombre: true, email: true } },
    },
    orderBy: { createdAt: "asc" },
  });
  return filas.map(sinFamiliaPorConfirmar);
});

/** `cache()`: la ficha del DT lo pide desde varios servicios; una lectura por render. */
export const obtenerJugador = cache((escuelaId: string, id: string) =>
  db.jugador.findFirst({
    where: { id, escuelaId },
    include: {
      categoria: { select: { id: true, nombre: true } },
      stats: statsVigentes,
    },
  }),
);

interface DatosDeJugadorNuevo {
  categoriaId: string;
  nombre: string;
  apellido: string;
  fechaNacimiento: Date;
  posicion: string;
  dorsal?: number | null;
  genero?: string | null;
  pieHabil?: string | null;
  estado: string;
}

/**
 * Cada jugador nace con su código de vinculación (codigoJugador) y su código
 * humano de referencia para soporte (codigoRef).
 */
const conCodigos = (escuelaId: string, data: DatosDeJugadorNuevo) => ({
  escuelaId,
  codigoJugador: generarCodigoInvitacion(),
  codigoRef: generarCodigoRef("JUG"),
  ...data,
});

export function crearJugador(escuelaId: string, data: DatosDeJugadorNuevo) {
  return db.jugador.create({ data: conCodigos(escuelaId, data) });
}

/** La carga por Excel: una sola escritura, entran todos o ninguno. */
export function crearJugadores(escuelaId: string, jugadores: DatosDeJugadorNuevo[]) {
  return db.jugador.createMany({ data: jugadores.map((j) => conCodigos(escuelaId, j)) });
}

/** Cuenta de familia a crear, o ya existente a la que vincular, en el alta completa. */
export type FamiliaParaAlta =
  | {
      tipo: "CREAR";
      email: string;
      passwordHash: string;
      nombre: string;
      telefono: string | null;
      tipoDocumento: string | null;
      numeroDocumento: string | null;
      direccion: string | null;
      /**
       * El alta la hace un entrenador: el vínculo de la cuenta nace POR CONFIRMAR y la
       * dirección de la escuela lo decide (`lib/vinculo`). Mientras tanto la cuenta no
       * ve nada del jugador, ni siquiera como cuenta propia (`cuentaUserId` queda vacío).
       */
      porConfirmar?: { inscritoPorId: string; avisos: NotificacionData[] };
    }
  /** El hash solo se usa si la cuenta resulta tener el correo sin verificar. */
  | {
      tipo: "VINCULAR";
      userId: string;
      passwordHashSiSinVerificar: string;
      /** Quien vincula, para el rastro de lo que se anule en la transacción. */
      actor: { actorId: string; actorRol: string; motivo?: string };
    };

export type DatosAltaJugador = {
  categoriaId: string;
  nombre: string;
  apellido: string;
  fechaNacimiento: Date;
  posicion: string;
  dorsal: number | null;
  genero: string | null;
  pieHabil: string | null;
  parentescoAcudiente: string | null;
  tipoDocumento: string | null;
  numeroDocumento: string | null;
  // Sin datos de salud: los carga la familia, o la escuela después de que la
  // familia autorice.
  contactoEmergenciaNombre: string | null;
  contactoEmergenciaTelefono: string | null;
  contactoEmergenciaParentesco: string | null;
  autorizaTraslado: boolean;
};

export type ResultadoAltaJugador =
  | {
      ok: true;
      jugadorId: string;
      codigoJugador: string | null;
      /** Id de la cuenta de familia creada en esta transacción (null si no se creó). */
      familiaCreadaId: string | null;
      /** Se le anuló la contraseña a la cuenta existente que se vinculó. */
      claveAnulada: boolean;
      /** El vínculo de la cuenta creada espera la confirmación de la escuela. */
      vinculoPorConfirmar: boolean;
      /** Solicitudes de vínculo sin confirmar que se quitaron al anularla. */
      solicitudesDescartadas: number;
    }
  | { ok: false; motivo: "FAMILIA_NO_ENCONTRADA" };

/**
 * Alta completa, ATÓMICA: la cuenta de la familia (si hay) y el jugador con toda
 * su ficha se crean en una sola transacción. Antes el alta era un `create` y
 * todo lo demás se cargaba después, en pasos sueltos; con la cuenta de por
 * medio, un fallo a mitad dejaría una familia sin hijo (o un hijo sin la ficha
 * que el usuario acababa de escribir). Si algo falla, no queda nada.
 *
 * Vincular a una familia existente re-verifica DENTRO de la transacción que
 * pertenece a esta escuela y es de rol JUGADOR: el servicio ya lo comprobó, pero
 * la guarda final va junto a la escritura (mismo criterio que
 * `registro.repository`). Si esa cuenta no tiene el correo verificado, en la
 * misma transacción se le anulan la contraseña, las sesiones y los códigos:
 * no se sabe quién la tiene, y vería al hijo que se le suma. Por lo mismo se
 * quitan sus solicitudes sin confirmar (el jugador queda sin acudiente; no se
 * borra nada ni se desactiva la cuenta) y todo queda auditado ahí mismo.
 */
export function crearJugadorConFamilia(
  escuelaId: string,
  datos: DatosAltaJugador,
  familia: FamiliaParaAlta | null,
): Promise<ResultadoAltaJugador> {
  return db.$transaction(async (tx) => {
    let padreUserId: string | null = null;
    let cuentaUserId: string | null = null;
    let familiaCreadaId: string | null = null;
    let claveAnulada = false;
    let descartadas: string[] = [];
    let inscritoPorId: string | null = null;

    if (familia?.tipo === "CREAR") {
      const user = await tx.user.create({
        data: {
          debeCambiarClave: true,
          escuelaId,
          email: familia.email,
          passwordHash: familia.passwordHash,
          nombre: familia.nombre,
          rol: "JUGADOR",
          telefono: familia.telefono,
          tipoDocumento: familia.tipoDocumento,
          numeroDocumento: familia.numeroDocumento,
          direccion: familia.direccion,
        },
      });
      familiaCreadaId = user.id;
      padreUserId = user.id;
      if (familia.porConfirmar) {
        // Alta de un entrenador: solo acudiente y por confirmar. Como cuenta propia
        // (`cuentaUserId`) el jugador sería visible sin que la escuela lo confirme.
        inscritoPorId = familia.porConfirmar.inscritoPorId;
      } else {
        // Igual que el auto-registro: la cuenta es a la vez el padre y la cuenta
        // con la que la familia entra al panel del jugador.
        cuentaUserId = user.id;
      }
    } else if (familia?.tipo === "VINCULAR") {
      const existente = await tx.user.findFirst({
        where: { id: familia.userId, escuelaId, rol: "JUGADOR" },
        select: { id: true, emailVerificado: true },
      });
      if (!existente) return { ok: false, motivo: "FAMILIA_NO_ENCONTRADA" } as const;
      if (!existente.emailVerificado) {
        // La huella de la contraseña cambia, así que las sesiones abiertas caen.
        await tx.user.update({
          where: { id: existente.id },
          data: reinicioDeFamilia(familia.passwordHashSiSinVerificar),
        });
        await tx.tokenAuth.updateMany({
          where: { userId: existente.id, usadoEn: null },
          data: { usadoEn: new Date() },
        });
        claveAnulada = true;

        const pendientes = {
          padreUserId: existente.id,
          vinculoPorConfirmarDesde: { not: null },
        };
        descartadas = (
          await tx.jugador.findMany({ where: { escuelaId, ...pendientes }, select: { id: true } })
        ).map((j) => j.id);
        if (descartadas.length > 0) {
          await tx.jugador.updateMany({
            where: { escuelaId, ...pendientes, id: { in: descartadas } },
            data: {
              padreUserId: null,
              vinculoPorConfirmarDesde: null,
              vinculoInscritoPorId: null,
              declaracionAcudienteEn: null,
              declaracionAcudienteVersion: null,
            },
          });
        }
      }
      // Hermanos: el mismo padre con otro hijo. `cuentaUserId` es único (una
      // cuenta por jugador), así que acá solo se vincula como padre.
      padreUserId = existente.id;
    }

    const jugador = await tx.jugador.create({
      data: {
        escuelaId,
        codigoJugador: generarCodigoInvitacion(),
        codigoRef: generarCodigoRef("JUG"),
        estado: "ACTIVO",
        padreUserId,
        cuentaUserId,
        ...(inscritoPorId
          ? { vinculoPorConfirmarDesde: new Date(), vinculoInscritoPorId: inscritoPorId }
          : {}),
        ...datos,
      },
      select: { id: true, codigoJugador: true },
    });
    if (inscritoPorId && familia?.tipo === "CREAR" && familia.porConfirmar) {
      const { avisos } = familia.porConfirmar;
      if (avisos.length > 0) await tx.notificacion.createMany({ data: avisos });
    }
    if (claveAnulada && familia?.tipo === "VINCULAR") {
      const { actorId, actorRol, motivo } = familia.actor;
      const rastro = (accion: string, entidadId: string, detalle: string) =>
        tx.auditLog.create({
          data: datosDeAuditoria({
            actorId,
            actorRol,
            accion,
            entidad: "Jugador",
            entidadId,
            escuelaId,
            motivo: [motivo, detalle].filter(Boolean).join(" · "),
          }),
        });
      await rastro("RESET_PASSWORD_FAMILIA", jugador.id, "correo sin verificar al vincular");
      for (const id of descartadas) {
        await rastro("DESCARTAR_VINCULO", id, "se anuló la contraseña de la cuenta");
      }
    }
    return {
      ok: true,
      jugadorId: jugador.id,
      codigoJugador: jugador.codigoJugador,
      familiaCreadaId,
      claveAnulada,
      vinculoPorConfirmar: inscritoPorId !== null,
      solicitudesDescartadas: descartadas.length,
    } as const;
  });
}

export function actualizarEstadoJugador(
  escuelaId: string,
  id: string,
  estado: string,
) {
  return db.jugador.updateMany({ where: { id, escuelaId }, data: { estado } });
}

/**
 * Resuelve una solicitud de alta: compare-and-set sobre el estado PENDIENTE. Si
 * el jugador ya no está pendiente (otra acción lo resolvió, o la escuela lo
 * inactivó/eliminó) no toca nada y devuelve `count: 0`.
 */
export function resolverSolicitudJugador(
  escuelaId: string,
  id: string,
  estado: "ACTIVO" | "INACTIVO",
) {
  return db.jugador.updateMany({
    where: { id, escuelaId, estado: "PENDIENTE" },
    data: { estado },
  });
}

/**
 * Ids de los jugadores ACTIVOS de una categoría entre los pedidos. Verificación
 * barata de pertenencia (mismo criterio de plantel que `listarPlantilla`) para
 * validar ids que llegan del cliente sin cargar toda la plantilla.
 */
export function idsActivosDeCategoria(
  escuelaId: string,
  categoriaId: string,
  ids: string[],
) {
  return db.jugador.findMany({
    where: { id: { in: ids }, escuelaId, categoriaId, estado: "ACTIVO" },
    select: { id: true },
  });
}

/** Busca un jugador por su código dentro de una escuela (para vincular padre). */
export function obtenerJugadorPorCodigo(escuelaId: string, codigoJugador: string) {
  return db.jugador.findFirst({
    where: { escuelaId, codigoJugador, estado: { not: "ELIMINADO" } },
  });
}

/** Datos mínimos de los jugadores de una escuela para detectar duplicados. */
export function jugadoresParaDuplicados(escuelaId: string) {
  return db.jugador.findMany({
    where: { escuelaId, estado: { not: "ELIMINADO" } },
    select: { nombre: true, apellido: true, fechaNacimiento: true },
  });
}

/**
 * Jugadores ACTIVO de la escuela con su categoría, para generar la cobranza del
 * mes. Solo ACTIVO: a un jugador PENDIENTE (todavía sin aprobar) o INACTIVO no
 * se le emite cuota. `descuentos` trae los ids de las reglas asignadas a mano
 * (Hermano, Beca…) para resolver el descuento de la cuota en memoria.
 */
export function jugadoresActivosParaCobranza(escuelaId: string) {
  return db.jugador.findMany({
    where: { escuelaId, estado: "ACTIVO" },
    select: {
      id: true,
      categoriaId: true,
      descuentos: { select: { reglaId: true } },
    },
  });
}

/** Ids de jugadores de unas categorías (para acotar consultas del DT). */
export async function jugadorIdsDeCategorias(
  escuelaId: string,
  categoriaIds: string[],
): Promise<string[]> {
  const rows = await db.jugador.findMany({
    where: { escuelaId, categoriaId: { in: categoriaIds } },
    select: { id: true },
  });
  return rows.map((r) => r.id);
}

// --- Curva de desarrollo (cron diario de MEN) ---

/** IDs y escuela de todos los jugadores ACTIVO (para el cron de MEN). */
export function idsJugadoresActivos() {
  // tenant-global: cron diario de MEN; lista jugadores ACTIVO de todas las escuelas
  return db.jugador.findMany({
    where: { estado: "ACTIVO" },
    select: { id: true, escuelaId: true },
  });
}

/** Fija el mismo bonus de MEN a un grupo de jugadores. Devuelve cuántos escribió. */
export async function fijarMenBonus(
  jugadorIds: string[],
  menBonus: number,
  ahora: Date,
): Promise<number> {
  // tenant-global: cron diario de MEN; escribe por id de jugador (cross-tenant)
  const { count } = await db.jugador.updateMany({
    where: { id: { in: jugadorIds } },
    data: { menBonus, menBonusActualizado: ahora },
  });
  return count;
}

/**
 * Última StatsCalculados de cada jugador indicado (para reportes de toda la
 * escuela, incluidos INACTIVO/PENDIENTE que no aparecen en listarPlantilla).
 *
 * Mismo criterio de "última" que `statsVigentes` —por fecha de evaluación y sin
 * anuladas—: es la misma pregunta, y con criterios distintos el Excel de la
 * escuela informaba un OVR que ya no era el de la carta.
 *
 * Devuelve UNA fila por jugador, como promete el nombre. La deduplicación se
 * hace acá y no en el llamador: antes vivía en el servicio del export, así que
 * un segundo consumidor que no conociera esa regla se llevaba en silencio la
 * evaluación MÁS VIEJA de cada jugador.
 */
export function ultimasStatsPorJugadores(escuelaId: string, jugadorIds: string[]) {
  if (jugadorIds.length === 0) {
    return Promise.resolve(
      [] as { jugadorId: string; ovr: number; nivel: string; fecha: Date }[],
    );
  }
  return db.statsCalculados
    .findMany({
      where: { escuelaId, jugadorId: { in: jugadorIds }, evaluacion: { anulada: false } },
      orderBy: [{ evaluacion: { fecha: "desc" } }, { createdAt: "desc" }],
      select: {
        jugadorId: true,
        ovr: true,
        nivel: true,
        evaluacion: { select: { fecha: true } },
      },
    })
    // La fecha que le importa al reporte es CUÁNDO SE EVALUÓ, no cuándo se
    // insertó la fila: de ahí sale la columna "Última evaluación" y el corte
    // de "Vencida" contra `frecuenciaEvaluacionDias`.
    //
    // La consulta viene ordenada, así que la PRIMERA fila de cada jugador es su
    // carta vigente y las siguientes son su historial: nos quedamos con esa.
    .then((filas) => {
      const porJugador = new Map<
        string,
        { jugadorId: string; ovr: number; nivel: string; fecha: Date }
      >();
      for (const { jugadorId, ovr, nivel, evaluacion } of filas) {
        if (!porJugador.has(jugadorId)) {
          porJugador.set(jugadorId, { jugadorId, ovr, nivel, fecha: evaluacion.fecha });
        }
      }
      return [...porJugador.values()];
    });
}

/** Datos mínimos de varios jugadores (para etiquetar conversaciones). */
export function obtenerJugadoresMinimos(escuelaId: string, ids: string[]) {
  return db.jugador.findMany({
    where: { escuelaId, id: { in: ids } },
    select: {
      id: true,
      nombre: true,
      apellido: true,
      categoriaId: true,
      categoria: { select: { nombre: true } },
    },
  });
}

/**
 * Jugadores de la escuela con lo mínimo para llenar un combo de selección.
 *
 * Existe para no pasar por `listarJugadoresGestion`, que para el ESCUELA_ADMIN
 * cruza además las cuotas impagas de todos y calcula la mora de cada uno: un
 * trabajo caro que un `<datalist>` de dos campos descarta entero.
 */
export function listarJugadoresParaCombo(escuelaId: string) {
  return db.jugador.findMany({
    where: { escuelaId },
    select: { id: true, nombre: true, apellido: true },
    orderBy: [{ apellido: "asc" }, { nombre: "asc" }],
  });
}

/**
 * Hijos/cuenta vinculados a un usuario JUGADOR (padre/tutor). Es EL resolutor de
 * qué jugadores son de una cuenta: un vínculo por confirmar no está.
 *
 * `cache()`: el layout y varios servicios de la misma pantalla lo piden; se lee una
 * sola vez por render. En acciones y rutas de API consulta siempre.
 */
export const listarHijos = cache((userId: string) => {
  // tenant-global: lookup por propiedad del usuario (padre/cuenta), no por escuela
  return db.jugador.findMany({
    where: { ...dondeEsDeLaCuenta(userId), estado: { not: "ELIMINADO" } },
    include: {
      categoria: { select: { nombre: true } },
      stats: statsVigentes,
    },
    orderBy: { createdAt: "asc" },
  });
});

/** Id del jugador cuya cuenta propia es este usuario, si la tiene. */
export async function jugadorIdDeCuenta(userId: string): Promise<string | null> {
  // tenant-global: identidad de la sesión, por clave única (cuentaUserId)
  const jugador = await db.jugador.findUnique({
    where: { cuentaUserId: userId },
    select: { id: true },
  });
  return jugador?.id ?? null;
}

interface FiltrosJugadoresGestion {
  id?: string;
  categoriaId?: string;
  estados?: string[];
  search?: string;
  bloqueado?: boolean;
  /** Sin carta vigente, o con la última evaluación anterior a esa fecha. */
  evaluacion?: "SIN_EVALUAR" | { vencidaAntesDe: Date };
}

/**
 * Arma el `AND` de filtros. AND explícito, no un solo objeto `where`: la
 * búsqueda por texto y el filtro por bloqueado usan cada uno su propio `OR`
 * (nombre/apellido/código el primero; padre/cuentaUser el segundo), y dos
 * claves `OR` en un mismo objeto literal se pisarían entre sí.
 */
function condicionesJugadorGestion(
  escuelaId: string,
  filtros: FiltrosJugadoresGestion,
): Prisma.JugadorWhereInput[] {
  const AND: Prisma.JugadorWhereInput[] = [{ escuelaId }];
  if (filtros.id) AND.push({ id: filtros.id });
  if (filtros.categoriaId) AND.push({ categoriaId: filtros.categoriaId });
  if (filtros.estados && filtros.estados.length > 0) {
    AND.push({ estado: { in: filtros.estados } });
  }
  if (filtros.search) {
    AND.push({
      OR: [
        { nombre: { contains: filtros.search } },
        { apellido: { contains: filtros.search } },
        { codigoRef: { contains: filtros.search } },
      ],
    });
  }
  // Bloqueado vive en padre/cuentaUser, no en Jugador: la familia queda
  // bloqueada, no el registro del jugador en sí.
  if (filtros.bloqueado) {
    AND.push({
      OR: [
        { vinculoPorConfirmarDesde: null, padre: { bloqueado: true } },
        { cuentaUser: { bloqueado: true } },
      ],
    });
  }
  if (filtros.evaluacion) {
    const vigente = { evaluacion: { anulada: false } };
    if (filtros.evaluacion === "SIN_EVALUAR") {
      AND.push({ stats: { none: vigente } });
    } else {
      const { vencidaAntesDe } = filtros.evaluacion;
      AND.push({
        stats: {
          some: vigente,
          none: { evaluacion: { anulada: false, fecha: { gte: vencidaAntesDe } } },
        },
      });
    }
  }
  return AND;
}

/** Fecha de la última evaluación vigente de cada jugador. */
export async function ultimasEvaluaciones(
  escuelaId: string,
  jugadorIds: string[],
): Promise<Map<string, Date>> {
  const filas = await db.evaluacion.groupBy({
    by: ["jugadorId"],
    where: { escuelaId, jugadorId: { in: jugadorIds }, anulada: false },
    _max: { fecha: true },
  });
  return new Map(filas.flatMap((f) => (f._max.fecha ? [[f.jugadorId, f._max.fecha]] : [])));
}

const VINCULOS_DE_FAMILIA = {
  categoria: { select: { id: true, nombre: true } },
  padre: {
    select: { id: true, nombre: true, email: true, telefono: true, bloqueado: true, bloqueoTipo: true },
  },
  cuentaUser: { select: { id: true, email: true, telefono: true, bloqueado: true } },
} satisfies Prisma.JugadorInclude;

/**
 * Jugadores para gestión (Escuela/Súper Admin), con vínculos de familia. Quien
 * espera confirmación no figura como su familia: ni contacto, ni cobro, ni clave.
 */
export async function listarJugadoresGestion(
  escuelaId: string,
  filtros: FiltrosJugadoresGestion & { skip?: number; take?: number },
) {
  const filas = await db.jugador.findMany({
    where: { AND: condicionesJugadorGestion(escuelaId, filtros) },
    skip: filtros.skip,
    take: filtros.take,
    include: VINCULOS_DE_FAMILIA,
    orderBy: [{ apellido: "asc" }, { nombre: "asc" }],
  });
  return filas.map(sinFamiliaPorConfirmar);
}

export function contarJugadoresGestion(
  escuelaId: string,
  filtros: FiltrosJugadoresGestion,
) {
  return db.jugador.count({
    where: { AND: condicionesJugadorGestion(escuelaId, filtros) },
  });
}

export async function obtenerJugadorGestion(escuelaId: string, id: string) {
  const fila = await db.jugador.findFirst({
    where: { id, escuelaId },
    include: VINCULOS_DE_FAMILIA,
  });
  return fila && sinFamiliaPorConfirmar(fila);
}

export async function actualizarJugadorDatos(
  escuelaId: string,
  id: string,
  data: {
    nombre: string;
    apellido: string;
    fechaNacimiento: Date;
    posicion: string;
    dorsal: number | null;
    categoriaId: string;
    genero: string | null;
    pieHabil: string | null;
  },
) {
  return db.jugador.updateMany({ where: { id, escuelaId }, data });
}

export function actualizarPieHabilJugador(
  escuelaId: string,
  id: string,
  pieHabil: string | null,
) {
  return db.jugador.updateMany({ where: { id, escuelaId }, data: { pieHabil } });
}

/** Lo de salud propiamente dicho más el contacto: lo que la familia puede cargar. */
export interface DatosSaludJugador {
  eps: string | null;
  rh: string | null;
  alergias: string | null;
  condicionesMedicas: string | null;
  aptoMedicoVence: Date | null;
  contactoEmergenciaNombre: string | null;
  contactoEmergenciaTelefono: string | null;
  contactoEmergenciaParentesco: string | null;
}

/**
 * Ficha administrativa y médica (datos sensibles, HABEAS-DATA.md). El servicio
 * decide qué persistir según la autorización — este repositorio escribe
 * exactamente lo que recibe, y solo si `siSigue` (lo que el formulario tenía a la
 * vista) todavía se cumple: alguien puede guardar entre la lectura y la escritura.
 */
export function actualizarFichaMedica(
  escuelaId: string,
  id: string,
  data: Partial<DatosSaludJugador> & {
    tipoDocumento: string | null;
    numeroDocumento: string | null;
    autorizaTraslado: boolean;
  },
  siSigue: Prisma.JugadorWhereInput,
) {
  return db.jugador.updateMany({ where: { ...siSigue, id, escuelaId }, data });
}

/** Lo que queda escrito junto con la decisión o el cambio de la familia. */
export interface RastroDeFamilia {
  auditoria: CrearAuditInput;
  avisos: NotificacionData[];
}

/**
 * El cambio, su auditoría y el aviso a la escuela son una sola cosa: si algo
 * falla no queda nada y el reintento vuelve a avisar. Con el dato ya guardado, el
 * reintento no vería cambio alguno y el aviso se perdería para siempre.
 */
function escribirConRastro(
  escribir: (tx: Prisma.TransactionClient) => Promise<{ count: number }>,
  rastro: RastroDeFamilia,
) {
  return db.$transaction(async (tx) => {
    const res = await escribir(tx);
    if (res.count === 0) return res;
    await tx.auditLog.create({ data: datosDeAuditoria(rastro.auditoria) });
    if (rastro.avisos.length > 0) await tx.notificacion.createMany({ data: rastro.avisos });
    return res;
  });
}

/** La familia otorga o revoca: su decisión queda sellada. */
export function decidirAutorizacionSalud(
  escuelaId: string,
  id: string,
  data: {
    autorizaDatosSalud: boolean;
    autorizacionDatosSaludEn: Date | null;
    saludDecididaPorFamiliaEn: Date;
  },
  rastro: RastroDeFamilia,
) {
  return escribirConRastro(
    (tx) => tx.jugador.updateMany({ where: { id, escuelaId }, data }),
    rastro,
  );
}

/**
 * Escritura de la familia: solo si la autorización sigue vigente y los valores
 * son los que tenía a la vista.
 */
export function actualizarSaludPorFamilia(
  escuelaId: string,
  id: string,
  data: DatosSaludJugador,
  siSigue: Prisma.JugadorWhereInput,
  rastro: RastroDeFamilia,
) {
  return escribirConRastro(
    (tx) =>
      tx.jugador.updateMany({
        where: { ...siSigue, ...DONDE_SALUD_AUTORIZADA, id, escuelaId },
        data,
      }),
    rastro,
  );
}

/** Jugadores ACTIVO con apto médico vencido y consentimiento de salud vigente. */
export function contarAptosMedicosVencidos(escuelaId: string, hoy: Date) {
  return db.jugador.count({
    where: {
      escuelaId,
      estado: "ACTIVO",
      ...DONDE_SALUD_AUTORIZADA,
      aptoMedicoVence: { lt: hoy },
    },
  });
}

/**
 * Actualiza SOLO la identidad (nombre/apellido/parentesco/género) de un jugador
 * VINCULADO al usuario (padre/tutor). La propiedad va en el `where` como defensa
 * en profundidad: aunque el guard fallara, solo toca jugadores del propio
 * usuario. No permite tocar datos deportivos (posición, categoría, dorsal): eso
 * es del DT.
 */
export function actualizarIdentidadJugadorPropio(
  userId: string,
  id: string,
  data: {
    nombre: string;
    apellido: string;
    parentescoAcudiente?: string | null;
    genero?: string | null;
  },
) {
  // tenant-global: propiedad por vínculo del usuario (padre/cuenta), no por escuela.
  return db.jugador.updateMany({
    where: { id, ...dondeEsDeLaCuenta(userId) },
    data,
  });
}

/** Jugador con todo lo necesario para el hub (carta, logros, objetivos). */
export function obtenerJugadorHub(escuelaId: string, id: string) {
  return db.jugador.findFirst({
    where: { id, escuelaId },
    include: {
      categoria: { select: { nombre: true } },
      stats: statsVigentes,
      logros: { include: { logro: true }, orderBy: { otorgadoEn: "desc" } },
      objetivos: { orderBy: { fechaLimite: "asc" } },
    },
  });
}

/** Datos mínimos para control de acceso a la foto (serving y gestión). */
export function obtenerJugadorParaFoto(escuelaId: string, id: string) {
  return db.jugador.findFirst({
    where: { id, escuelaId },
    select: {
      id: true,
      escuelaId: true,
      categoriaId: true,
      padreUserId: true,
      cuentaUserId: true,
      vinculoPorConfirmarDesde: true,
      fotoUrl: true,
      consentimientoFoto: true,
    },
  });
}

export async function actualizarFotoJugador(
  escuelaId: string,
  id: string,
  fotoUrl: string,
) {
  return db.jugador.updateMany({ where: { id, escuelaId }, data: { fotoUrl } });
}

export async function actualizarAvatarJugador(
  escuelaId: string,
  id: string,
  avatarConfig: string,
) {
  return db.jugador.updateMany({ where: { id, escuelaId }, data: { avatarConfig } });
}

export async function actualizarConsentimientoJugador(
  escuelaId: string,
  id: string,
  consiente: boolean,
) {
  return db.jugador.updateMany({
    where: { id, escuelaId },
    data: {
      consentimientoFoto: consiente,
      consentimientoFotoFecha: consiente ? new Date() : null,
    },
  });
}
