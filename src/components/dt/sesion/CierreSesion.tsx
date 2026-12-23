"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cerrarSesionAction } from "@/actions/sesion.actions";
import { guardarEstadisticasAction } from "@/actions/evento.actions";
import { Button } from "@/components/ui/Button";
import { contar } from "@/lib/plural";
import { TarjetaArbitral } from "@/components/ui/TarjetaArbitral";
import type {
  ConvocadoSesionDTO,
  EstadisticaSesionDTO,
} from "@/services/sesion.service";
import { BotonConfirmarRestantes, type EstadoVisible } from "./ListaViva";

type Campo = "goles" | "asistencias" | "amarillas";

/**
 * Paso 3: resumen + nota + un único botón que cierra (PLAN-UX-DT PR-3 §3.3).
 * La asistencia ya se guardó toque a toque; cerrar solo confirma el fin. Por eso
 * el resumen cuenta únicamente lo guardado, y a quien nadie tocó lo muestra aparte.
 *
 * En PARTIDO (PR-4 §4.2) suma la tabla por jugador EDITABLE con steppers: sirve
 * para corregir lo cargado en vivo o para el DT que prefiere cargar todo al
 * final. Reemplaza a la planilla de 7 columnas del detalle del evento. Al
 * confirmar, el cierre dispara la difusión del resultado (una sola vez).
 */
export function CierreSesion({
  eventoId,
  filas,
  estadoDe,
  onConfirmarTodos,
  notaInicial,
  esPartido,
  pendientes,
}: {
  eventoId: string;
  filas: ConvocadoSesionDTO[];
  estadoDe: (c: ConvocadoSesionDTO) => EstadoVisible;
  onConfirmarTodos: () => void;
  notaInicial: string | null;
  esPartido: boolean;
  /** Marcas de asistencia que todavía no llegaron al servidor. */
  pendientes: number;
}) {
  const router = useRouter();
  const [nota, setNota] = useState(notaInicial ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [stats, setStats] = useState<Map<string, EstadisticaSesionDTO>>(
    () => new Map(filas.map((f) => [f.jugadorId, { ...f.estadistica }])),
  );

  const conteo = filas.reduce(
    (acc, c) => {
      const { estado, tentativo, llegoTarde, salioAntes } = estadoDe(c);
      if (tentativo) acc.sinConfirmar += 1;
      else acc[estado] += 1;
      if (llegoTarde) acc.tarde += 1;
      if (salioAntes) acc.retiros += 1;
      return acc;
    },
    { PRESENTE: 0, AUSENTE: 0, JUSTIFICADO: 0, sinConfirmar: 0, tarde: 0, retiros: 0 },
  );

  function ajustar(jugadorId: string, campo: Campo, delta: number) {
    setStats((prev) => {
      const m = new Map(prev);
      const actual = m.get(jugadorId);
      if (!actual) return prev;
      m.set(jugadorId, {
        ...actual,
        [campo]: Math.max(0, actual[campo] + delta),
      });
      return m;
    });
  }

  function alternarRoja(jugadorId: string) {
    setStats((prev) => {
      const m = new Map(prev);
      const actual = m.get(jugadorId);
      if (!actual) return prev;
      m.set(jugadorId, { ...actual, roja: !actual.roja });
      return m;
    });
  }

  function alternarAzul(jugadorId: string) {
    setStats((prev) => {
      const m = new Map(prev);
      const actual = m.get(jugadorId);
      if (!actual) return prev;
      m.set(jugadorId, { ...actual, azul: !actual.azul });
      return m;
    });
  }

  function cerrar() {
    setError(null);
    startTransition(async () => {
      try {
        // En partido se persiste la tabla revisada ANTES de cerrar: el cierre
        // difunde el resultado y ya debe reflejar lo corregido.
        if (esPartido && filas.length > 0) {
          const fd = new FormData();
          fd.set("eventoId", eventoId);
          for (const f of filas) {
            const s = stats.get(f.jugadorId);
            if (!s) continue;
            fd.append("jugadores", f.jugadorId);
            fd.set(`goles_${f.jugadorId}`, String(s.goles));
            fd.set(`asistencias_${f.jugadorId}`, String(s.asistencias));
            fd.set(`amarillas_${f.jugadorId}`, String(s.amarillas));
            if (s.roja) fd.set(`roja_${f.jugadorId}`, "on");
            if (s.azul) fd.set(`azul_${f.jugadorId}`, "on");
          }
          const resStats = await guardarEstadisticasAction(fd);
          if (!resStats.ok) {
            setError(resStats.error);
            return;
          }
        }

        const res = await cerrarSesionAction({
          eventoId,
          notaSesion: nota.trim() || undefined,
        });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        router.push(`/dt/eventos/${eventoId}`);
        router.refresh();
      } catch {
        setError("No se pudo guardar el cierre. Prueba de nuevo.");
      }
    });
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold">Resumen</h2>
        <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
          <Dato etiqueta="Presentes" valor={conteo.PRESENTE} tono="text-pitch" />
          <Dato etiqueta="Ausentes" valor={conteo.AUSENTE} tono="text-alerta" />
          <Dato etiqueta="Justificados" valor={conteo.JUSTIFICADO} tono="text-info" />
        </dl>
        {(conteo.tarde > 0 || conteo.retiros > 0) && (
          <p className="mt-2 text-xs text-muted">
            {conteo.tarde > 0 && `${contar(conteo.tarde, "llegó", "llegaron")} tarde. `}
            {conteo.retiros > 0 && `${contar(conteo.retiros, "se retiró", "se retiraron")} antes.`}
          </p>
        )}
        {conteo.sinConfirmar > 0 && (
          <div role="status" className="mt-3 space-y-2 rounded-lg border border-alerta p-3">
            <p className="text-sm">
              {conteo.sinConfirmar === 1
                ? "Falta confirmar la asistencia de 1 jugador. Si cierras así, no quedará registrada."
                : `Falta confirmar la asistencia de ${conteo.sinConfirmar} jugadores. Si cierras así, no quedará registrada.`}
            </p>
            <BotonConfirmarRestantes
              cantidad={conteo.sinConfirmar}
              onConfirmar={onConfirmarTodos}
            />
          </div>
        )}
      </div>

      {esPartido && (
        <div>
          <h2 className="text-lg font-bold">Estadísticas</h2>
          <p className="mb-2 text-xs text-muted">
            Revisa o corrige lo cargado en vivo.
          </p>
          <ul className="divide-y divide-subtle rounded-lg border border-subtle">
            {filas.map((f) => {
              const s = stats.get(f.jugadorId);
              if (!s) return null;
              return (
                <li key={f.jugadorId} className="space-y-2 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold">
                      {f.nombre} {f.apellido}
                    </span>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => alternarRoja(f.jugadorId)}
                        aria-pressed={s.roja}
                        className={`min-h-11 rounded-lg px-3 text-xs font-bold ${
                          s.roja ? "bg-alerta/20 text-alerta" : "text-muted"
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <TarjetaArbitral color="roja" />
                          Roja
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => alternarAzul(f.jugadorId)}
                        aria-pressed={s.azul}
                        className={`min-h-11 rounded-lg px-3 text-xs font-bold ${
                          s.azul ? "bg-info/20 text-info" : "text-muted"
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <TarjetaArbitral color="azul" />
                          Azul
                        </span>
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ["goles", "Goles", null],
                        ["asistencias", "Asist", null],
                        ["amarillas", "Amarillas", <TarjetaArbitral key="am" color="amarilla" />],
                      ] as [Campo, string, React.ReactNode][]
                    ).map(([campo, etiqueta, icono]) => (
                      <Stepper
                        key={campo}
                        etiqueta={etiqueta}
                        icono={icono}
                        valor={s[campo]}
                        onMenos={() => ajustar(f.jugadorId, campo, -1)}
                        onMas={() => ajustar(f.jugadorId, campo, 1)}
                      />
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div>
        <label htmlFor="nota" className="mb-1 block text-sm font-medium text-muted">
          Nota general (opcional)
        </label>
        <textarea
          id="nota"
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          rows={3}
          maxLength={1000}
          placeholder="¿Cómo estuvo la sesión?"
          className="w-full rounded-lg border border-subtle bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand"
        />
      </div>

      {error && (
        <p className="text-sm text-alerta" role="alert">
          {error}
        </p>
      )}

      {pendientes > 0 && (
        <p role="status" className="text-sm text-alerta">
          Marcas de asistencia sin sincronizar: {pendientes}. Se envían solas al
          volver la señal; después podrás cerrar la sesión.
        </p>
      )}

      <Button
        type="button"
        size="lg"
        className="w-full"
        disabled={pending || pendientes > 0}
        onClick={cerrar}
      >
        {pending ? "Guardando…" : "Confirmar y guardar"}
      </Button>
    </div>
  );
}

function Stepper({
  etiqueta,
  icono,
  valor,
  onMenos,
  onMas,
}: {
  etiqueta: string;
  /** Decorativo: el nombre accesible sigue siendo `etiqueta`. */
  icono?: React.ReactNode;
  valor: number;
  onMenos: () => void;
  onMas: () => void;
}) {
  return (
    <div className="rounded-lg border border-subtle p-1 text-center">
      <p className="flex items-center justify-center gap-1 text-[10px] uppercase text-muted">
        {icono}
        {etiqueta}
      </p>
      <div className="flex items-center justify-between gap-1">
        <button
          type="button"
          onClick={onMenos}
          aria-label={`Restar ${etiqueta}`}
          className="min-h-11 w-9 rounded text-lg font-bold text-muted"
        >
          −
        </button>
        <span className="tabular text-sm font-bold">{valor}</span>
        <button
          type="button"
          onClick={onMas}
          aria-label={`Sumar ${etiqueta}`}
          className="min-h-11 w-9 rounded text-lg font-bold text-brand"
        >
          +
        </button>
      </div>
    </div>
  );
}

function Dato({
  etiqueta,
  valor,
  tono,
}: {
  etiqueta: string;
  valor: number;
  tono: string;
}) {
  return (
    <div className="flex flex-col-reverse rounded-lg border border-subtle p-3">
      <dt className="text-xs text-muted">{etiqueta}</dt>
      <dd className={`text-2xl font-black tabular ${tono}`}>{valor}</dd>
    </div>
  );
}
