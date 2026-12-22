import type { Rol } from "@/types";
import { ForbiddenError } from "@/lib/errors";
import { hayAcudiente, type AltaJugadorInput } from "@/lib/validators/alta-jugador";

/**
 * Reglas PURAS del alta completa de un jugador: qué se guarda según quién da de
 * alta y qué se arma para el acudiente. Sin Prisma ni React: el servicio orquesta y estas reglas se prueban
 * solas (HABEAS-DATA.md §6-7, DECISIONES #67-68).
 */

/**
 * Alcance sobre la ficha. Es el mismo reparto que ya rige la LECTURA
 * (DECISIONES #68): la escuela ve y carga la ficha completa; el DT solo lo que
 * necesita en cancha, nunca el documento. Escribir lo que no se puede leer
 * tampoco corresponde: sería recolectar un dato sensible sin necesidad.
 */
export type AlcanceAlta = "DT" | "ESCUELA";

export function alcanceDeRol(rol: Rol): AlcanceAlta {
  switch (rol) {
    case "DT":
      return "DT";
    case "ESCUELA_ADMIN":
    case "SUPER_ADMIN":
      return "ESCUELA";
    default:
      throw new ForbiddenError();
  }
}

/** Datos propios del jugador (identidad), listos para la tabla. */
export function datosDeJugador(input: AltaJugadorInput) {
  return {
    categoriaId: input.categoriaId,
    nombre: input.nombre,
    apellido: input.apellido,
    fechaNacimiento: input.fechaNacimiento,
    posicion: input.posicion,
    dorsal: input.dorsal ?? null,
    genero: input.genero ?? null,
    pieHabil: input.pieHabil ?? null,
    // Parentesco del acudiente con el jugador: vive en `Jugador`, no en `User`.
    parentescoAcudiente: hayAcudiente(input) ? input.acudienteParentesco : null,
  };
}

/**
 * Contacto de emergencia final. Con "usar los datos del acudiente" se rellenan
 * SOLO los campos que el usuario dejó vacíos: lo que escribió a mano gana.
 */
export function resolverContactoEmergencia(input: AltaJugadorInput) {
  const copiar = input.contactoEsAcudiente && hayAcudiente(input);
  return {
    contactoEmergenciaNombre:
      input.contactoEmergenciaNombre ?? (copiar ? input.acudienteNombre : null),
    contactoEmergenciaTelefono:
      input.contactoEmergenciaTelefono ?? (copiar ? (input.acudienteTelefono ?? null) : null),
    contactoEmergenciaParentesco:
      input.contactoEmergenciaParentesco ?? (copiar ? input.acudienteParentesco : null),
  };
}

/**
 * Ficha administrativa y de emergencia a guardar. Sin datos de salud: la escuela
 * no puede autorizarlos, así que el alta no los recoge.
 *
 * - El DT no guarda el documento aunque el request lo traiga: la restricción es
 *   del servidor, no de la UI.
 * - Contacto de emergencia y traslado no son datos de salud.
 */
export function fichaParaGuardar(input: AltaJugadorInput, alcance: AlcanceAlta) {
  const escuela = alcance === "ESCUELA";
  return {
    tipoDocumento: escuela ? input.tipoDocumento : null,
    numeroDocumento: escuela ? input.numeroDocumento : null,
    ...resolverContactoEmergencia(input),
    autorizaTraslado: input.autorizaTraslado,
  };
}

type FichaGuardada = ReturnType<typeof fichaParaGuardar>;

/** ¿Quedó algo cargado en la ficha? (para informarlo y auditarlo) */
export function fichaTieneDatos(f: FichaGuardada): boolean {
  return (
    [
      f.tipoDocumento,
      f.numeroDocumento,
      f.contactoEmergenciaNombre,
      f.contactoEmergenciaTelefono,
      f.contactoEmergenciaParentesco,
    ].some((v) => v != null) || f.autorizaTraslado
  );
}

/** Datos de la cuenta del acudiente, o null si no se cargó ninguno. */
export function datosDeFamilia(input: AltaJugadorInput) {
  if (!hayAcudiente(input) || !input.acudienteNombre || !input.acudienteEmail) return null;
  return {
    nombre: input.acudienteNombre,
    email: input.acudienteEmail,
    telefono: input.acudienteTelefono ?? null,
    tipoDocumento: input.acudienteTipoDocumento,
    numeroDocumento: input.acudienteNumeroDocumento ?? null,
    direccion: input.acudienteDireccion,
  };
}

/**
 * Detalle que va al `motivo` del AuditLog. Dice QUÉ se cargó (no los valores:
 * el log no debe duplicar datos sensibles) y cómo quedó la familia.
 */
export function detalleAuditoriaAlta(args: {
  ficha: FichaGuardada;
  familia: "CREADA" | "VINCULADA" | "NINGUNA";
  motivoSoporte?: string;
  /** El vínculo de la cuenta creada espera que la escuela lo confirme (alta del DT). */
  vinculoPorConfirmar?: boolean;
}): string {
  return [
    args.motivoSoporte?.trim(),
    `ficha=${fichaTieneDatos(args.ficha) ? "si" : "no"}`,
    `familia=${args.familia.toLowerCase()}`,
    args.familia === "CREADA" ? "autorizacionAcudiente=declarada por quien da de alta" : null,
    args.vinculoPorConfirmar ? "vinculo=por confirmar por la escuela" : null,
  ]
    .filter(Boolean)
    .join(" · ");
}
