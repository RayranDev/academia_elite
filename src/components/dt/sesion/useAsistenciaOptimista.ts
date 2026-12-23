"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { marcarAsistenciaAction } from "@/actions/sesion.actions";
import { vaciarCola } from "@/lib/cola-sincronizacion";
import { AVISO_MARCAS_DESCARTADAS, claveColaAsistencia } from "@/lib/eventos/cola-asistencia";
import { MENSAJE_EVENTO_CANCELADO } from "@/lib/eventos/estado";

export type EstadoAsistencia = "PRESENTE" | "AUSENTE" | "JUSTIFICADO";

export interface MarcaAsistencia {
  jugadorId: string;
  estado: EstadoAsistencia;
  llegoTarde: boolean;
  salioAntes: boolean;
}

/** Cada cuánto se reintenta lo pendiente, por si el evento `online` no llega. */
const REINTENTO_PERIODICO_MS = 30_000;

/** `marcadaEn` es la hora del toque: el servidor la usa para no pisar algo más nuevo. */
type MarcaEnCola = MarcaAsistencia & { marcadaEn: number };

/**
 * Asistencia con guardado optimista (PLAN-UX-DT PR-3 §3.3).
 *
 * En cancha la señal es irregular, así que el toque NO espera al servidor: la UI
 * se actualiza al instante y la marca entra en una cola que se procesa en serie.
 * Si falla, reintenta con backoff y queda pendiente; `pendientes` alimenta el
 * chip "sin sincronizar". Lo pendiente se reintenta al volver la señal, al
 * volver a la pestaña y cada 30 s. La cola se persiste en localStorage para
 * sobrevivir un refresh o el cierre de la pestaña.
 *
 * Como una marca puede llegar días después, el servidor la descarta si hay un
 * registro posterior, y acá se muestra ese registro con un `aviso`. Lo que el
 * servidor rechaza queda en `rechazo` hasta que el DT lo descarte.
 */
export function useAsistenciaOptimista(
  eventoId: string,
  inicial: Map<string, MarcaAsistencia>,
) {
  const [marcas, setMarcas] = useState<Map<string, MarcaAsistencia>>(inicial);
  const [pendientes, setPendientes] = useState(0);
  const [rechazo, setRechazo] = useState<{
    jugadorId: string;
    error: string;
  } | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const cola = useRef<MarcaEnCola[]>([]);
  const rechazadas = useRef(new Set<MarcaEnCola>());
  const procesando = useRef(false);
  const activo = useRef(true);
  const claveStorage = claveColaAsistencia(eventoId);

  // Al salir de la pantalla el envío se detiene: otra instancia toma la cola
  // guardada, y esta no debe reintentar valores viejos ni reescribirla.
  useEffect(() => {
    activo.current = true;
    return () => {
      activo.current = false;
    };
  }, []);

  const guardar = useCallback(() => {
    setPendientes(cola.current.length);
    localStorage.setItem(claveStorage, JSON.stringify(cola.current));
  }, [claveStorage]);

  const sincronizar = useCallback(() => {
    if (procesando.current || cola.current.length === 0) return;
    procesando.current = true;

    void vaciarCola<MarcaEnCola>({
      leer: () => (activo.current ? cola.current : []),
      quitar: (marca) => {
        if (!activo.current) return;
        cola.current = cola.current.filter((m) => m !== marca);
        guardar();
      },
      enviar: async (marca) => {
        const { marcadaEn, ...datos } = marca;
        try {
          const res = await marcarAsistenciaAction({
            eventoId,
            ...datos,
            antiguedadMs: Math.max(0, Date.now() - marcadaEn),
          });
          if (!res.ok && res.error === MENSAJE_EVENTO_CANCELADO) {
            // Ninguna marca de este evento va a entrar: se descartan todas.
            cola.current = [];
            rechazadas.current.clear();
            setRechazo(null);
            setMarcas(inicial);
            setAviso(AVISO_MARCAS_DESCARTADAS);
            guardar();
            return "ENVIADO";
          }
          if (!res.ok) {
            rechazadas.current.add(marca);
            setRechazo({ jugadorId: marca.jugadorId, error: res.error });
            return "RECHAZADO";
          }
          rechazadas.current.delete(marca);
          if (rechazadas.current.size === 0) setRechazo(null);

          const vigente = res.data?.vigente;
          // Si mientras tanto hubo un toque nuevo, manda ese. Si lo vigente
          // coincide (un reenvío de esta misma marca), no hay nada que avisar.
          if (
            vigente &&
            cola.current.includes(marca) &&
            (vigente.estado !== marca.estado ||
              vigente.llegoTarde !== marca.llegoTarde ||
              vigente.salioAntes !== marca.salioAntes)
          ) {
            const { jugadorId } = marca;
            setMarcas((prev) =>
              new Map(prev).set(jugadorId, { jugadorId, ...vigente }),
            );
            setAviso(
              "Había un registro más reciente de asistencia y se conservó ese.",
            );
          }
          return "ENVIADO";
        } catch {
          return "SIN_CONEXION";
        }
      },
    }).finally(() => {
      procesando.current = false;
    });
  }, [eventoId, guardar, inicial]);

  // Rehidrata lo que quedó sin sincronizar de una visita anterior. La pantalla
  // lo muestra hasta que el servidor confirme o indique algo más reciente.
  useEffect(() => {
    const crudo = localStorage.getItem(claveStorage);
    if (!crudo) return;
    let guardadas: MarcaEnCola[];
    try {
      guardadas = JSON.parse(crudo) as MarcaEnCola[];
    } catch {
      localStorage.removeItem(claveStorage);
      return;
    }
    guardadas = guardadas.filter((m) => typeof m.marcadaEn === "number");
    if (guardadas.length === 0) return;
    cola.current = guardadas;
    // localStorage solo existe en el cliente: leerlo en el `useState` inicial
    // rompería la hidratación.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMarcas((prev) => {
      const siguiente = new Map(prev);
      for (const { jugadorId, estado, llegoTarde, salioAntes } of guardadas) {
        siguiente.set(jugadorId, { jugadorId, estado, llegoTarde, salioAntes });
      }
      return siguiente;
    });
    setPendientes(guardadas.length);
    sincronizar();
  }, [claveStorage, sincronizar]);

  useEffect(() => {
    const alVolver = () => {
      if (document.visibilityState === "visible") sincronizar();
    };
    window.addEventListener("online", sincronizar);
    document.addEventListener("visibilitychange", alVolver);
    const reloj = window.setInterval(sincronizar, REINTENTO_PERIODICO_MS);
    return () => {
      window.removeEventListener("online", sincronizar);
      document.removeEventListener("visibilitychange", alVolver);
      window.clearInterval(reloj);
    };
  }, [sincronizar]);

  const marcar = useCallback(
    (marca: MarcaAsistencia) => {
      setMarcas((prev) => new Map(prev).set(marca.jugadorId, marca));
      setAviso(null);
      // El toque nuevo reemplaza al rechazado: su error ya no corresponde.
      for (const m of rechazadas.current) {
        if (m.jugadorId === marca.jugadorId) rechazadas.current.delete(m);
      }
      if (rechazadas.current.size === 0) setRechazo(null);
      // Una sola marca pendiente por jugador: el último toque manda.
      cola.current = [
        ...cola.current.filter((m) => m.jugadorId !== marca.jugadorId),
        { ...marca, marcadaEn: Date.now() },
      ];
      guardar();
      sincronizar();
    },
    [guardar, sincronizar],
  );

  /** Saca de la cola lo que el servidor rechaza y vuelve a lo que él tiene. */
  const descartarRechazadas = useCallback(() => {
    const fuera = cola.current.filter((m) => rechazadas.current.has(m));
    cola.current = cola.current.filter((m) => !rechazadas.current.has(m));
    rechazadas.current.clear();
    setMarcas((prev) => {
      const siguiente = new Map(prev);
      for (const { jugadorId } of fuera) {
        const delServidor = inicial.get(jugadorId);
        if (delServidor) siguiente.set(jugadorId, delServidor);
        else siguiente.delete(jugadorId);
      }
      return siguiente;
    });
    setRechazo(null);
    guardar();
    sincronizar();
  }, [inicial, guardar, sincronizar]);

  return {
    marcas,
    marcar,
    pendientes,
    rechazo,
    aviso,
    sincronizar,
    descartarRechazadas,
  };
}
