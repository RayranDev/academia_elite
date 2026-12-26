import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { buttonVariants } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { JugadorParaEvaluar } from "@/lib/panel-dt";
import { plural } from "@/lib/plural";

/** Una plantilla recién cargada no puede tapar el resto del inicio. */
const FILAS = 5;

const GRUPOS = {
  SIN_EVALUAR: {
    id: "titulo-sin-evaluar",
    titulo: "Primera evaluación",
    tono: "pitch",
    texto: "Todavía no tienen carta: nace con la primera evaluación.",
    verTodos: (n: number) => `Ver los ${n} sin evaluar →`,
  },
  VENCIDAS: {
    id: "titulo-vencidas",
    titulo: "Evaluaciones vencidas",
    tono: "alerta",
    texto: "La carta quedó vieja. Primero, quienes esperan hace más tiempo.",
    verTodos: (n: number) => `Ver las ${n} vencidas →`,
  },
} as const;

/** Jugadores que esperan una evaluación, con el botón que la abre. */
export function ListaParaEvaluar({
  grupo,
  jugadores,
}: {
  grupo: keyof typeof GRUPOS;
  jugadores: JugadorParaEvaluar[];
}) {
  const { id, titulo, tono, texto, verTodos } = GRUPOS[grupo];
  return (
    <section className="space-y-3" aria-labelledby={id}>
      <div>
        <div className="flex items-center gap-2">
          <h2 id={id} className="text-lg font-bold">
            {titulo}
          </h2>
          <Badge tono={tono}>{jugadores.length}</Badge>
        </div>
        <p className="text-sm text-muted">{texto}</p>
      </div>
      <Card className="divide-y divide-subtle p-0">
        {jugadores.slice(0, FILAS).map((j) => (
          <div key={j.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">
                {j.nombre} {j.apellido}
              </p>
              <p className="text-xs text-muted">
                {j.categoriaNombre}
                {j.diasDesdeEvaluacion !== null &&
                  ` · hace ${j.diasDesdeEvaluacion} ${plural(j.diasDesdeEvaluacion, "día", "días")}`}
              </p>
            </div>
            <Link
              href={`/dt/jugadores/${j.id}/evaluar`}
              className={buttonVariants({ variant: "secondary", size: "sm", className: "shrink-0" })}
            >
              Evaluar<span className="sr-only"> a {j.nombre} {j.apellido}</span>
            </Link>
          </div>
        ))}
        {jugadores.length > FILAS && (
          <Link
            href={`/dt/plantilla?filtro=${grupo}`}
            className="block px-4 py-3 text-sm font-semibold text-brand hover:underline"
          >
            {verTodos(jugadores.length)}
          </Link>
        )}
      </Card>
    </section>
  );
}
