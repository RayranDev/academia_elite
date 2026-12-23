/**
 * Textos y datos estructurados para buscadores y vistas previas de enlaces.
 *
 * Todo lo que Google, WhatsApp o una red social leen de las páginas públicas
 * sale de acá, para que no haya dos versiones del mismo mensaje. La voz sigue
 * `docs/GUIA-DE-MARCA.md`: español neutro y la primera frase dice que es una
 * plataforma (el nombre solo suena a escuela de fútbol).
 *
 * Puro a propósito: recibe la URL base y no lee el entorno.
 */
import type { LandingPublicaDTO } from "@/lib/mappers/landing-publica";

export const SITIO = {
  nombre: "Academia Élite",
  titulo: "Academia Élite | Plataforma para escuelas y academias de fútbol",
  descripcion:
    "Plataforma para escuelas de fútbol: evaluaciones físicas y técnicas, cartas de jugador, asistencia, cobros e informes de progreso para las familias.",
  localidad: "es_CO",
  /** Dominio propio, tal como se escribe en una pieza que sale de la app (carta
   *  descargada). Fijo a propósito: la URL del entorno daría `localhost`. */
  dominio: "academiaelite.co",
  /** Perfil oficial: lo enlazan el pie de la portada y los datos estructurados. */
  instagram: "https://www.instagram.com/academia_elite_lat/",
} as const;

/** Campos de Open Graph que comparten todas las páginas públicas. */
export const OPEN_GRAPH_BASE = {
  type: "website" as const,
  siteName: SITIO.nombre,
  locale: SITIO.localidad,
};

/**
 * Serializa JSON-LD para incrustarlo en un `<script>`. `JSON.stringify` no
 * escapa `<`, así que un texto con `</script>` cerraría la etiqueta (guía
 * "JSON-LD" de Next).
 */
export function serializarJsonLd(datos: object): string {
  return JSON.stringify(datos).replace(/</g, "\\u003c");
}

/** La portada: quién publica el sitio y qué producto es. */
export function datosEstructuradosPortada(base: string) {
  const organizacion = `${base}/#organizacion`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": organizacion,
        name: SITIO.nombre,
        url: `${base}/`,
        logo: `${base}/icon.png`,
        sameAs: [SITIO.instagram],
      },
      {
        "@type": "WebSite",
        "@id": `${base}/#sitio`,
        name: SITIO.nombre,
        url: `${base}/`,
        inLanguage: "es",
        publisher: { "@id": organizacion },
      },
      {
        "@type": "SoftwareApplication",
        name: SITIO.nombre,
        url: `${base}/`,
        description: SITIO.descripcion,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        inLanguage: "es",
        publisher: { "@id": organizacion },
      },
    ],
  };
}

/** La landing pública de una escuela. Solo declara lo que la escuela cargó. */
export function datosEstructuradosEscuela(base: string, escuela: LandingPublicaDTO) {
  const direcciones = escuela.sedes.flatMap((sede) =>
    sede.direccion ? [sede.direccion] : [],
  );
  return {
    "@context": "https://schema.org",
    "@type": "SportsOrganization",
    name: escuela.nombre,
    sport: "Fútbol",
    url: `${base}/e/${escuela.slug}`,
    ...(escuela.descripcion && { description: escuela.descripcion }),
    ...(escuela.tieneEscudo && {
      logo: `${base}/api/archivos/escudo-publico/${escuela.slug}`,
    }),
    ...(escuela.email && { email: escuela.email }),
    ...(direcciones.length > 0 && { address: direcciones }),
    ...(escuela.instagramUrl && { sameAs: [escuela.instagramUrl] }),
  };
}
