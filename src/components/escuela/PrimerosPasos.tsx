import Link from "next/link";
import { Check } from "lucide-react";
import { buttonVariants } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/cn";
import { PASOS, siguientePaso, type Paso, type PasosHechos } from "@/lib/primeros-pasos";

interface Texto {
  titulo: string;
  ayuda: string;
  /** Sin enlace cuando el paso lo hace otra persona desde su cuenta. */
  enlace?: { href: string; texto: string };
}

const TEXTOS: Record<Paso, Texto> = {
  CATEGORIA: {
    titulo: "Crea tu primera categoría",
    ayuda: "Es el grupo con el que entrenas, por ejemplo Sub-10.",
    enlace: { href: "/escuela/categorias", texto: "Crear categoría" },
  },
  ENTRENADOR: {
    titulo: "Suma a un entrenador",
    ayuda:
      "Es quien pasa la lista y evalúa. Al crearlo verás una contraseña temporal para entregarle.",
    enlace: { href: "/escuela/dts", texto: "Sumar entrenador" },
  },
  JUGADORES: {
    titulo: "Carga a tus jugadores",
    ayuda: "Uno por uno, o todos juntos con la plantilla de Excel.",
    enlace: { href: "/escuela/jugadores", texto: "Cargar jugadores" },
  },
  LISTA: {
    titulo: "Primera lista de asistencia",
    ayuda:
      "La pasa el entrenador desde su cuenta: crea el entrenamiento en Calendario y marca quién vino.",
  },
  EVALUACION: {
    titulo: "Primera evaluación",
    ayuda: "La hace el entrenador desde su Plantilla. Con ella nace la carta del jugador.",
  },
  FAMILIA: {
    titulo: "Una familia ve su primera carta",
    ayuda:
      "Dale a la familia el código de tu escuela y el del jugador. Cuando se registre, confirma el vínculo en Jugadores.",
    enlace: { href: "/escuela/jugadores", texto: "Ver códigos de jugadores" },
  },
};

/** Guía de la escuela nueva: qué falta y, del próximo paso, cómo se hace y dónde. */
export function PrimerosPasos({ hechos }: { hechos: PasosHechos }) {
  const siguiente = siguientePaso(hechos);
  const listos = PASOS.filter((p) => hechos[p]).length;

  return (
    <section aria-labelledby="titulo-primeros-pasos">
      <Card className="border-brand/40">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="titulo-primeros-pasos" className="text-lg font-bold">
            Pon en marcha tu escuela
          </h2>
          <p className="text-sm text-muted">
            {listos} de {PASOS.length} pasos listos
          </p>
        </div>
        <ol className="mt-4 space-y-3">
          {PASOS.map((paso, i) => {
            const { titulo, ayuda, enlace } = TEXTOS[paso];
            const hecho = hechos[paso];
            const actual = paso === siguiente;
            return (
              <li
                key={paso}
                aria-current={actual ? "step" : undefined}
                className={cn("flex gap-3", actual && "rounded-xl bg-brand/10 p-4")}
              >
                <span
                  aria-hidden
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold",
                    hecho && "border-pitch text-pitch",
                    actual && "border-brand text-brand",
                    !hecho && !actual && "border-subtle text-muted",
                  )}
                >
                  {hecho ? <Check className="h-4 w-4" /> : i + 1}
                </span>
                <div className="min-w-0 pt-0.5">
                  <p className={cn("text-sm", actual ? "font-bold" : "text-muted")}>
                    {titulo}
                    {hecho && <span className="sr-only"> (listo)</span>}
                  </p>
                  {actual && (
                    <>
                      <p className="mt-1 text-sm text-muted">{ayuda}</p>
                      {enlace && (
                        <Link
                          href={enlace.href}
                          className={buttonVariants({ size: "sm", className: "mt-3" })}
                        >
                          {enlace.texto}
                        </Link>
                      )}
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </Card>
    </section>
  );
}
