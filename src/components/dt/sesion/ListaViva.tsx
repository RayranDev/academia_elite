"use client";

import { useRef, useState, useTransition } from "react";
import { Check, CheckCheck, X, FileText, UserPlus, RefreshCw, Timer, Undo2 } from "lucide-react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { MensajeAccion } from "@/components/ui/MensajeAccion";
import { cn } from "@/lib/cn";
import type { ConvocadoSesionDTO } from "@/services/sesion.service";
import type { EstadoAsistencia } from "./useAsistenciaOptimista";

const MS_LONG_PRESS = 500;

export interface EstadoVisible {
  estado: EstadoAsistencia;
  /** Pre-llenado por la confirmación de la familia: el DT todavía no lo tocó. */
  tentativo: boolean;
  llegoTarde: boolean;
  salioAntes: boolean;
}

/**
 * Paso 1 de la sesión: pasar lista sin submits (PLAN-UX-DT PR-3 §3.3).
 * Filas de ≥ 56px, un toque cicla el estado y el long-press (o el menú
 * contextual, con teclado) abre los modificadores. Ausente tiene botón propio
 * para marcarlo de un toque. Lo tentativo no está guardado: se cuenta aparte y se
 * confirma de una vez. Presentacional: el estado de asistencia lo posee `ModoSesion`,
 * porque los tres pasos lo comparten.
 */
export function ListaViva({
  filas,
  disponibles,
  pendientes,
  estadoDe,
  onCiclar,
  onAusente,
  onConfirmarTodos,
  onModificar,
  onAgregar,
  onContinuar,
}: {
  filas: ConvocadoSesionDTO[];
  disponibles: { id: string; nombre: string; apellido: string }[];
  pendientes: number;
  estadoDe: (c: ConvocadoSesionDTO) => EstadoVisible;
  onCiclar: (c: ConvocadoSesionDTO) => void;
  onAusente: (c: ConvocadoSesionDTO) => void;
  onConfirmarTodos: () => void;
  onModificar: (
    jugadorId: string,
    cambio: { llegoTarde?: boolean; salioAntes?: boolean },
  ) => void;
  /** Devuelve el error a mostrar, o null si el jugador quedó agregado. */
  onAgregar: (j: { id: string; nombre: string; apellido: string }) => Promise<string | null>;
  onContinuar: () => void;
}) {
  const [sheetJugador, setSheetJugador] = useState<string | null>(null);
  const [abrirAgregar, setAbrirAgregar] = useState(false);

  const estados = filas.map(estadoDe);
  const filaDelSheet = filas.find((f) => f.jugadorId === sheetJugador);
  const sinConfirmar = estados.filter((e) => e.tentativo).length;
  const presentes = estados.filter((e) => !e.tentativo && e.estado === "PRESENTE").length;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-bold">
          {presentes}/{filas.length} presentes
          {sinConfirmar > 0 && (
            <span className="font-normal text-muted"> · {sinConfirmar} sin confirmar</span>
          )}
        </p>
        {pendientes > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2 py-1 text-xs text-muted">
            <RefreshCw className="h-3 w-3 animate-spin" aria-hidden />
            {pendientes} sin sincronizar
          </span>
        )}
      </div>

      <p className="text-xs text-muted">
        Toca un nombre para confirmar o cambiar su estado. Mantenlo presionado para
        anotar que llegó tarde o se retiró antes.
      </p>

      <ul className="divide-y divide-subtle rounded-lg border border-subtle">
        {filas.map((c) => (
          <FilaJugador
            key={c.jugadorId}
            convocado={c}
            {...estadoDe(c)}
            onToque={() => onCiclar(c)}
            onAusente={() => onAusente(c)}
            onLongPress={() => setSheetJugador(c.jugadorId)}
          />
        ))}
      </ul>

      {sinConfirmar > 0 && (
        <BotonConfirmarRestantes cantidad={sinConfirmar} onConfirmar={onConfirmarTodos} />
      )}

      <Button
        type="button"
        variant="secondary"
        className="w-full"
        onClick={() => setAbrirAgregar(true)}
      >
        <UserPlus className="mr-1 h-4 w-4" aria-hidden /> Agregar jugador
      </Button>

      <Button type="button" size="lg" className="w-full" onClick={onContinuar}>
        Continuar →
      </Button>

      <ModificadoresSheet
        abierto={sheetJugador !== null}
        onCerrar={() => setSheetJugador(null)}
        actual={filaDelSheet && estadoDe(filaDelSheet)}
        onCambiar={(cambio) => {
          if (sheetJugador) onModificar(sheetJugador, cambio);
        }}
      />

      <AgregarSheet
        abierto={abrirAgregar}
        onCerrar={() => setAbrirAgregar(false)}
        disponibles={disponibles}
        onAgregar={onAgregar}
      />
    </div>
  );
}

/** Guarda de una vez a quienes el DT no tocó, con el estado que muestra la lista. */
export function BotonConfirmarRestantes({
  cantidad,
  onConfirmar,
}: {
  cantidad: number;
  onConfirmar: () => void;
}) {
  return (
    <Button type="button" variant="secondary" className="w-full" onClick={onConfirmar}>
      <CheckCheck className="mr-1 h-4 w-4" aria-hidden />
      {cantidad === 1 ? "Confirmar el que falta" : `Confirmar los ${cantidad} que faltan`}
    </Button>
  );
}

const VISUAL: Record<
  EstadoAsistencia,
  { icono: typeof Check; clase: string; etiqueta: string }
> = {
  PRESENTE: { icono: Check, clase: "bg-pitch/20 text-pitch", etiqueta: "Presente" },
  AUSENTE: { icono: X, clase: "bg-alerta/20 text-alerta", etiqueta: "Ausente" },
  JUSTIFICADO: {
    icono: FileText,
    clase: "bg-info/20 text-info",
    etiqueta: "Justificado",
  },
};

function FilaJugador({
  convocado,
  estado,
  tentativo,
  llegoTarde,
  salioAntes,
  onToque,
  onAusente,
  onLongPress,
}: {
  convocado: ConvocadoSesionDTO;
  onToque: () => void;
  onAusente: () => void;
  onLongPress: () => void;
} & EstadoVisible) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const largo = useRef(false);
  const v = VISUAL[estado];
  const Icono = v.icono;

  function soltar() {
    if (timer.current) clearTimeout(timer.current);
  }
  function abrirDetalle() {
    soltar();
    largo.current = true;
    onLongPress();
  }
  function abajo() {
    soltar();
    largo.current = false;
    timer.current = setTimeout(abrirDetalle, MS_LONG_PRESS);
  }

  return (
    <li className="flex items-center">
      <button
        type="button"
        onPointerDown={abajo}
        onPointerUp={soltar}
        onPointerLeave={soltar}
        onPointerCancel={soltar}
        onClick={(e) => {
          // El clic que sigue a un toque largo no cuenta; el del teclado
          // (`detail` 0) siempre cuenta.
          if (largo.current && e.detail !== 0) return;
          onToque();
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          abrirDetalle();
        }}
        className="flex min-h-14 min-w-0 flex-1 touch-manipulation select-none items-center gap-3 px-3 py-2 text-left"
        aria-label={[
          `${convocado.nombre} ${convocado.apellido}: ${v.etiqueta}`,
          tentativo && "sin confirmar",
          llegoTarde && "llegó tarde",
          salioAntes && "se retiró antes",
        ]
          .filter(Boolean)
          .join(", ")}
      >
        <span
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
            v.clase,
            tentativo && "border-2 border-dashed border-current",
          )}
        >
          <Icono className="h-5 w-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          {/* OJO: `text-base` NO es un tamaño acá — el tema define `--color-base`
              (el fondo de la página), así que Tailwind v4 genera `text-base` como
              COLOR y pisa al tamaño. Usarlo pintaba el nombre del mismo color que
              el fondo: invisible. El tamaño va explícito. */}
          <span className="block truncate text-[1rem] font-semibold">
            {convocado.nombre} {convocado.apellido}
          </span>
          <span className="text-xs text-muted">
            {v.etiqueta}
            {tentativo && " (sin confirmar)"}
            {convocado.agregadoEnCancha && " · sumado en cancha"}
          </span>
        </span>
        <span className="flex shrink-0 gap-1 text-muted">
          {llegoTarde && <Timer className="h-4 w-4" aria-hidden />}
          {salioAntes && <Undo2 className="h-4 w-4" aria-hidden />}
        </span>
      </button>
      <button
        type="button"
        onClick={onAusente}
        aria-pressed={estado === "AUSENTE"}
        aria-label={`Ausente: ${convocado.nombre} ${convocado.apellido}`}
        className={cn(
          "mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg",
          estado === "AUSENTE" ? "bg-alerta/20 text-alerta" : "bg-surface-2 text-muted",
        )}
      >
        <X className="h-5 w-5" aria-hidden />
      </button>
    </li>
  );
}

function ModificadoresSheet({
  abierto,
  onCerrar,
  actual,
  onCambiar,
}: {
  abierto: boolean;
  onCerrar: () => void;
  actual?: EstadoVisible;
  onCambiar: (c: { llegoTarde?: boolean; salioAntes?: boolean }) => void;
}) {
  return (
    <BottomSheet open={abierto} onClose={onCerrar} title="Detalle de asistencia">
      <div className="space-y-2">
        <Button
          type="button"
          variant={actual?.llegoTarde ? "primary" : "secondary"}
          className="w-full"
          onClick={() => {
            onCambiar({ llegoTarde: !actual?.llegoTarde });
            onCerrar();
          }}
        >
          <Timer className="mr-1 h-4 w-4" aria-hidden /> Llegó tarde
        </Button>
        <Button
          type="button"
          variant={actual?.salioAntes ? "primary" : "secondary"}
          className="w-full"
          onClick={() => {
            onCambiar({ salioAntes: !actual?.salioAntes });
            onCerrar();
          }}
        >
          <Undo2 className="mr-1 h-4 w-4" aria-hidden /> Se retiró antes
        </Button>
      </div>
    </BottomSheet>
  );
}

function AgregarSheet({
  abierto,
  onCerrar,
  disponibles,
  onAgregar,
}: {
  abierto: boolean;
  onCerrar: () => void;
  disponibles: { id: string; nombre: string; apellido: string }[];
  onAgregar: (j: { id: string; nombre: string; apellido: string }) => Promise<string | null>;
}) {
  const [buscar, setBuscar] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [agregando, startTransition] = useTransition();

  function cerrar() {
    setBuscar("");
    setError(null);
    onCerrar();
  }

  // La hoja se cierra solo si el servidor aceptó: si no, el motivo queda a la vista.
  function agregar(j: { id: string; nombre: string; apellido: string }) {
    setError(null);
    startTransition(async () => {
      const motivo = await onAgregar(j);
      if (motivo) setError(motivo);
      else cerrar();
    });
  }

  const filtrados = disponibles.filter((d) =>
    `${d.nombre} ${d.apellido}`.toLowerCase().includes(buscar.trim().toLowerCase()),
  );

  return (
    <BottomSheet open={abierto} onClose={cerrar} title="Agregar jugador">
      <input
        value={buscar}
        onChange={(e) => setBuscar(e.target.value)}
        placeholder="Buscar…"
        aria-label="Buscar jugador"
        className="mb-3 w-full rounded-lg border border-subtle bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand"
      />
      <MensajeAccion error={error} reservarAltura={false} className="mb-2" />
      {agregando && (
        <p role="status" className="mb-2 text-sm text-muted">
          Agregando…
        </p>
      )}
      {filtrados.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted">
          No hay más jugadores en esta categoría.
        </p>
      ) : (
        <ul className="divide-y divide-subtle">
          {filtrados.map((j) => (
            <li key={j.id}>
              <button
                type="button"
                disabled={agregando}
                onClick={() => agregar(j)}
                className="min-h-12 w-full disabled:opacity-50 px-1 py-2 text-left text-sm font-semibold"
              >
                {j.nombre} {j.apellido}
              </button>
            </li>
          ))}
        </ul>
      )}
    </BottomSheet>
  );
}
