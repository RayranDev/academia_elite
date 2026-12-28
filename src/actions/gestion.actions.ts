"use server";

import { invalidarLandingsPublicas } from "@/lib/landing-cache";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { signOut } from "@/auth";
import { borrarHijoActivo } from "@/lib/auth/cookie-hijo-activo";
import { requireAuthContext } from "@/lib/auth/session";
import { mapError, type ActionResult } from "@/lib/action-result";
import { ValidationError } from "@/lib/errors";
import { textoSeguro } from "@/lib/validators/sanitizar";
import { rateLimit } from "@/lib/rate-limit";
import { urlBase } from "@/lib/url";
import { avisarSetPassword } from "@/services/recuperacion.service";
import {
  jugadorEditarSchema,
  estadoJugadorSchema,
  eliminarJugadorSchema,
  bloqueoSchema,
  bloqueoMasivoSchema,
  dtEditarSchema,
  usuarioEditarSchema,
  escuelaEditarSchema,
  cambiarPasswordSchema,
  fichaMedicaSchema,
} from "@/lib/validators/gestion";
import {
  editarJugador,
  obtenerFichaMedicaEscuela,
  actualizarFichaMedica,
  cambiarEstadoJugadorGestion,
  eliminarJugadorLogico,
  restaurarJugador,
  reiniciarClaveFamilia,
  reiniciarClaveFamiliaDt,
  type FichaMedicaEscuelaDTO,
} from "@/services/gestion-jugadores.service";
import {
  bloquearAccesoJugador,
  bloquearAccesoJugadores,
  desbloquearAccesoJugador,
  type ResultadoBloqueoMasivo,
} from "@/services/bloqueo.service";
import { actualizarDt, reiniciarClaveDt } from "@/services/entrenador.service";
import {
  editarUsuarioAdmin,
  reiniciarClaveUsuarioAdmin,
  editarEscuelaSuperAdmin,
} from "@/services/admin-usuarios.service";
import { cambiarMiPassword } from "@/services/cuenta.service";
import {
  importarJugadores,
  type ResultadoImportacion,
} from "@/services/importacion.service";

// Server Actions del Sprint G (gestión). Frontera: sesión + Zod + rate limit
// en acciones sensibles; la autorización real vive en los servicios.

type Credenciales = { email: string; passwordTemporal: string };

const RUTAS_GESTION = ["/escuela/jugadores", "/admin/escuelas", "/escuela/dts"];

function revalidarGestion() {
  for (const ruta of RUTAS_GESTION) revalidatePath(ruta, "layout");
}

/**
 * Trae la ficha bajo demanda (al abrir el modal), no precargada con la lista:
 * es una lectura de datos sensibles y queda auditada — auditar las 20 filas de
 * la página solo por listarlas sería ruido, no trazabilidad.
 */
export async function obtenerFichaMedicaAction(
  jugadorId: string,
): Promise<ActionResult<FichaMedicaEscuelaDTO>> {
  try {
    const ctx = await requireAuthContext();
    const data = await obtenerFichaMedicaEscuela(ctx, jugadorId);
    return { ok: true, data };
  } catch (e) {
    return mapError(e);
  }
}

/** Ficha administrativa y médica (datos sensibles, HABEAS-DATA.md). Auditada. */
export async function actualizarFichaMedicaAction(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const ctx = await requireAuthContext();
    const parsed = fichaMedicaSchema.safeParse({
      jugadorId: formData.get("jugadorId"),
      tipoDocumento: formData.get("tipoDocumento") ?? "",
      numeroDocumento: formData.get("numeroDocumento") ?? "",
      eps: formData.get("eps") ?? "",
      rh: formData.get("rh") ?? "",
      alergias: formData.get("alergias") ?? "",
      condicionesMedicas: formData.get("condicionesMedicas") ?? "",
      aptoMedicoVence: formData.get("aptoMedicoVence") ?? "",
      contactoEmergenciaNombre: formData.get("contactoEmergenciaNombre") ?? "",
      contactoEmergenciaTelefono: formData.get("contactoEmergenciaTelefono") ?? "",
      contactoEmergenciaParentesco: formData.get("contactoEmergenciaParentesco") ?? "",
      autorizaTraslado: formData.get("autorizaTraslado") === "on",
      huella: formData.get("huella") ?? "",
    });
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "Datos inválidos.");
    }
    // En modo soporte el motivo de la sesión justifica y audita la escritura.
    await actualizarFichaMedica(ctx, parsed.data, ctx.soporte?.motivo);
    revalidarGestion();
    return { ok: true };
  } catch (e) {
    return mapError(e);
  }
}

export async function editarJugadorAction(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const ctx = await requireAuthContext();
    const parsed = jugadorEditarSchema.safeParse({
      jugadorId: formData.get("jugadorId"),
      nombre: formData.get("nombre"),
      apellido: formData.get("apellido"),
      fechaNacimiento: formData.get("fechaNacimiento"),
      posicion: formData.get("posicion"),
      dorsal: formData.get("dorsal") ?? "",
      categoriaId: formData.get("categoriaId"),
      genero: formData.get("genero") ?? "",
      pieHabil: formData.get("pieHabil") ?? "",
    });
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "Datos inválidos.");
    }
    // En modo soporte el motivo de la sesión justifica y audita la escritura.
    await editarJugador(ctx, parsed.data, ctx.soporte?.motivo);
    revalidarGestion();
    return { ok: true };
  } catch (e) {
    return mapError(e);
  }
}

export async function cambiarEstadoJugadorAction(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const ctx = await requireAuthContext();
    const parsed = estadoJugadorSchema.safeParse({
      jugadorId: formData.get("jugadorId"),
      estado: formData.get("estado"),
      motivo: formData.get("motivo"),
    });
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "Datos inválidos.");
    }
    await cambiarEstadoJugadorGestion(
      ctx,
      parsed.data.jugadorId,
      parsed.data.estado,
      parsed.data.motivo,
    );
    revalidarGestion();
    return { ok: true };
  } catch (e) {
    return mapError(e);
  }
}

export async function eliminarJugadorAction(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const ctx = await requireAuthContext();
    const parsed = eliminarJugadorSchema.safeParse({
      jugadorId: formData.get("jugadorId"),
      confirmacion: formData.get("confirmacion"),
      motivo: formData.get("motivo"),
    });
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "Datos inválidos.");
    }
    await eliminarJugadorLogico(
      ctx,
      parsed.data.jugadorId,
      parsed.data.confirmacion,
      parsed.data.motivo,
    );
    revalidarGestion();
    return { ok: true };
  } catch (e) {
    return mapError(e);
  }
}

export async function restaurarJugadorAction(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const ctx = await requireAuthContext();
    const jugadorId = formData.get("jugadorId");
    if (typeof jugadorId !== "string" || !jugadorId) {
      throw new ValidationError("Jugador inválido.");
    }
    await restaurarJugador(ctx, jugadorId, ctx.soporte?.motivo);
    revalidarGestion();
    return { ok: true };
  } catch (e) {
    return mapError(e);
  }
}

export async function bloquearAccesoAction(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const ctx = await requireAuthContext();
    const parsed = bloqueoSchema.safeParse({
      jugadorId: formData.get("jugadorId"),
      tipo: formData.get("tipo"),
      mensaje: formData.get("mensaje")?.toString() || undefined,
    });
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "Datos inválidos.");
    }
    await bloquearAccesoJugador(
      ctx,
      parsed.data.jugadorId,
      parsed.data.tipo,
      parsed.data.mensaje,
    );
    revalidarGestion();
    return { ok: true };
  } catch (e) {
    return mapError(e);
  }
}

export async function desbloquearAccesoAction(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const ctx = await requireAuthContext();
    const jugadorId = formData.get("jugadorId");
    if (typeof jugadorId !== "string" || !jugadorId) {
      throw new ValidationError("Jugador inválido.");
    }
    await desbloquearAccesoJugador(ctx, jugadorId, ctx.soporte?.motivo);
    revalidarGestion();
    return { ok: true };
  } catch (e) {
    return mapError(e);
  }
}

/**
 * Bloqueo en lote (panel de morosos, `/escuela/morosos`). `jugadorIds` viaja
 * como JSON en el FormData porque son varios ids, no un campo suelto — mismo
 * patrón que `entradas` en `validarSemanaDtAction`.
 */
export async function bloquearAccesoJugadoresAction(
  _prev: ActionResult<ResultadoBloqueoMasivo> | undefined,
  formData: FormData,
): Promise<ActionResult<ResultadoBloqueoMasivo>> {
  try {
    const ctx = await requireAuthContext();
    let jugadorIds: unknown;
    try {
      jugadorIds = JSON.parse((formData.get("jugadorIds") as string) ?? "[]");
    } catch {
      throw new ValidationError("Selección de jugadores inválida.");
    }
    const parsed = bloqueoMasivoSchema.safeParse({
      jugadorIds,
      tipo: formData.get("tipo"),
      mensaje: formData.get("mensaje")?.toString() || undefined,
    });
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "Datos inválidos.");
    }
    const data = await bloquearAccesoJugadores(
      ctx,
      parsed.data.jugadorIds,
      parsed.data.tipo,
      parsed.data.mensaje,
    );
    revalidatePath("/escuela/morosos");
    revalidatePath("/escuela/jugadores");
    revalidatePath("/escuela/membresias");
    return { ok: true, data };
  } catch (e) {
    return mapError(e);
  }
}

export async function reiniciarClaveFamiliaAction(
  _prev: ActionResult<Credenciales> | undefined,
  formData: FormData,
): Promise<ActionResult<Credenciales>> {
  try {
    const ctx = await requireAuthContext();
    const limite = await rateLimit(`resetpw:${ctx.userId}`, 10, 60 * 60 * 1000);
    if (!limite.ok) throw new ValidationError("Demasiados resets. Espera un momento.");
    const jugadorId = formData.get("jugadorId");
    if (typeof jugadorId !== "string" || !jugadorId) {
      throw new ValidationError("Jugador inválido.");
    }
    const data = await reiniciarClaveFamilia(ctx, jugadorId, ctx.soporte?.motivo);
    // La familia recibe el link para fijar su clave; así el staff no necesita
    // dictarle la temporal por teléfono o WhatsApp (canal que no controlamos).
    await avisarSetPassword(data.email, await urlBase());
    return { ok: true, data };
  } catch (e) {
    return mapError(e);
  }
}

export async function reiniciarClaveFamiliaDtAction(
  _prev: ActionResult<Credenciales> | undefined,
  formData: FormData,
): Promise<ActionResult<Credenciales>> {
  try {
    const ctx = await requireAuthContext();
    const limite = await rateLimit(`resetpw:${ctx.userId}`, 10, 60 * 60 * 1000);
    if (!limite.ok) throw new ValidationError("Demasiados resets. Espera un momento.");
    const jugadorId = formData.get("jugadorId");
    if (typeof jugadorId !== "string" || !jugadorId) {
      throw new ValidationError("Jugador inválido.");
    }
    const data = await reiniciarClaveFamiliaDt(ctx, jugadorId);
    await avisarSetPassword(data.email, await urlBase());
    return { ok: true, data };
  } catch (e) {
    return mapError(e);
  }
}

export async function actualizarDtAction(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const ctx = await requireAuthContext();
    const parsed = dtEditarSchema.safeParse({
      entrenadorId: formData.get("entrenadorId"),
      nombre: formData.get("nombre"),
      activo: formData.get("activo") === "on",
      categoriaIds: formData.getAll("categoriaIds").map(String),
    });
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "Datos inválidos.");
    }
    await actualizarDt(ctx, parsed.data);
    revalidatePath("/escuela/dts");
    return { ok: true };
  } catch (e) {
    return mapError(e);
  }
}

export async function reiniciarClaveDtAction(
  _prev: ActionResult<Credenciales> | undefined,
  formData: FormData,
): Promise<ActionResult<Credenciales>> {
  try {
    const ctx = await requireAuthContext();
    const limite = await rateLimit(`resetpw:${ctx.userId}`, 10, 60 * 60 * 1000);
    if (!limite.ok) throw new ValidationError("Demasiados resets. Espera un momento.");
    const entrenadorId = formData.get("entrenadorId");
    if (typeof entrenadorId !== "string" || !entrenadorId) {
      throw new ValidationError("DT inválido.");
    }
    const data = await reiniciarClaveDt(ctx, entrenadorId);
    return { ok: true, data };
  } catch (e) {
    return mapError(e);
  }
}

export async function editarUsuarioAction(
  _prev: ActionResult<{ reactivada: boolean }> | undefined,
  formData: FormData,
): Promise<ActionResult<{ reactivada: boolean }>> {
  try {
    const ctx = await requireAuthContext();
    const parsed = usuarioEditarSchema.safeParse({
      userId: formData.get("userId"),
      nombre: formData.get("nombre"),
      email: formData.get("email"),
      activo: formData.get("activo") === "on",
    });
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "Datos inválidos.");
    }
    const resultado = await editarUsuarioAdmin(ctx, parsed.data);
    revalidatePath("/admin/usuarios");
    return { ok: true, data: resultado };
  } catch (e) {
    return mapError(e);
  }
}

export async function reiniciarClaveUsuarioAction(
  _prev: ActionResult<Credenciales> | undefined,
  formData: FormData,
): Promise<ActionResult<Credenciales>> {
  try {
    const ctx = await requireAuthContext();
    const limite = await rateLimit(`resetpw:${ctx.userId}`, 10, 60 * 60 * 1000);
    if (!limite.ok) throw new ValidationError("Demasiados resets. Espera un momento.");
    const userId = formData.get("userId");
    if (typeof userId !== "string" || !userId) {
      throw new ValidationError("Usuario inválido.");
    }
    const data = await reiniciarClaveUsuarioAdmin(ctx, userId);
    return { ok: true, data };
  } catch (e) {
    return mapError(e);
  }
}

export async function editarEscuelaAction(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const ctx = await requireAuthContext();
    const parsed = escuelaEditarSchema.safeParse({
      escuelaId: formData.get("escuelaId"),
      nombre: formData.get("nombre"),
      slug: formData.get("slug"),
      colorPrimario: formData.get("colorPrimario"),
      activa: formData.get("activa") === "on",
    });
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "Datos inválidos.");
    }
    await editarEscuelaSuperAdmin(ctx, parsed.data);
    invalidarLandingsPublicas();
    revalidatePath("/admin/escuelas");
    return { ok: true };
  } catch (e) {
    return mapError(e);
  }
}

export async function cambiarMiPasswordAction(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  try {
    // Única acción abierta a quien todavía tiene la contraseña temporal; quien
    // espera la confirmación de la escuela también gestiona su propia cuenta.
    const ctx = await requireAuthContext({
      permitirClaveTemporal: true,
      permitirVinculoPendiente: true,
    });
    const limite = await rateLimit(`cambiopw:${ctx.userId}`, 5, 60 * 60 * 1000);
    if (!limite.ok) throw new ValidationError("Demasiados intentos. Espera un momento.");
    const parsed = cambiarPasswordSchema.safeParse({
      actual: formData.get("actual"),
      nueva: formData.get("nueva"),
      confirmacion: formData.get("confirmacion"),
    });
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "Datos inválidos.");
    }
    await cambiarMiPassword(ctx, parsed.data.actual, parsed.data.nueva);
    // El cambio invalidó TODAS las sesiones anteriores (su huella ya no coincide),
    // incluida la de este dispositivo. No se refresca el JWT con `unstable_update`:
    // al mutar cookies Next vuelve a renderizar la página en esta misma request y
    // `auth()` lee el header `cookie` ORIGINAL (token viejo) contra la base ya
    // actualizada, así que el render echaba al usuario por /api/salir. Se cierra la
    // sesión de este dispositivo y se lo manda a entrar con la contraseña nueva
    // (la redirección es el resultado visible: mensaje en /login). Se redirige con
    // una ruta relativa: la URL que arma `signOut` sale de AUTH_URL.
    await borrarHijoActivo();
    await signOut({ redirect: false });
    redirect("/login?clave=1");
  } catch (e) {
    return mapError(e);
  }
}

const MAX_XLSX_BYTES = 4 * 1024 * 1024; // 4 MB (tope de request en Vercel: 4.5 MB)

export async function importarJugadoresAction(
  _prev: ActionResult<ResultadoImportacion> | undefined,
  formData: FormData,
): Promise<ActionResult<ResultadoImportacion>> {
  try {
    const ctx = await requireAuthContext();
    const limite = await rateLimit(`importar:${ctx.userId}`, 5, 60 * 60 * 1000);
    if (!limite.ok) throw new ValidationError("Demasiadas importaciones. Espera un momento.");

    const archivo = formData.get("archivo");
    if (!(archivo instanceof File) || archivo.size === 0) {
      throw new ValidationError("Adjunta un archivo Excel (.xlsx).");
    }
    if (archivo.size > MAX_XLSX_BYTES) {
      throw new ValidationError("El archivo supera 4 MB.");
    }
    const escuelaIdRaw = formData.get("escuelaId");
    const escuelaId = typeof escuelaIdRaw === "string" && escuelaIdRaw ? escuelaIdRaw : undefined;
    // Motivo del soporte (solo lo exige el SA). Es texto libre del usuario, así
    // que pasa por `textoSeguro` como cualquier otro (AGENTS.md §5).
    const motivoRaw = formData.get("motivo");
    let motivo: string | undefined;
    if (typeof motivoRaw === "string" && motivoRaw.trim()) {
      const parsedMotivo = textoSeguro({ max: 200 }).safeParse(motivoRaw);
      if (!parsedMotivo.success) {
        throw new ValidationError(parsedMotivo.error.issues[0]?.message ?? "Motivo inválido.");
      }
      motivo = parsedMotivo.data;
    }

    const buffer = Buffer.from(await archivo.arrayBuffer());
    const data = await importarJugadores(ctx, buffer, escuelaId, motivo);
    revalidarGestion();
    return { ok: true, data };
  } catch (e) {
    return mapError(e);
  }
}
