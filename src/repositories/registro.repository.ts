import { db } from "@/lib/db";
import { generarCodigoInvitacion } from "@/lib/codes";
import { datosDeAuditoria } from "@/repositories/audit.repository";
import type { NotificacionData } from "@/repositories/notificacion.repository";

/**
 * Repositorio de registro de familias (Capa 4). La atomicidad multi-tabla y las
 * re-lecturas anti-carrera (TOCTOU) viven acá, no en el servicio: la guarda final
 * debe ocurrir dentro de la misma transacción que la escritura. El servicio hace
 * la validación de negocio previa y mapea el resultado a un error de dominio.
 */

export type ResultadoRegistro = { ok: true } | { ok: false; motivo: "CODIGO_AGOTADO" };

export type ResultadoVinculacion =
  | { ok: true; cuentaId: string }
  | { ok: false; motivo: "YA_VINCULADO" | "CUENTA_NO_DISPONIBLE" };

/** Cuenta de familia recién creada: lo que aceptó y declaró, con fecha y versión. */
interface CuentaDeFamilia {
  escuelaId: string;
  padreEmail: string;
  padrePasswordHash: string;
  padreNombre: string;
  terminosAceptadosEn: Date;
  terminosVersion: string;
  declaracionAcudienteEn: Date;
  declaracionAcudienteVersion: string;
}

const datosDeCuenta = (input: CuentaDeFamilia) => ({
  email: input.padreEmail,
  passwordHash: input.padrePasswordHash,
  nombre: input.padreNombre,
  rol: "JUGADOR",
  escuelaId: input.escuelaId,
  terminosAceptadosEn: input.terminosAceptadosEn,
  terminosVersion: input.terminosVersion,
  declaracionAcudienteEn: input.declaracionAcudienteEn,
  declaracionAcudienteVersion: input.declaracionAcudienteVersion,
});

/** Algo cambió en el medio: se deshace la transacción. */
class Deshacer extends Error {
  constructor(readonly motivo: "YA_VINCULADO" | "CUENTA_NO_DISPONIBLE") {
    super(motivo);
  }
}

/**
 * Crea (atómico) la cuenta del padre + el jugador PENDIENTE e incrementa los usos
 * del código. Re-lee el código dentro de la transacción para no exceder usos en
 * una carrera; si ya se agotó, no escribe nada y devuelve el motivo.
 */
export function crearPadreYJugadorConCodigo(
  input: CuentaDeFamilia & {
    codigoId: string;
    categoriaId: string;
    jugadorNombre: string;
    jugadorApellido: string;
    fechaNacimiento: Date;
    posicion: string;
    genero: string | null;
  },
): Promise<ResultadoRegistro> {
  return db.$transaction(async (tx) => {
    // tenant-global: re-lectura del MISMO código (por id) ya validado por el
    // servicio; guarda anti-carrera dentro de la transacción.
    const fresco = await tx.codigoInvitacion.findUnique({
      where: { id: input.codigoId },
    });
    if (!fresco || fresco.usos >= fresco.usosMaximos || !fresco.activo) {
      return { ok: false, motivo: "CODIGO_AGOTADO" };
    }

    const padre = await tx.user.create({ data: datosDeCuenta(input) });
    await tx.jugador.create({
      data: {
        escuelaId: input.escuelaId,
        categoriaId: input.categoriaId,
        codigoJugador: generarCodigoInvitacion(),
        padreUserId: padre.id,
        cuentaUserId: padre.id,
        nombre: input.jugadorNombre,
        apellido: input.jugadorApellido,
        fechaNacimiento: input.fechaNacimiento,
        posicion: input.posicion,
        genero: input.genero,
        estado: "PENDIENTE",
      },
    });
    // tenant-global: incrementa los usos del mismo código ya validado en esta tx.
    await tx.codigoInvitacion.update({
      where: { id: input.codigoId },
      data: { usos: { increment: 1 } },
    });
    return { ok: true };
  });
}

/**
 * Crea (atómico) la cuenta del padre y la vincula, POR CONFIRMAR, a un jugador YA
 * existente, con su rastro y el aviso a la dirección. Con `cuentaRechazada` no
 * crea nada: reactiva la cuenta que un rechazo dejó desactivada. Guarda la misma
 * contraseña con un hash nuevo, así las sesiones y los códigos de antes del
 * rechazo no vuelven; la verificación del correo no se toca. La escritura exige
 * además el hash que se leyó: si su dueño recuperó la contraseña en el medio, no
 * la pisa y se responde como cuenta no disponible. Si el jugador ya tiene padre
 * no escribe nada; las escrituras son condicionales, así que dos solicitudes no
 * pueden cruzarse.
 */
export async function vincularPadreAJugador(
  input: CuentaDeFamilia & {
    jugadorId: string;
    avisos: NotificacionData[];
    /** La cuenta rechazada tal como se leyó (id y hash de su contraseña). */
    cuentaRechazada?: { id: string; passwordHash: string } | null;
  },
): Promise<ResultadoVinculacion> {
  const { jugadorId, escuelaId, cuentaRechazada } = input;
  try {
    const cuentaId = await db.$transaction(async (tx) => {
      let padreId = cuentaRechazada?.id;
      if (cuentaRechazada && padreId) {
        const { nombre, terminosAceptadosEn, terminosVersion } = datosDeCuenta(input);
        const reactivada = await tx.user.updateMany({
          where: {
            id: padreId,
            escuelaId,
            rol: "JUGADOR",
            activo: false,
            desactivadaPorRechazoEn: { not: null },
            passwordHash: cuentaRechazada.passwordHash,
          },
          data: {
            activo: true,
            desactivadaPorRechazoEn: null,
            passwordHash: input.padrePasswordHash,
            nombre,
            terminosAceptadosEn,
            terminosVersion,
            declaracionAcudienteEn: input.declaracionAcudienteEn,
            declaracionAcudienteVersion: input.declaracionAcudienteVersion,
          },
        });
        if (reactivada.count === 0) throw new Deshacer("CUENTA_NO_DISPONIBLE");
        await tx.tokenAuth.updateMany({
          where: { userId: padreId, usadoEn: null },
          data: { usadoEn: new Date() },
        });
      } else {
        padreId = (await tx.user.create({ data: datosDeCuenta(input) })).id;
      }
      const res = await tx.jugador.updateMany({
        where: { id: jugadorId, escuelaId, padreUserId: null },
        data: {
          padreUserId: padreId,
          vinculoPorConfirmarDesde: new Date(),
          vinculoInscritoPorId: null,
        },
      });
      if (res.count === 0) throw new Deshacer("YA_VINCULADO");
      await tx.auditLog.create({
        data: datosDeAuditoria({
          actorId: padreId,
          actorRol: "JUGADOR",
          accion: "SOLICITAR_VINCULO",
          entidad: "Jugador",
          entidadId: jugadorId,
          escuelaId,
          motivo: cuentaRechazada ? "nuevo intento tras un rechazo" : undefined,
        }),
      });
      if (input.avisos.length > 0) {
        await tx.notificacion.createMany({ data: input.avisos });
      }
      return padreId;
    });
    return { ok: true, cuentaId };
  } catch (e) {
    if (e instanceof Deshacer) return { ok: false, motivo: e.motivo };
    throw e;
  }
}
