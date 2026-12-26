import { cache } from "react";
import { db } from "@/lib/db";
import { generarCodigoRef } from "@/lib/codes";

// Repositorio de escuelas (Capa 4).
// tenant-global: listado de escuelas de la plataforma, solo para el SUPER_ADMIN.
export function listarEscuelasGlobal(opts?: {
  skip?: number;
  take?: number;
  search?: string;
}) {
  const where = opts?.search
    ? {
        OR: [
          { nombre: { contains: opts.search, mode: "insensitive" as const } },
          { codigoRef: { contains: opts.search, mode: "insensitive" as const } },
        ],
      }
    : undefined;

  return db.escuela.findMany({
    where,
    skip: opts?.skip,
    take: opts?.take,
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { jugadores: true, categorias: true, users: true } },
    },
  });
}

/** Solo la primera vez: después no cambia, aunque otra familia entre a la vez. */
export async function marcarPrimeraCartaVista(escuelaId: string): Promise<void> {
  await db.escuela.updateMany({
    where: { id: escuelaId, primeraCartaVistaEn: null },
    data: { primeraCartaVistaEn: new Date() },
  });
}

// tenant-global: total del mismo listado de plataforma.
export function contarEscuelasGlobal(search?: string) {
  const where = search
    ? {
        OR: [
          { nombre: { contains: search, mode: "insensitive" as const } },
          { codigoRef: { contains: search, mode: "insensitive" as const } },
        ],
      }
    : undefined;

  return db.escuela.count({ where });
}

// tenant-global: unicidad global del slug antes de crear una escuela (clave única).
export function slugExisteGlobal(slug: string) {
  return db.escuela.findUnique({ where: { slug }, select: { id: true } });
}

// tenant-global: registro público de familias por código de escuela, antes de
// resolver el tenant. Acepta el slug (kebab, minúsculas) o el codigoRef humano
// (p. ej. "ESC-SR5UE", mayúsculas), que es el que la escuela comparte.
export function buscarEscuelaPorSlugOCodigoRef(codigo: string) {
  const limpio = codigo.trim();
  return db.escuela.findFirst({
    where: {
      OR: [{ slug: limpio.toLowerCase() }, { codigoRef: limpio.toUpperCase() }],
    },
    select: { id: true, activa: true },
  });
}

// tenant-global: unicidad global de email antes de crear un admin (clave única).
export function emailExisteGlobal(email: string) {
  return db.user.findUnique({ where: { email }, select: { id: true } });
}

/**
 * Crea una escuela con su ESCUELA_ADMIN inicial de forma atómica (escuela + user +
 * AuditLog). Si viene `leadId`, marca ese lead como CONVERTIDO en la misma
 * transacción. La atomicidad multi-tabla vive en la Capa 4 (no en el servicio).
 */
export function crearEscuelaConAdmin(input: {
  nombreEscuela: string;
  slug: string;
  adminEmail: string;
  adminNombre: string;
  passwordHash: string;
  actorId: string;
  actorRol: string;
  accion: string;
  motivo: string;
  leadId?: string;
}): Promise<string> {
  return db.$transaction(async (tx) => {
    const escuela = await tx.escuela.create({
      data: {
        nombre: input.nombreEscuela,
        slug: input.slug,
        codigoRef: generarCodigoRef("ESC"),
      },
    });
    await tx.user.create({
      data: {
        debeCambiarClave: true,
        email: input.adminEmail,
        passwordHash: input.passwordHash,
        nombre: input.adminNombre,
        rol: "ESCUELA_ADMIN",
        escuelaId: escuela.id,
      },
    });
    if (input.leadId) {
      await tx.lead.update({
        where: { id: input.leadId },
        data: { estado: "CONVERTIDO" },
      });
    }
    await tx.auditLog.create({
      data: {
        actorId: input.actorId,
        actorRol: input.actorRol,
        accion: input.accion,
        entidad: "Escuela",
        entidadId: escuela.id,
        escuelaId: escuela.id,
        motivo: input.motivo,
      },
    });
    return escuela.id;
  });
}

/** `cache()`: la piden el layout y la página; se lee una sola vez por render. */
export const obtenerEscuela = cache((escuelaId: string) =>
  db.escuela.findUnique({ where: { id: escuelaId } }),
);

export function obtenerDatosPagoEscuela(escuelaId: string) {
  return db.escuela.findUnique({ where: { id: escuelaId }, select: { datosPago: true } });
}

export function actualizarDatosPagoEscuela(escuelaId: string, datosPago: string | null) {
  return db.escuela.update({ where: { id: escuelaId }, data: { datosPago } });
}

/** Edición administrativa de una escuela (Súper Admin). */
export function actualizarEscuelaAdmin(
  escuelaId: string,
  data: { nombre: string; slug: string; colorPrimario: string; activa: boolean },
) {
  return db.escuela.update({
    where: { id: escuelaId },
    data,
    select: { id: true },
  });
}

export function actualizarBrandingEscuela(
  escuelaId: string,
  data: {
    nombre?: string;
    colorPrimario?: string;
    logoUrl?: string | null;
    frecuenciaEvaluacionDias?: number;
  },
) {
  return db.escuela.update({ where: { id: escuelaId }, data });
}

// tenant-global: landing pública (`/e/[slug]`) se resuelve por slug ANTES de
// conocer el tenant — no hay sesión. El `select` es una whitelist explícita
// (nunca jugadores/cartas/fotos/entrenadores): la fila cruzada acá termina
// sirviendo un DTO público (Sección 5 AGENTS.md, datos de menores). Reutilizada
// también por la ruta que sirve el escudo público de la landing.
export function obtenerEscuelaPublicaPorSlug(slug: string) {
  return db.escuela.findUnique({
    where: { slug },
    select: {
      nombre: true,
      slug: true,
      logoUrl: true,
      colorPrimario: true,
      activa: true,
      landingPublicada: true,
      landingTitular: true,
      landingDescripcion: true,
      landingHeroId: true,
      contactoWhatsapp: true,
      contactoEmail: true,
      contactoInstagram: true,
      categorias: {
        select: { nombre: true, anioDesde: true, anioHasta: true },
        // De menor a mayor edad: un año de nacimiento más alto es una categoría
        // más chica. Ordenar por nombre dejaría "Sub-8" después de "Sub-14".
        orderBy: [{ anioHasta: { sort: "desc", nulls: "last" } }, { nombre: "asc" }],
      },
      sedes: {
        select: { nombre: true, direccion: true },
        orderBy: { nombre: "asc" },
      },
    },
  });
}

/** Edición de la landing pública: siempre acotada por escuelaId (tenant del ESCUELA_ADMIN). */
export function actualizarLandingEscuela(
  escuelaId: string,
  data: {
    landingPublicada: boolean;
    landingTitular: string | null;
    landingDescripcion: string | null;
    landingHeroId: string | null;
    contactoWhatsapp: string | null;
    contactoEmail: string | null;
    contactoInstagram: string | null;
  },
) {
  return db.escuela.update({ where: { id: escuelaId }, data, select: { id: true, slug: true } });
}

// tenant-global: rotula la auditoría de plataforma, que solo ve el SUPER_ADMIN; los
// ids salen de registros ya autorizados y solo devuelve el nombre.
export function nombresDeEscuelas(ids: string[]) {
  if (ids.length === 0) return Promise.resolve([] as { id: string; nombre: string }[]);
  return db.escuela.findMany({
    where: { id: { in: ids } },
    select: { id: true, nombre: true },
  });
}

// tenant-global: selector de escuela en pantallas de plataforma (solo id y nombre).
export function obtenerEscuelasDropdown() {
  return db.escuela.findMany({
    select: { id: true, nombre: true },
    orderBy: { nombre: "asc" },
  });
}

// tenant-global: el sitemap público lista las landings publicadas de TODAS las
// escuelas. Devuelve solo el slug (nunca datos de jugadores, fotos ni contacto) y
// únicamente escuelas activas con landing publicada: las mismas que
// `obtenerLandingPublica` muestra completas.
export function listarSlugsLandingsPublicadas() {
  return db.escuela.findMany({
    where: { activa: true, landingPublicada: true },
    select: { slug: true },
    orderBy: { slug: "asc" },
  });
}
