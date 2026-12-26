import { Card } from "@/components/ui/Card";
import { FechaCalendario } from "@/components/ui/FechaCalendario";
import { cn } from "@/lib/cn";
import { contar } from "@/lib/plural";
import {
  DIAS_MEDIDOS,
  DIAS_META,
  PASOS,
  SE_MIDE_DESDE,
  type Paso,
  type ResumenRecorridos,
} from "@/lib/primeros-pasos";

const ETIQUETAS: Record<Paso, string> = {
  CATEGORIA: "Crear una categoría",
  ENTRENADOR: "Sumar un entrenador",
  JUGADORES: "Cargar jugadores",
  LISTA: "Pasar la primera lista",
  EVALUACION: "Primera evaluación",
  FAMILIA: "Una familia ve la carta",
};

function resumen(datos: ResumenRecorridos): string {
  const partes = [
    datos.enCurso > 0 && `${datos.enCurso} en su primera semana`,
    datos.trabadas > 0 && `${datos.trabadas} con más de ${DIAS_META} días sin terminar`,
    datos.enMeta > 0 && `${contar(datos.enMeta, "llegó", "llegaron")} en ${DIAS_META} días`,
    datos.despues > 0 && `${contar(datos.despues, "llegó", "llegaron")} más tarde`,
  ].filter(Boolean);
  return `${contar(datos.total, "escuela nueva", "escuelas nuevas")}: ${partes.join(" · ")}`;
}

/**
 * Escuelas nuevas como una jugada: cada parada es el paso que les falta y el área, la
 * llegada. Solo cantidades: qué escuela es se mira con una sesión de soporte.
 */
export function PrimerosPasosMedidos({ datos }: { datos: ResumenRecorridos }) {
  const llegaron = datos.enMeta + datos.despues;
  return (
    <section aria-labelledby="titulo-recorrido" className="space-y-3">
      <div>
        <h2 id="titulo-recorrido" className="text-lg font-bold">
          Primeros pasos de las escuelas nuevas
        </h2>
        <p className="text-sm text-muted">
          En qué paso está cada una. Escuelas activas creadas en los últimos {DIAS_MEDIDOS} días, desde
          el <FechaCalendario iso={SE_MIDE_DESDE.toISOString()} formato="d 'de' MMMM 'de' yyyy" />.
        </p>
      </div>
      <Card className="overflow-hidden p-5">
        {datos.total === 0 ? (
          <p className="text-sm text-muted">Todavía no hay escuelas nuevas para medir.</p>
        ) : (
          <>
            <p className="text-sm font-semibold">{resumen(datos)}</p>
            <ol className="mt-5 lg:grid lg:grid-cols-7">
              {PASOS.map((p) => (
                <Parada key={p} cantidad={datos.pendientes[p]} texto={ETIQUETAS[p]} />
              ))}
              <li className="relative flex items-center gap-3 py-2 lg:-my-3 lg:-mr-5 lg:flex-col lg:gap-2 lg:rounded-l-lg lg:border-2 lg:border-r-0 lg:border-pitch/40 lg:py-3 lg:text-center">
                <span
                  className={cn(
                    "relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full tabular",
                    llegaron > 0
                      ? "bg-pitch font-black text-base"
                      : "border-2 border-pitch/40 bg-surface text-sm text-muted",
                  )}
                >
                  {llegaron}
                </span>
                <span className={cn("text-sm", llegaron > 0 ? "font-semibold" : "text-muted")}>
                  Llegaron
                </span>
              </li>
            </ol>
          </>
        )}
      </Card>
    </section>
  );
}

/** Una parada con la línea que la une a la siguiente: vertical en el celular, horizontal en ancho. */
function Parada({ cantidad, texto }: { cantidad: number; texto: string }) {
  const hay = cantidad > 0;
  return (
    <li className="relative flex items-center gap-3 py-2 lg:flex-col lg:gap-2 lg:px-2 lg:py-0 lg:text-center">
      <span
        aria-hidden
        className="absolute left-5 top-1/2 h-full border-l-2 border-dashed border-subtle lg:left-1/2 lg:top-5 lg:h-0 lg:w-full lg:border-l-0 lg:border-t-2"
      />
      <span
        className={cn(
          "relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 bg-surface tabular",
          hay ? "border-foreground text-lg font-black" : "border-subtle text-sm text-muted",
        )}
      >
        {cantidad}
      </span>
      <span className={cn("text-sm", hay ? "font-semibold" : "text-muted")}>{texto}</span>
    </li>
  );
}
