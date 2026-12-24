"use client";

import {
  useActionState,
  useEffect,
  useRef,
  useState,
  startTransition,
  type FormEvent,
} from "react";
import Link from "next/link";
import confetti from "canvas-confetti";
import { crearEvaluacionAction } from "@/actions/dt.actions";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PlayerCard } from "@/components/cards/PlayerCard";
import {
  CLAVES_TECNICAS,
  medidasTecnicas,
  tituloBloqueTecnico,
} from "@/lib/medidas-tecnicas";
import { LIMITES_MEDIDAS, type MedidaFisica } from "@/lib/limites-medidas";
import type { ActionResult } from "@/lib/action-result";
import type { EvaluacionInput } from "@/lib/validators/evaluacion";
import { cn } from "@/lib/cn";
import { textosEvaluacion } from "@/lib/evaluacion-textos";
import { textoBonus } from "@/lib/reglas-evaluacion";
import type { ResultadoStats } from "@/lib/stats-engine";
import type { PlayerCardData, Posicion, Genero } from "@/types";

const CLASE_CAMPO =
  "w-full rounded-lg border border-subtle bg-surface-2 px-3 py-2 text-sm tabular outline-none focus:border-brand";

interface JugadorMin {
  id: string;
  nombre: string;
  apellido: string;
  posicion: Posicion;
  dorsal?: number;
  genero: Genero | null;
  fotoUrl: PlayerCardData["fotoUrl"];
  avatarConfig?: PlayerCardData["avatarConfig"];
}

// Cada prueba lleva CÓMO se mide: sin eso, dos DT miden distinto y las cartas
// dejan de ser comparables entre sí, que es todo el sentido del sistema.
const FISICAS: [MedidaFisica, string, string, string][] = [
  [
    "sprint30mSeg",
    "Sprint 30 m (seg)",
    "5.2",
    "Tiempo en recorrer 30 m en línea recta, saliendo desde parada. Menos es mejor.",
  ],
  [
    "saltoVerticalCm",
    "Salto vertical (cm)",
    "30",
    "Diferencia entre el alcance de pie y el alcance saltando, sin carrera previa.",
  ],
  [
    "agilidadIllinoisSeg",
    "Agilidad Illinois (seg)",
    "18.0",
    "Segundos en completar el circuito estándar de conos Illinois. Menos es mejor.",
  ],
  [
    "resistenciaYoyoNivel",
    "Resistencia Yo-Yo (nivel)",
    "9",
    "Nivel alcanzado en el test Yo-Yo de recuperación intermitente.",
  ],
];
const MENTALIDAD: [keyof EvaluacionInput, string, string][] = [
  ["actitud", "Actitud", "Compromiso en el entrenamiento y ante la adversidad."],
  ["concentracion", "Concentración", "Sostiene la atención durante todo el trabajo."],
  ["trabajoEquipo", "Trabajo en equipo", "Juega para el equipo, comunica y acompaña."],
  ["resiliencia", "Resiliencia", "Se repone del error sin caerse el rendimiento."],
];

/** Rúbrica del 1 al 10, para que la nota signifique lo mismo entre DTs. */
const RUBRICA =
  "1-3: muy por debajo de su categoría · 4-6: en el promedio · 7-8: por encima · 9-10: referente del equipo.";

// Las 8 notas 1-10 (técnicas + mentalidad). Se evalúan con botones, no con un
// input con default 5: el 5 precargado invita a "evaluar todo 5" sin pensar.
//
// Las 4 técnicas viajan siempre en las mismas columnas, pero lo que significan
// depende de la posición: a un arquero no se le evalúa el regate sino el achique
// (`src/lib/medidas-tecnicas.ts`), y el motor lo deriva con otra fórmula.
const NOTAS = [...CLAVES_TECNICAS, ...MENTALIDAD.map(([clave]) => clave)];

export function EvaluationForm({
  jugador,
  tieneCarta = false,
}: {
  jugador: JugadorMin;
  /** El jugador ya tenía carta: es una re-evaluación, no el nacimiento. */
  tieneCarta?: boolean;
}) {
  // Se fija al montar: al guardar, la página se revalida y `tieneCarta` pasaría a
  // true, y el primer resultado diría «actualizada» en vez de «nació».
  const [teniaCarta] = useState(tieneCarta);
  // Qué se le pide puntuar al DT depende de la posición del jugador.
  const tecnicas = medidasTecnicas(jugador.posicion);
  const [state, action, pending] = useActionState<
    ActionResult<ResultadoStats> | undefined,
    FormData
  >(crearEvaluacionAction, undefined);

  const resultado = state?.ok ? state.data : undefined;
  const celebrado = useRef(false);

  // Sin valor precargado: cada nota es una elección consciente del DT.
  const [notas, setNotas] = useState<Record<string, number | null>>(() =>
    Object.fromEntries(NOTAS.map((n) => [n, null])),
  );
  const completas = NOTAS.every((n) => notas[n] != null);

  // `<form action>` haría que React 19 reinicie los campos al terminar la
  // acción: un error de validación borraría las medidas que el DT cargó en
  // cancha. Con `onSubmit` + transición los campos quedan como están.
  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
  }

  useEffect(() => {
    if (resultado && !celebrado.current) {
      celebrado.current = true;
      const prefiereReducir = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      if (!prefiereReducir) {
        confetti({ particleCount: 120, spread: 75, origin: { y: 0.6 } });
      }
    }
  }, [resultado]);

  if (resultado) {
    const card: PlayerCardData = {
      nombre: jugador.nombre,
      apellido: jugador.apellido,
      posicion: jugador.posicion,
      ovr: resultado.ovr,
      nivel: resultado.nivel,
      stats: {
        rit: resultado.rit,
        tir: resultado.tir,
        pas: resultado.pas,
        reg: resultado.reg,
        def: resultado.def,
        fis: resultado.fis,
      },
      men: resultado.men,
      fotoUrl: jugador.fotoUrl,
      avatarConfig: jugador.avatarConfig,
      dorsal: jugador.dorsal,
      // Sin foto ni avatar elegido, el avatar sale del seed: sin el género acá,
      // la jugadora vería un avatar masculino.
      genero: jugador.genero,
    };
    const bonus = textoBonus(resultado.bonusDetalle, resultado.bonusAplicado);
    return (
      <div className="flex flex-col items-center gap-6 text-center">
        <h2 className="text-2xl font-black italic uppercase">
          {textosEvaluacion(teniaCarta).titulo}
        </h2>
        <div className="perspective-[1000px]">
          <PlayerCard data={card} size="hero" interactive />
        </div>
        {bonus && <p className="text-sm text-pitch">Incluye {bonus} por logros.</p>}
        <div className="flex gap-3">
          <Link href={`/dt/jugadores/${jugador.id}`}>
            <Button>Ver ficha del jugador</Button>
          </Link>
          <Link href="/dt/plantilla">
            <Button variant="secondary">Volver a la plantilla</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={enviar} className="space-y-6">
      <input type="hidden" name="jugadorId" value={jugador.id} />

      <Card>
        <h3 className="mb-3 text-lg font-bold text-brand">Físicas (medidas reales)</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          {FISICAS.map(([clave, etiqueta, ejemplo, ayuda]) => (
            <div key={clave}>
              <label htmlFor={clave} className="mb-1 block text-xs text-muted">
                {etiqueta}
              </label>
              <input
                id={clave}
                name={clave}
                type="number"
                step="0.01"
                min={LIMITES_MEDIDAS[clave].min}
                max={LIMITES_MEDIDAS[clave].max}
                placeholder={ejemplo}
                required
                aria-describedby={`${clave}-ayuda`}
                className={CLASE_CAMPO}
              />
              <p id={`${clave}-ayuda`} className="mt-1 text-xs leading-snug text-muted">{ayuda}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <h3 className="mb-1 text-lg font-bold text-brand">
          {tituloBloqueTecnico(jugador.posicion)} (1–10)
        </h3>
        <p className="mb-3 text-xs leading-snug text-muted">{RUBRICA}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {CLAVES_TECNICAS.map((clave) => {
            const { etiqueta, ayuda } = tecnicas[clave];
            return (
              <Nota
                key={clave}
                clave={clave}
                etiqueta={etiqueta}
                ayuda={ayuda}
                valor={notas[clave]}
                onElegir={(v) => setNotas((prev) => ({ ...prev, [clave]: v }))}
              />
            );
          })}
        </div>
      </Card>

      <Card>
        <h3 className="mb-1 text-lg font-bold text-brand">Mentalidad (1–10)</h3>
        <p className="mb-3 text-xs leading-snug text-muted">{RUBRICA}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {MENTALIDAD.map(([clave, etiqueta, ayuda]) => (
            <Nota
              key={clave}
              clave={clave}
              etiqueta={etiqueta}
              ayuda={ayuda}
              valor={notas[clave]}
              onElegir={(v) => setNotas((prev) => ({ ...prev, [clave]: v }))}
            />
          ))}
        </div>
      </Card>

      <Card>
        {/* Decía "privadas ... visibles solo para el padre y el DT": contradictorio.
            Se nombra por quién las lee (PLAN-UX-DT PR-2). */}
        <label
          htmlFor="observacionesPrivadas"
          className="mb-1 block text-xs text-muted"
        >
          Observaciones para la familia (las verá el acudiente)
        </label>
        <textarea
          id="observacionesPrivadas"
          name="observacionesPrivadas"
          rows={3}
          className={CLASE_CAMPO}
        />
      </Card>

      {state && !state.ok && (
        <p className="text-sm text-alerta" role="alert">
          {state.error}
        </p>
      )}

      {!completas && (
        <p className="text-xs text-muted">
          Elige las 8 notas (técnicas y mentalidad) para poder guardar.
        </p>
      )}

      <Button type="submit" size="lg" disabled={pending || !completas}>
        {pending ? "Calculando carta…" : textosEvaluacion(teniaCarta).boton}
      </Button>
    </form>
  );
}

/**
 * Nota 1–10 por botones (PLAN-UX-DT PR-5 · B5). Sin default: el valor viaja en
 * un input hidden para no tocar `crearEvaluacionAction`. Targets ≥ 44px.
 */
function Nota({
  clave,
  etiqueta,
  ayuda,
  valor,
  onElegir,
}: {
  clave: string;
  etiqueta: string;
  ayuda?: string;
  valor: number | null;
  onElegir: (v: number) => void;
}) {
  return (
    <div
      role="group"
      aria-labelledby={`${clave}-titulo`}
      aria-describedby={ayuda ? `${clave}-ayuda` : undefined}
    >
      <p id={`${clave}-titulo`} className="mb-0.5 text-xs text-muted">
        {etiqueta}
      </p>
      {ayuda && (
        <p id={`${clave}-ayuda`} className="mb-1 text-xs leading-snug text-muted/80">{ayuda}</p>
      )}
      {valor != null && <input type="hidden" name={clave} value={valor} />}
      <div className="flex flex-wrap gap-1" data-nota={clave}>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onElegir(n)}
            aria-pressed={valor === n}
            className={cn(
              "min-h-11 min-w-11 flex-1 rounded-lg border text-sm font-bold tabular transition-colors",
              valor === n
                ? "border-brand bg-brand/15 text-brand"
                : "border-subtle text-muted hover:border-brand/50",
            )}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}
