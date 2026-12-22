/**
 * Monto sugerido al reportar un pago: la suma de las cuotas marcadas. Funciones
 * puras para poder probarlas sin montar el formulario.
 */

/** Pesos con 2 decimales: evita arrastres de coma flotante (66.66000000000001). */
export function redondearPesos(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Suma de las cuotas marcadas, redondeada a 2 decimales. */
export function totalDeCuotasMarcadas(
  cuotas: readonly { id: string; neto: number }[],
  marcadas: ReadonlySet<string>,
): number {
  return redondearPesos(
    cuotas.filter((c) => marcadas.has(c.id)).reduce((acc, c) => acc + c.neto, 0),
  );
}

/**
 * Valor del campo "monto" tras marcar o desmarcar cuotas. Un monto que la
 * persona escribió (`editadoPorLaPersona`) nunca se pisa; un campo vacío o con
 * el valor sugerido se actualiza con el total nuevo (vacío si ya no hay cuotas).
 */
export function montoTrasMarcar(opciones: {
  montoActual: string;
  editadoPorLaPersona: boolean;
  totalNuevo: number;
}): string {
  const { montoActual, editadoPorLaPersona, totalNuevo } = opciones;
  if (editadoPorLaPersona && montoActual !== "") return montoActual;
  return totalNuevo > 0 ? String(redondearPesos(totalNuevo)) : "";
}
