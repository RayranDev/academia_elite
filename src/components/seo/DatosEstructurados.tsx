import { serializarJsonLd } from "@/lib/seo";

/** Bloque JSON-LD: datos para buscadores, no se ve en pantalla. */
export function DatosEstructurados({ datos }: { datos: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializarJsonLd(datos) }}
    />
  );
}
