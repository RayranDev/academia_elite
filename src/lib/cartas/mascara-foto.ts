/**
 * Degradado que funde la foto con el material de la carta. Centrado algo más
 * arriba y más alto para NO recortar la parte superior de la cabeza.
 *
 * Vive aquí porque se aplica de dos formas que tienen que verse igual: como
 * `mask-image` en pantalla y horneado en un canvas al exportar, ya que
 * html-to-image no dibuja máscaras CSS (la foto desaparece del archivo).
 * Radios y centro son fracciones de la caja de la foto.
 */
const MASCARA = { radioX: 0.82, radioY: 0.96, centroX: 0.5, centroY: 0.36, opacoHasta: 0.62 };

const pct = (fraccion: number) => `${Math.round(fraccion * 100)}%`;

export const FOTO_MASK = `radial-gradient(ellipse ${pct(MASCARA.radioX)} ${pct(MASCARA.radioY)} at ${pct(MASCARA.centroX)} ${pct(MASCARA.centroY)}, #000 ${pct(MASCARA.opacoHasta)}, transparent 100%)`;

type Medidas = { ancho: number; alto: number };

/**
 * Dónde van el recorte y el degradado en el lienzo: el ancho original de la foto,
 * la proporción de su caja en pantalla y el mismo encuadre que
 * `object-cover object-top` (centrada a lo ancho, pegada arriba).
 */
export function geometriaFundido(foto: Medidas, caja: Medidas) {
  const ancho = foto.ancho;
  const alto = Math.round((ancho * caja.alto) / caja.ancho);
  if (!(ancho > 0 && foto.alto > 0 && alto > 0 && Number.isFinite(alto))) {
    throw new Error("No se pudo preparar la foto.");
  }
  const escala = Math.max(ancho / foto.ancho, alto / foto.alto);
  const anchoDibujado = foto.ancho * escala;
  return {
    lienzo: { ancho, alto },
    dibujo: { x: (ancho - anchoDibujado) / 2, y: 0, ancho: anchoDibujado, alto: foto.alto * escala },
    elipse: {
      cx: ancho * MASCARA.centroX,
      cy: alto * MASCARA.centroY,
      rx: ancho * MASCARA.radioX,
      ry: alto * MASCARA.radioY,
    },
  };
}

/**
 * La foto ya recortada como se ve en su caja y con el degradado aplicado, como
 * PNG con transparencia.
 */
export function fundirFoto(img: HTMLImageElement): string {
  const { lienzo, dibujo, elipse } = geometriaFundido(
    { ancho: img.naturalWidth, alto: img.naturalHeight },
    { ancho: img.offsetWidth, alto: img.offsetHeight },
  );
  const canvas = document.createElement("canvas");
  canvas.width = lienzo.ancho;
  canvas.height = lienzo.alto;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas no disponible.");
  ctx.drawImage(img, dibujo.x, dibujo.y, dibujo.ancho, dibujo.alto);

  // Elipse: se dibuja un degradado circular de radio 1 y se escala a los radios.
  const { cx, cy, rx, ry } = elipse;
  ctx.globalCompositeOperation = "destination-in";
  ctx.translate(cx, cy);
  ctx.scale(rx, ry);
  const degradado = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  degradado.addColorStop(MASCARA.opacoHasta, "#000");
  degradado.addColorStop(1, "transparent");
  ctx.fillStyle = degradado;
  ctx.fillRect(-cx / rx, -cy / ry, lienzo.ancho / rx, lienzo.alto / ry);

  return canvas.toDataURL("image/png");
}

/**
 * Ejecuta `capturar` con la foto de la carta fundida dentro de la propia imagen
 * y sin máscara CSS; en pantalla se ve igual. Restaura todo aunque falle, salvo
 * el `src` si alguien lo cambió entretanto (es la foto que corresponde ahora).
 * Sin foto (avatar) solo ejecuta la captura.
 */
export async function conFotoHorneada<T>(
  foto: HTMLImageElement | null | undefined,
  capturar: () => Promise<T>,
  fundir: (img: HTMLImageElement) => string = fundirFoto,
): Promise<T> {
  if (!foto) return capturar();
  const previo = {
    src: foto.src,
    webkit: foto.style.webkitMaskImage,
    estandar: foto.style.maskImage,
  };
  let puesto: string | undefined;
  try {
    try {
      foto.src = fundir(foto);
      puesto = foto.src;
    } catch (e) {
      // Antes una foto con borde recto que una carta sin foto.
      console.error("Fallo al fundir la foto para exportar:", e);
    }
    foto.style.webkitMaskImage = "none";
    foto.style.maskImage = "none";
    await foto.decode().catch(() => undefined);
    return await capturar();
  } finally {
    if (puesto !== undefined && foto.src === puesto) foto.src = previo.src;
    foto.style.webkitMaskImage = previo.webkit;
    foto.style.maskImage = previo.estandar;
  }
}

/** Rasteriza la carta a PNG con la foto fundida como en pantalla. */
export function capturarCarta(
  nodo: HTMLElement,
  rasterizar: (nodo: HTMLElement, opciones: { pixelRatio: number }) => Promise<string>,
  fundir?: (img: HTMLImageElement) => string,
): Promise<string> {
  const foto = nodo.querySelector<HTMLImageElement>("img[data-foto-carta]");
  return conFotoHorneada(
    foto,
    async () => {
      // Resolución objetivo ~HD: subimos el pixelRatio para que la carta salga
      // nítida. Texto, sellos y degradados son vectoriales (escalan perfecto); la
      // foto se ve a ~su máximo (el server la guarda a 800px). Con una carta de
      // ~320px, ratio 4 ≈ 1280px de ancho (≈1080p en vertical).
      const ancho = nodo.offsetWidth || 320;
      const pixelRatio = Math.min(4, Math.max(2, Math.ceil(1080 / ancho)));
      // La PRIMERA pasada de html-to-image suele omitir imágenes (no espera a que
      // decodifiquen dentro de su clon): es de calentamiento y vale la segunda,
      // que embebe la foto de forma fiable. Sin cacheBust: los src son data URLs.
      await rasterizar(nodo, { pixelRatio });
      return rasterizar(nodo, { pixelRatio });
    },
    fundir,
  );
}
