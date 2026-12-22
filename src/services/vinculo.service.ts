/**
 * Confirmación, por la escuela, de quien se vinculó a un jugador que YA existía.
 * Hasta entonces esa cuenta no ve nada del jugador (`lib/vinculo`).
 *
 * Solo la dirección de la escuela confirma o rechaza: el entrenador ve los
 * códigos de jugador, así que no puede ser quien apruebe.
 */
import type { AuthContext } from "@/lib/auth/context";
import { requireEscuela, requireRole } from "@/lib/auth/guards";
import { NotFoundError, ValidationError } from "@/lib/errors";
import {
  confirmarVinculoPendiente,
  contarVinculosPendientes,
  listarEsperasDeCuenta,
  listarVinculosPendientes,
  obtenerVinculoPendiente,
  rechazarVinculoPendiente,
} from "@/repositories/vinculo.repository";
import { armarNotificaciones } from "@/services/notificacion.service";

export interface VinculoPendienteDTO {
  jugadorId: string;
  jugadorNombre: string;
  categoriaNombre: string;
  solicitanteId: string;
  solicitanteNombre: string;
  solicitanteEmail: string;
  /** Sin verificar no se puede confirmar. */
  correoVerificado: boolean;
  desde: string;
}

const SIN_VERIFICAR =
  "Esa cuenta todavía no ha verificado su correo. Pídele a la familia que entre y lo verifique para poder confirmarla.";
const YA_NO_ESTA = "Esa solicitud ya no está pendiente. Recarga la página.";

function exigirDireccion(ctx: AuthContext): string {
  requireRole(ctx, ["ESCUELA_ADMIN"]);
  return requireEscuela(ctx);
}

export async function listarVinculosPorConfirmar(
  ctx: AuthContext,
): Promise<VinculoPendienteDTO[]> {
  const filas = await listarVinculosPendientes(exigirDireccion(ctx));
  return filas.flatMap((j) =>
    j.padre
      ? [
          {
            jugadorId: j.id,
            jugadorNombre: `${j.nombre} ${j.apellido}`,
            categoriaNombre: j.categoria.nombre,
            solicitanteId: j.padre.id,
            solicitanteNombre: j.padre.nombre,
            solicitanteEmail: j.padre.email,
            correoVerificado: j.padre.emailVerificado,
            desde: j.vinculoPorConfirmarDesde!.toISOString(),
          },
        ]
      : [],
  );
}

export async function contarVinculosPorConfirmar(ctx: AuthContext): Promise<number> {
  return contarVinculosPendientes(exigirDireccion(ctx));
}

async function cargarPendiente(ctx: AuthContext, jugadorId: string, solicitanteId: string) {
  const escuelaId = exigirDireccion(ctx);
  const jugador = await obtenerVinculoPendiente(escuelaId, jugadorId, solicitanteId);
  if (!jugador) throw new NotFoundError(YA_NO_ESTA);
  return { escuelaId, jugador };
}

const auditoriaDe = (ctx: AuthContext, escuelaId: string, accion: string, jugadorId: string) => ({
  actorId: ctx.userId,
  actorRol: ctx.rol,
  accion,
  entidad: "Jugador",
  entidadId: jugadorId,
  escuelaId,
});

export async function confirmarVinculo(
  ctx: AuthContext,
  jugadorId: string,
  solicitanteId: string,
): Promise<void> {
  const { escuelaId, jugador } = await cargarPendiente(ctx, jugadorId, solicitanteId);
  // Los datos del formulario los escribe quien reclama: solo el código enviado
  // al buzón prueba que el correo que ve la escuela es suyo.
  if (!jugador.padre?.emailVerificado) throw new ValidationError(SIN_VERIFICAR);
  const res = await confirmarVinculoPendiente({
    escuelaId,
    jugadorId,
    solicitanteId,
    auditoria: auditoriaDe(ctx, escuelaId, "CONFIRMAR_VINCULO", jugadorId),
    avisos: armarNotificaciones([solicitanteId], {
      tipo: "SISTEMA",
      titulo: "La escuela confirmó tu vínculo",
      cuerpo: `Ya puedes ver a ${jugador.nombre} en tu cuenta.`,
      url: "/jugador",
    }),
  });
  if (!res.ok) throw new NotFoundError(YA_NO_ESTA);
}

export async function rechazarVinculo(
  ctx: AuthContext,
  jugadorId: string,
  solicitanteId: string,
): Promise<{ cuentaDesactivada: boolean }> {
  const { escuelaId } = await cargarPendiente(ctx, jugadorId, solicitanteId);
  const res = await rechazarVinculoPendiente({
    escuelaId,
    jugadorId,
    solicitanteId,
    auditoria: auditoriaDe(ctx, escuelaId, "RECHAZAR_VINCULO", jugadorId),
    // Sin el nombre del menor: para esa cuenta nunca fue suyo.
    avisos: armarNotificaciones([solicitanteId], {
      tipo: "SISTEMA",
      titulo: "La escuela no confirmó tu solicitud de vínculo",
      cuerpo: "Si crees que es un error, comunícate con la escuela.",
    }),
  });
  if (!res.ok) throw new NotFoundError(YA_NO_ESTA);
  return { cuentaDesactivada: res.cuentaDesactivada };
}

export interface EsperaDeVinculoDTO {
  escuelaNombre: string;
  /** Los códigos que escribió la propia cuenta: nada más del jugador. */
  codigos: string[];
}

/** `null` si la cuenta no está esperando ninguna confirmación. */
export async function obtenerMiEsperaDeVinculo(
  ctx: AuthContext,
): Promise<EsperaDeVinculoDTO | null> {
  requireRole(ctx, ["JUGADOR"]);
  const filas = await listarEsperasDeCuenta(ctx.userId);
  if (filas.length === 0) return null;
  return {
    escuelaNombre: filas[0].escuela.nombre,
    codigos: filas.flatMap((f) => (f.codigoJugador ? [f.codigoJugador] : [])),
  };
}
