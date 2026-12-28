import { randomBytes } from "node:crypto";
import type { AuthContext } from "@/lib/auth/context";
import { requirePermiso } from "@/lib/auth/guards";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { PAGINA_MAXIMA } from "@/lib/parametros-url";
import {
  listarCuentasAdmin,
  contarCuentasAdmin,
  obtenerCuentaAdmin,
  actualizarUserDatos,
  ponerPasswordTemporal,
  restablecerPasswordDeFamilia,
} from "@/repositories/user.repository";
import { invalidarTokensDe } from "@/repositories/token-auth.repository";
import {
  obtenerEscuela,
  slugExisteGlobal,
  emailExisteGlobal,
  actualizarEscuelaAdmin,
  obtenerEscuelasDropdown,
} from "@/repositories/escuela.repository";
import { registrarAuditoria } from "@/services/audit.service";
import { hashPassword, generarPasswordTemporal } from "@/lib/auth/password";
import type {
  UsuarioEditarInput,
  EscuelaEditarInput,
} from "@/lib/validators/gestion";
import type { Rol } from "@/types";

// Gestión global de usuarios y escuelas (G4). Solo SUPER_ADMIN; auditado.
// Es administración de la plataforma: excepción declarada a la sesión de soporte
// y al motivo obligatorio (AGENTS.md §5, DECISIONES.md §95).

export interface UsuarioAdminDTO {
  id: string;
  nombre: string;
  email: string;
  rol: Rol;
  escuelaId: string | null;
  escuelaNombre: string | null;
  activo: boolean;
  bloqueado: boolean;
  bloqueoTipo: string | null;
}

/** Cuentas por página, como mucho: el tope no depende de quién llame. */
const TAMANO_MAXIMO = 100;
const enteroEntre = (valor: number, maximo: number) =>
  Math.min(maximo, Math.max(1, Math.trunc(valor) || 1));

export async function listarUsuariosAdmin(
  ctx: AuthContext,
  filtros: {
    rol?: string;
    escuelaId?: string;
    busqueda?: string;
    pagina?: number;
    limit?: number;
  } = {},
): Promise<{
  registros: UsuarioAdminDTO[];
  total: number;
  totalPaginas: number;
  pagina: number;
}> {
  requirePermiso(ctx, "GESTIONAR_ESCUELAS");

  const page = enteroEntre(filtros.pagina ?? 1, PAGINA_MAXIMA);
  const limit = enteroEntre(filtros.limit ?? 10, TAMANO_MAXIMO);
  const skip = (page - 1) * limit;

  const repoFiltros = {
    rol: filtros.rol,
    escuelaId: filtros.escuelaId,
    busqueda: filtros.busqueda,
    skip,
    take: limit,
  };

  const [rows, total] = await Promise.all([
    listarCuentasAdmin(repoFiltros),
    contarCuentasAdmin({
      rol: filtros.rol,
      escuelaId: filtros.escuelaId,
      busqueda: filtros.busqueda,
    }),
  ]);

  const items = rows.map((u) => ({
    id: u.id,
    nombre: u.nombre,
    email: u.email,
    rol: u.rol as Rol,
    escuelaId: u.escuelaId,
    escuelaNombre: u.escuela?.nombre ?? null,
    activo: u.activo,
    bloqueado: u.bloqueado,
    bloqueoTipo: u.bloqueoTipo,
  }));

  return {
    registros: items,
    total,
    totalPaginas: Math.ceil(total / limit),
    pagina: page,
  };
}

export async function listarEscuelasParaSelector(
  ctx: AuthContext,
): Promise<{ id: string; nombre: string }[]> {
  requirePermiso(ctx, "GESTIONAR_ESCUELAS");
  return obtenerEscuelasDropdown();
}

/**
 * Edita una cuenta desde la plataforma. El acceso (`activo`) solo se escribe cuando
 * cambia: guardar otros datos no decide nada sobre una cuenta rechazada. Reactivar
 * una cuenta la deja con una contraseña que nadie conoce, para que ninguna sesión de
 * antes reviva; se restablece con el flujo de siempre (`reiniciarClaveUsuarioAdmin`)
 * y el resultado avisa que hace falta.
 */
export async function editarUsuarioAdmin(
  ctx: AuthContext,
  data: UsuarioEditarInput,
): Promise<{ reactivada: boolean }> {
  requirePermiso(ctx, "GESTIONAR_ESCUELAS");
  const user = await obtenerCuentaAdmin(data.userId);
  if (!user) throw new NotFoundError("Usuario no encontrado.");
  if (user.id === ctx.userId && !data.activo) {
    throw new ValidationError("No puedes desactivar tu propia cuenta.");
  }
  const cambiaEmail = data.email !== user.email;
  if (cambiaEmail && (await emailExisteGlobal(data.email))) {
    throw new ValidationError("Ya existe un usuario con ese email.");
  }
  const cambiaAcceso = data.activo !== user.activo;
  const reactivada = cambiaAcceso && data.activo;
  await actualizarUserDatos(user.id, {
    nombre: data.nombre,
    ...(cambiaAcceso ? { activo: data.activo } : {}),
    ...(reactivada
      ? { passwordHash: await hashPassword(randomBytes(32).toString("hex")) }
      : {}),
    // Nadie probó todavía el buzón nuevo: la verificación deja de valer.
    ...(cambiaEmail
      ? { email: data.email, emailVerificado: false, emailVerificadoEn: null }
      : {}),
  });
  // Qué cambió, para poder deshacerlo: del correo se guarda el anterior.
  const cambios = [
    data.nombre !== user.nombre && `nombre (antes ${user.nombre})`,
    cambiaEmail && `correo (antes ${user.email})`,
    cambiaAcceso && (reactivada ? "cuenta reactivada: contraseña anulada" : "cuenta desactivada"),
  ].filter(Boolean);
  await registrarAuditoria(ctx, {
    accion: "EDITAR_USUARIO",
    entidad: "User",
    entidadId: user.id,
    escuelaId: user.escuelaId,
    motivo: cambios.length > 0 ? `Cambió ${cambios.join(", ")}` : undefined,
  });
  return { reactivada };
}

export async function reiniciarClaveUsuarioAdmin(
  ctx: AuthContext,
  userId: string,
): Promise<{ email: string; passwordTemporal: string }> {
  requirePermiso(ctx, "GESTIONAR_ESCUELAS");
  const user = await obtenerCuentaAdmin(userId);
  if (!user) throw new NotFoundError("Usuario no encontrado.");
  if (user.id === ctx.userId) {
    throw new ValidationError("Usa 'Mi cuenta' para cambiar tu contraseña.");
  }
  const passwordTemporal = generarPasswordTemporal();
  const passwordHash = await hashPassword(passwordTemporal);
  if (user.rol === "JUGADOR") {
    await restablecerPasswordDeFamilia(user.id, passwordHash);
    // Un cambio de correo pedido antes no puede aplicarse después.
    await invalidarTokensDe(user.id, "CAMBIO_EMAIL");
  } else {
    await ponerPasswordTemporal(user.id, passwordHash);
  }
  await registrarAuditoria(ctx, {
    // Código ya escrito en registros históricos: no se renombra (`lib/auditoria.ts`).
    accion: "RESET_PASSWORD_USUARIO",
    entidad: "User",
    entidadId: user.id,
    escuelaId: user.escuelaId,
  });
  return { email: user.email, passwordTemporal };
}

export async function editarEscuelaSuperAdmin(
  ctx: AuthContext,
  data: EscuelaEditarInput,
): Promise<void> {
  requirePermiso(ctx, "GESTIONAR_ESCUELAS");
  const escuela = await obtenerEscuela(data.escuelaId);
  if (!escuela) throw new NotFoundError("Escuela no encontrada.");
  if (data.slug !== escuela.slug && (await slugExisteGlobal(data.slug))) {
    throw new ValidationError("Ese slug ya está en uso por otra escuela.");
  }
  await actualizarEscuelaAdmin(escuela.id, {
    nombre: data.nombre,
    slug: data.slug,
    colorPrimario: data.colorPrimario,
    activa: data.activa,
  });
  // Qué cambió, para poder deshacerlo: se guarda el valor anterior.
  const cambios = [
    data.nombre !== escuela.nombre && `nombre (antes ${escuela.nombre})`,
    data.slug !== escuela.slug && `dirección pública (antes ${escuela.slug})`,
    data.colorPrimario !== escuela.colorPrimario && `color (antes ${escuela.colorPrimario})`,
    data.activa !== escuela.activa && (data.activa ? "escuela activada" : "escuela desactivada"),
  ].filter(Boolean);
  await registrarAuditoria(ctx, {
    accion: "EDITAR_ESCUELA",
    entidad: "Escuela",
    entidadId: escuela.id,
    escuelaId: escuela.id,
    motivo: cambios.length > 0 ? `Cambió ${cambios.join(", ")}` : undefined,
  });
}
