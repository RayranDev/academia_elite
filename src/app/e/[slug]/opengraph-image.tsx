import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { obtenerLandingPublica } from "@/services/landing.service";
import { SITIO } from "@/lib/seo";

/**
 * Vista previa al compartir la página de una escuela (WhatsApp, redes): su
 * nombre sobre su color. Sin fotos ni escudos: nada que identifique a un menor.
 * Una escuela sin landing publicada muestra la tarjeta genérica.
 */
export const alt = "Escuela de fútbol en Academia Élite";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const revalidate = 3600;

// La tipografía de la marca (licencia OFL, junto al archivo).
const archivoBlack = readFile(
  join(process.cwd(), "assets/fuentes/ArchivoBlack-Regular.ttf"),
);

export default async function Image({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const resultado = await obtenerLandingPublica(slug);
  const publicada = resultado.estado === "publicada" ? resultado.data : null;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 80,
          background: "#070b14",
          color: "#f1f5f9",
          borderBottom: `24px solid ${publicada?.colorPrimario ?? "#4ade80"}`,
        }}
      >
        <div style={{ display: "flex", fontSize: 30, letterSpacing: 8, color: "#94a3b8" }}>
          ESCUELA DE FÚTBOL
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 92,
            lineHeight: 1.05,
            textTransform: "uppercase",
          }}
        >
          {publicada?.nombre ?? SITIO.nombre}
        </div>
        <div style={{ display: "flex", fontSize: 32, color: "#94a3b8" }}>
          {`Gestionada con ${SITIO.nombre}`}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [{ name: "Archivo Black", data: await archivoBlack, weight: 400 }],
    },
  );
}
