import { Card } from "@/components/ui/Card";
import { DIAS_MEDIDOS, DIAS_META, PASOS, type Paso, type ResumenRecorridos } from "@/lib/primeros-pasos";

const ETIQUETAS: Record<Paso, string> = {
  CATEGORIA: "Crear una categoría",
  ENTRENADOR: "Sumar un entrenador",
  JUGADORES: "Cargar jugadores",
  LISTA: "Pasar la primera lista",
  EVALUACION: "Primera evaluación",
  FAMILIA: "Una familia ve la carta",
};

/** Escuelas nuevas: cuántas completan los primeros pasos a tiempo y dónde se quedan. */
export function PrimerosPasosMedidos({ datos }: { datos: ResumenRecorridos }) {
  const sinTerminar = datos.enCurso + datos.trabadas;
  const cifras = [
    { valor: datos.enMeta, texto: `Completaron en ${DIAS_META} días` },
    { valor: datos.despues, texto: "Completaron más tarde" },
    { valor: datos.enCurso, texto: "En su primera semana" },
    { valor: datos.trabadas, texto: `Más de ${DIAS_META} días sin terminar` },
  ];

  return (
    <Card>
      <h2 className="text-lg font-bold">Primeros pasos de las escuelas nuevas</h2>
      <p className="mt-1 text-sm text-muted">
        Escuelas activas creadas en los últimos {DIAS_MEDIDOS} días. Se mide desde el 25 de diciembre de 2026.
      </p>
      {datos.total === 0 ? (
        <p className="mt-3 text-sm text-muted">Todavía no hay escuelas nuevas para medir.</p>
      ) : (
        <>
          <dl className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {cifras.map((c) => (
              <div
                key={c.texto}
                className="flex flex-col-reverse justify-end rounded-lg border border-subtle bg-surface-2 px-4 py-3"
              >
                <dt className="text-xs text-muted">{c.texto}</dt>
                <dd className="text-2xl font-black tabular">{c.valor}</dd>
              </div>
            ))}
          </dl>
          {sinTerminar > 0 && (
            <>
              <h3 className="mt-5 text-sm font-semibold">Qué les falta a las que no terminaron</h3>
              <ul className="mt-2 space-y-2 text-sm">
                {PASOS.filter((p) => datos.pendientes[p] > 0).map((p) => (
                  <li key={p} className="flex items-center gap-3">
                    <span className="w-44 shrink-0 text-muted">{ETIQUETAS[p]}</span>
                    <span aria-hidden className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
                      <span
                        className="block h-full rounded-full bg-brand"
                        style={{ width: `${(datos.pendientes[p] / sinTerminar) * 100}%` }}
                      />
                    </span>
                    <span className="w-8 shrink-0 text-right font-bold tabular">
                      {datos.pendientes[p]}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </Card>
  );
}
