/**
 * Datos de salud desde la cuenta de la familia: otorgar o revocar la
 * autorización y cargar la ficha médica de sus propios jugadores. Estatura, peso
 * y lesiones van por `ficha-fisica.service`, con las mismas reglas.
 *
 * Solo la familia autoriza, y su decisión queda sellada
 * (`saludDecididaPorFamiliaEn`). Ver o cambiar los datos exige el correo
 * verificado: tras un reinicio de clave, quien recibió la temporal no llega a
 * ellos sin acceso al buzón.
 */
import type { AuthContext } from "@/lib/auth/context";
import { requireRole } from "@/lib/auth/guards";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { huellaDeFicha, valoresEditables } from "@/lib/ficha-huella";
import { saludAutorizada } from "@/lib/salud-autorizacion";
import type { FichaMedicaFamiliaInput } from "@/lib/validators/gestion";
import {
  actualizarSaludPorFamilia,
  decidirAutorizacionSalud,
  listarHijos,
} from "@/repositories/jugador.repository";
import { prepararAvisoDeSalud } from "@/services/aviso-salud.service";
import { armarFichaFisica, type FichaFisicaDTO } from "@/services/ficha-fisica.service";
import {
  cargarJugadorPropio,
  correoVerificado,
  exigirCorreoVerificado,
} from "@/services/jugador-propio";

export interface FichaMedicaFamiliaDTO {
  eps: string | null;
  rh: string | null;
  alergias: string | null;
  condicionesMedicas: string | null;
  aptoMedicoVence: string | null;
  contactoEmergenciaNombre: string | null;
  contactoEmergenciaTelefono: string | null;
  contactoEmergenciaParentesco: string | null;
  /** Lo que había al abrir el formulario: un guardado viejo no pisa nada. */
  huella: string;
}

export interface SaludFamiliaDTO {
  jugadorId: string;
  nombre: string;
  autorizada: boolean;
  autorizadaEn: string | null;
  decididaPorFamiliaEn: string | null;
  /** Sin el correo verificado no viaja ningún dato de salud. */
  requiereVerificarCorreo: boolean;
  /** `null` sin autorización o sin verificar: ni siquiera viaja. */
  medica: FichaMedicaFamiliaDTO | null;
  fisica: FichaFisicaDTO;
}

const SIN_AUTORIZACION = "Primero autoriza el tratamiento de los datos de salud.";
const FICHA_VIEJA = "La ficha cambió mientras la editabas. Recarga la página y vuelve a guardar.";

/** Una entrada por cada jugador vinculado a la cuenta de la familia. */
export async function obtenerSaludDeMisJugadores(
  ctx: AuthContext,
): Promise<SaludFamiliaDTO[]> {
  requireRole(ctx, ["JUGADOR"]);
  const [hijos, verificado] = await Promise.all([
    listarHijos(ctx.userId),
    correoVerificado(ctx.userId),
  ]);
  // Se filtra en vez de lanzar: un vínculo de otra escuela no puede dejar a la
  // familia sin su perfil.
  return Promise.all(
    hijos
      .filter((h) => h.escuelaId === ctx.escuelaId)
      .map(async (h) => {
        const fisica = await armarFichaFisica(h, { oculta: !verificado });
        const autorizada = saludAutorizada(h);
        return {
          jugadorId: h.id,
          nombre: fisica.nombre,
          autorizada,
          autorizadaEn: autorizada
            ? (h.autorizacionDatosSaludEn?.toISOString() ?? null)
            : null,
          decididaPorFamiliaEn: h.saludDecididaPorFamiliaEn?.toISOString() ?? null,
          requiereVerificarCorreo: !verificado,
          medica:
            autorizada && verificado
              ? {
                  eps: h.eps,
                  rh: h.rh,
                  alergias: h.alergias,
                  condicionesMedicas: h.condicionesMedicas,
                  aptoMedicoVence: h.aptoMedicoVence?.toISOString() ?? null,
                  contactoEmergenciaNombre: h.contactoEmergenciaNombre,
                  contactoEmergenciaTelefono: h.contactoEmergenciaTelefono,
                  contactoEmergenciaParentesco: h.contactoEmergenciaParentesco,
                  huella: huellaDeFicha(h, "familia"),
                }
              : null,
          fisica,
        };
      }),
  );
}

export interface SaludPorAutorizarDTO {
  jugadorId: string;
  nombre: string;
}

/** Hijos por los que la familia todavía no ha decidido sobre los datos de salud. */
export async function listarSaludPorAutorizar(
  ctx: AuthContext,
): Promise<SaludPorAutorizarDTO[]> {
  requireRole(ctx, ["JUGADOR"]);
  const hijos = await listarHijos(ctx.userId);
  return hijos
    .filter((h) => h.escuelaId === ctx.escuelaId && !h.saludDecididaPorFamiliaEn)
    .map((h) => ({ jugadorId: h.id, nombre: h.nombre }));
}

/**
 * Otorgar exige el correo verificado, igual que la autorización de la foto: así
 * se sabe que autoriza el acudiente. Revocar se permite siempre y conserva lo
 * guardado, oculto.
 */
export async function actualizarAutorizacionSalud(
  ctx: AuthContext,
  jugadorId: string,
  autoriza: boolean,
): Promise<void> {
  const jugador = await cargarJugadorPropio(ctx, jugadorId);
  if (autoriza) {
    await exigirCorreoVerificado(ctx.userId, "Para autorizar los datos de salud");
  }
  // Retirar algo que ya no valía no cambia lo que ve la escuela: no se avisa.
  const avisos =
    !autoriza && saludAutorizada(jugador)
      ? await prepararAvisoDeSalud(jugador, "AUTORIZACION_RETIRADA")
      : [];
  const ahora = new Date();
  const res = await decidirAutorizacionSalud(
    jugador.escuelaId,
    jugador.id,
    {
      autorizaDatosSalud: autoriza,
      autorizacionDatosSaludEn: autoriza ? ahora : null,
      saludDecididaPorFamiliaEn: ahora,
    },
    {
      auditoria: {
        actorId: ctx.userId,
        actorRol: ctx.rol,
        accion: autoriza ? "OTORGAR_AUTORIZACION_SALUD" : "REVOCAR_AUTORIZACION_SALUD",
        entidad: "Jugador",
        entidadId: jugador.id,
        escuelaId: jugador.escuelaId,
      },
      avisos,
    },
  );
  if (res.count === 0) throw new NotFoundError("Jugador no encontrado.");
}

export async function actualizarFichaMedicaFamilia(
  ctx: AuthContext,
  data: FichaMedicaFamiliaInput,
): Promise<void> {
  const jugador = await cargarJugadorPropio(ctx, data.jugadorId);
  await exigirCorreoVerificado(ctx.userId, "Para ver o cambiar los datos de salud");
  if (!saludAutorizada(jugador)) throw new ValidationError(SIN_AUTORIZACION);
  if (data.huella !== huellaDeFicha(jugador, "familia")) {
    throw new ValidationError(FICHA_VIEJA);
  }
  const nueva = {
    eps: data.eps,
    rh: data.rh,
    alergias: data.alergias,
    condicionesMedicas: data.condicionesMedicas,
    aptoMedicoVence: data.aptoMedicoVence,
    contactoEmergenciaNombre: data.contactoEmergenciaNombre,
    contactoEmergenciaTelefono: data.contactoEmergenciaTelefono ?? null,
    contactoEmergenciaParentesco: data.contactoEmergenciaParentesco,
  };
  // Las fechas se comparan por su valor; vacío y ausente son lo mismo.
  const valor = (v: unknown) => (v instanceof Date ? v.getTime() : (v ?? null));
  const cambio = (Object.keys(nueva) as (keyof typeof nueva)[]).some(
    (campo) => valor(jugador[campo]) !== valor(nueva[campo]),
  );
  const res = await actualizarSaludPorFamilia(
    jugador.escuelaId,
    jugador.id,
    nueva,
    valoresEditables(jugador, "familia"),
    {
      auditoria: {
        actorId: ctx.userId,
        actorRol: ctx.rol,
        accion: "EDITAR_FICHA_MEDICA",
        entidad: "Jugador",
        entidadId: jugador.id,
        escuelaId: jugador.escuelaId,
      },
      avisos: cambio ? await prepararAvisoDeSalud(jugador, "FICHA_ACTUALIZADA") : [],
    },
  );
  if (res.count === 0) throw new ValidationError(FICHA_VIEJA);
}
