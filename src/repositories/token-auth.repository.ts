import { db } from "@/lib/db";
import { MAX_INTENTOS_CODIGO } from "@/lib/tokens";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Repositorio de tokens de autenticación por correo (Capa 4). TokenAuth no es un
 * modelo de tenant (no tiene escuelaId): es por usuario, así que estas queries
 * filtran por userId/tipo/hash, no por escuela.
 */

export type TipoTokenAuth =
  | "RECUPERACION"
  | "SET_PASSWORD"
  | "VERIFICACION_EMAIL"
  | "OTP"
  | "CAMBIO_EMAIL";

/**
 * Guarda un código nuevo y deja sin efecto los anteriores del mismo tipo, todo o
 * nada: si la emisión falla a mitad, el código que ya tenía sigue sirviendo.
 *
 * Con 6 dígitos, tarde o temprano a alguien le toca un código que ya recibió: la fila
 * vieja con ese hash se borra para que `tokenHash` (@unique) no rechace la nueva.
 */
export async function emitirTokenAuth(input: {
  userId: string;
  tipo: TipoTokenAuth;
  tokenHash: string;
  expiraEn: Date;
  // Solo para CAMBIO_EMAIL: correo nuevo a aplicar al confirmar el código.
  emailNuevo?: string;
}): Promise<void> {
  await db.$transaction([
    db.tokenAuth.updateMany({
      where: { userId: input.userId, tipo: input.tipo, usadoEn: null },
      data: { usadoEn: new Date() },
    }),
    db.tokenAuth.deleteMany({
      where: { userId: input.userId, tokenHash: input.tokenHash },
    }),
    db.tokenAuth.create({ data: input }),
  ]);
}

/**
 * Token vigente de un usuario por tipo (sin hash). Permite contar intentos
 * fallidos sobre el token aunque el código presentado no coincida.
 */
export function buscarTokenVigenteDe(userId: string, tipo: TipoTokenAuth) {
  return db.tokenAuth.findFirst({
    where: { userId, tipo, usadoEn: null, expiraEn: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
}

/** Un código ya validado, con lo que hace falta para gastarlo. */
export interface CodigoValidado {
  id: string;
  userId: string;
  tipo: TipoTokenAuth;
}

/**
 * Gasta un código dentro de una transacción. La condición va en la propia
 * escritura: si dos pedidos llegan juntos con el mismo código, la base deja pasar a
 * uno solo y el otro recibe `false`. Llamarla ANTES de aplicar cualquier efecto.
 *
 * También gasta los hermanos del mismo tipo: dos emisiones simultáneas pueden dejar
 * dos códigos vivos, y usar uno no debe dejar servible al otro.
 */
export async function gastarCodigo(
  tx: Pick<Prisma.TransactionClient, "tokenAuth">,
  codigo: CodigoValidado,
): Promise<boolean> {
  const ahora = new Date();
  const { count } = await tx.tokenAuth.updateMany({
    where: {
      id: codigo.id,
      usadoEn: null,
      expiraEn: { gt: ahora },
      intentos: { lt: MAX_INTENTOS_CODIGO },
    },
    data: { usadoEn: ahora },
  });
  if (count !== 1) return false;
  await tx.tokenAuth.updateMany({
    where: { userId: codigo.userId, tipo: codigo.tipo, usadoEn: null },
    data: { usadoEn: ahora },
  });
  return true;
}

/** Gasta un código que no va acompañado de otra escritura (el ingreso por OTP). */
export function consumirCodigo(codigo: CodigoValidado): Promise<boolean> {
  return db.$transaction((tx) => gastarCodigo(tx, codigo));
}

export function incrementarIntentos(id: string) {
  return db.tokenAuth.update({
    where: { id },
    data: { intentos: { increment: 1 } },
  });
}

/** Invalida los códigos vigentes de un tipo (p. ej. un cambio de correo a medio hacer). */
export function invalidarTokensDe(userId: string, tipo: TipoTokenAuth) {
  return db.tokenAuth.updateMany({
    where: { userId, tipo, usadoEn: null },
    data: { usadoEn: new Date() },
  });
}
