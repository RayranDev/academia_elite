/** Cómo terminó un intento de envío. */
export type ResultadoEnvio =
  | "ENVIADO"
  /** El servidor respondió que no: reintentar ahora no sirve, pero hay señal. */
  | "RECHAZADO"
  /** No hubo respuesta: no tiene sentido seguir con los demás. */
  | "SIN_CONEXION";

export const ESPERAS_REINTENTO_MS = [1000, 3000, 8000];

/**
 * Vacía una cola en serie, con reintentos.
 *
 * La cola se lee de nuevo en cada vuelta y se quita POR IDENTIDAD: mientras se
 * envía un elemento, el usuario puede reemplazarlo por uno más nuevo, y quitar
 * "el primero" borraría uno que nunca salió. Lo rechazado queda en la cola sin
 * trabar a los que vienen detrás.
 */
export async function vaciarCola<T>({
  leer,
  quitar,
  enviar,
  esperar = (ms) => new Promise((r) => setTimeout(r, ms)),
}: {
  leer: () => readonly T[];
  quitar: (item: T) => void;
  enviar: (item: T) => Promise<ResultadoEnvio>;
  esperar?: (ms: number) => Promise<unknown>;
}): Promise<void> {
  const rechazados = new Set<T>();

  for (;;) {
    const item = leer().find((i) => !rechazados.has(i));
    if (item === undefined) return;

    let resultado = await enviar(item);
    for (const ms of ESPERAS_REINTENTO_MS) {
      if (resultado === "ENVIADO") break;
      await esperar(ms);
      // Reemplazado mientras esperaba: el viejo ya no se manda.
      if (!leer().includes(item)) break;
      resultado = await enviar(item);
    }

    if (resultado === "ENVIADO") quitar(item);
    else if (!leer().includes(item)) continue;
    else if (resultado === "RECHAZADO") rechazados.add(item);
    else return;
  }
}
