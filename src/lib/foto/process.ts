import { ValidationError } from "@/lib/errors";

// Alineado con serverActions.bodySizeLimit (4mb) y el tope duro de Vercel (4.5 MB).
export const MAX_FOTO_BYTES = 4 * 1024 * 1024; // 4 MB
const MAX_LADO = 800;

/**
 * Tope de píxeles al abrir una imagen. Un archivo de pocos KB puede declarar
 * medidas enormes y agotar la memoria al descomprimirse; el tope propio de sharp
 * (268 millones) es demasiado para una función serverless. 50 millones cubre las
 * cámaras de celular habituales.
 */
export const MAX_PIXELES = 50_000_000;

type Imagen = ReturnType<(typeof import("sharp"))["default"]>;

/** Abre, transforma y devuelve la imagen; si no se puede, lo dice sin tecnicismos. */
async function procesar(
  buf: Buffer,
  pasos: (imagen: Imagen) => Imagen,
): Promise<Buffer> {
  // `sharp` es nativo y pesado: se carga al procesar, no al importar el módulo
  // (los layouts lo arrastraban a través de `escuela.service`).
  const { default: sharp } = await import("sharp");
  try {
    return await pasos(sharp(buf, { limitInputPixels: MAX_PIXELES })).toBuffer();
  } catch (e) {
    console.error("[imagen] no se pudo procesar:", e instanceof Error ? e.message : e);
    throw new ValidationError(
      "No se pudo leer la imagen: está dañada o es demasiado grande. Prueba con otra.",
    );
  }
}

/**
 * Valida el tipo real por *magic bytes* (no por extensión ni Content-Type).
 * Solo JPEG / PNG / WebP. Devuelve el tipo detectado o null.
 */
export function detectarTipoImagen(
  buf: Buffer,
): "jpeg" | "png" | "webp" | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpeg";
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  )
    return "png";
  // WebP: "RIFF"...."WEBP"
  if (
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  )
    return "webp";
  return null;
}

/**
 * Procesa la imagen para almacenamiento seguro: redimensiona (máx. 800px),
 * recomprime a WebP y NO copia metadatos (elimina EXIF/geolocalización y
 * cualquier payload incrustado). Devuelve el buffer WebP listo para guardar.
 */
export async function procesarFoto(buf: Buffer): Promise<Buffer> {
  return procesar(buf, (imagen) =>
    imagen
      .rotate() // respeta orientación EXIF antes de descartar metadatos
      .resize(MAX_LADO, MAX_LADO, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 }),
  );
}

export const MAX_COMPROBANTE_BYTES = 4 * 1024 * 1024; // 4 MB
const MAX_LADO_COMPROBANTE = 1600;

/**
 * Procesa un pantallazo de comprobante de pago: recomprime a WebP y descarta
 * metadatos, igual que `procesarFoto`, pero con lado máximo 1600 y más calidad.
 * A 800px (el tope de `procesarFoto`) no se alcanza a leer un número de
 * referencia bancaria, y ese número es exactamente lo que el admin necesita
 * verificar contra el banco.
 */
export async function procesarComprobante(buf: Buffer): Promise<Buffer> {
  return procesar(buf, (imagen) =>
    imagen
      .rotate()
      .resize(MAX_LADO_COMPROBANTE, MAX_LADO_COMPROBANTE, {
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 90 }),
  );
}

export const MAX_ESCUDO_BYTES = 1 * 1024 * 1024; // 1 MB

/**
 * Procesa el escudo de la escuela: solo PNG, máx. 256×256, **conservando
 * transparencia**. Sin metadatos. Dimensiones acotadas para no romper la UI.
 */
export async function procesarEscudo(buf: Buffer): Promise<Buffer> {
  return procesar(buf, (imagen) =>
    imagen
      .resize(256, 256, { fit: "inside", withoutEnlargement: true })
      .png({ compressionLevel: 9 }),
  );
}
