/** Geometría de los gráficos del informe de progreso. Pura: solo números. */

const redondo = (n: number) => Math.round(n * 100) / 100;

/** Lleva un valor de [min, max] a [desde, hasta], sin salirse de los extremos. */
export function escalar(
  valor: number,
  min: number,
  max: number,
  desde: number,
  hasta: number,
): number {
  if (max === min) return redondo((desde + hasta) / 2);
  const t = Math.min(1, Math.max(0, (valor - min) / (max - min)));
  return redondo(desde + t * (hasta - desde));
}

/** Punto del eje `i` de un radar de `ejes` lados. El eje 0 apunta arriba. */
export function puntoRadar(
  i: number,
  ejes: number,
  radio: number,
  centro: { x: number; y: number },
): { x: number; y: number } {
  const angulo = (Math.PI * 2 * i) / ejes - Math.PI / 2;
  return {
    x: redondo(centro.x + Math.cos(angulo) * radio),
    y: redondo(centro.y + Math.sin(angulo) * radio),
  };
}

/** Atributo `points` de un polígono de radar con puntajes de 0 a `max`. */
export function poligonoRadar(
  valores: number[],
  max: number,
  radio: number,
  centro: { x: number; y: number },
): string {
  return valores
    .map((v, i) => {
      const p = puntoRadar(i, valores.length, escalar(v, 0, max, 0, radio), centro);
      return `${p.x},${p.y}`;
    })
    .join(" ");
}

/** Límites redondos (de a 5) para que la curva de la media no se vea plana. */
export function dominioMedia(valores: number[]): { min: number; max: number } {
  const min = Math.max(0, Math.floor((Math.min(...valores) - 4) / 5) * 5);
  const max = Math.min(100, Math.ceil((Math.max(...valores) + 4) / 5) * 5);
  return { min, max };
}

/** Las mayores subas, de mayor a menor. Para decir en una frase dónde creció. */
export function mayoresSubas<T extends { cambio: number | null }>(filas: T[], cuantas = 3): T[] {
  return filas
    .filter((f) => (f.cambio ?? 0) > 0)
    .sort((a, b) => b.cambio! - a.cambio!)
    .slice(0, cuantas);
}
