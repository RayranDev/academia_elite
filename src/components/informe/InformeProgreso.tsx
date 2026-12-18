import { PlayerCard } from "@/components/cards/PlayerCard";
import { Card } from "@/components/ui/Card";
import { diaAFormatoLatino } from "@/lib/fecha-calendario";
import { textoCambio, textoMedida, type Comparacion } from "@/lib/informe-progreso";
import { cn } from "@/lib/cn";
import type { CartaInformeDTO, InformeDTO } from "@/services/informe.service";

/** Al imprimir, menos relleno y sin sombra para aprovechar la hoja. */
const TARJETA = "break-inside-avoid print:p-3 print:shadow-none";

/**
 * Informe de progreso para la familia. Compara al jugador solo consigo mismo;
 * una mejora se destaca en verde y una baja se muestra sin color de alarma.
 */
export function InformeProgreso({ informe }: { informe: InformeDTO }) {
  const { jugador, cartaInicio, cartaFin, asistencia, partidos } = informe;
  const hayComparacion = !!cartaInicio;
  // El `zoom` de impresión hace que el informe habitual quepa en una hoja.

  return (
    <div className="space-y-4 print:space-y-2 print:[zoom:0.75]">
      <Card className={TARJETA}>
        <p className="text-sm text-muted">{informe.escuelaNombre} · Informe de progreso</p>
        <h2 className="text-2xl font-black italic uppercase">
          {jugador.nombre} {jugador.apellido}
        </h2>
        <p className="text-sm text-muted">
          {jugador.categoriaNombre} · {jugador.posicion} · del{" "}
          {diaAFormatoLatino(informe.desde)} al {diaAFormatoLatino(informe.hasta)}
        </p>
      </Card>

      {cartaFin ? (
        <>
          <Card className={TARJETA}>
            <h3 className="mb-3 text-lg font-bold">La carta</h3>
            {/* Sin `print-color-adjust` el navegador imprime la carta sin fondos. */}
            <div className="flex flex-wrap items-start justify-center gap-6 [-webkit-print-color-adjust:exact] [print-color-adjust:exact]">
              {cartaInicio && <Carta titulo="Antes" carta={cartaInicio} />}
              <Carta titulo={hayComparacion ? "Ahora" : "Última evaluación"} carta={cartaFin} />
            </div>
            {informe.sinEvaluacionNueva && (
              <p className="mt-3 text-sm text-muted">
                No hubo una evaluación nueva en este período: se muestra la última.
              </p>
            )}
            {!hayComparacion && !informe.sinEvaluacionNueva && (
              <p className="mt-3 text-sm text-muted">
                Es la primera evaluación: a partir de la próxima se verá la evolución.
              </p>
            )}
          </Card>

          <div className="grid gap-4 md:grid-cols-2 print:grid-cols-2 print:gap-2">
            <Tabla titulo="Puntajes de la carta" filas={informe.carta} />
            <Tabla titulo="Pruebas físicas" filas={informe.fisicas} />
            <Tabla titulo="Técnica (1 a 10)" filas={informe.tecnicas} />
            <Tabla titulo="Actitud (1 a 10)" filas={informe.actitud} />
          </div>
          <p className="text-xs text-muted">
            Las medidas cambian con el crecimiento, el descanso y el día de la prueba. Este
            informe compara al jugador únicamente consigo mismo. En el sprint y la agilidad,
            bajar el tiempo es mejorar. Cada puntaje usa las exigencias de la categoría en la
            fecha de la prueba, así que puede bajar al subir de categoría aunque las medidas
            mejoren. Las cartas son las medidas en cada evaluación: no suman los puntos de MEN
            que se ganan asistiendo.
          </p>
        </>
      ) : (
        <Card>
          <p className="text-sm text-muted">Todavía no hay evaluaciones en estas fechas.</p>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2 print:grid-cols-2 print:gap-2">
        <Card className={TARJETA}>
          <h3 className="mb-2 text-lg font-bold">Asistencia</h3>
          {asistencia.entrenamientos.total + asistencia.partidos.total === 0 ? (
            <p className="text-sm text-muted">Sin registros en este período.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {asistencia.entrenamientos.total > 0 && (
                <li>
                  Entrenamientos: {asistencia.entrenamientos.presentes} de{" "}
                  {asistencia.entrenamientos.total}
                </li>
              )}
              {asistencia.partidos.total > 0 && (
                <li>
                  Partidos: {asistencia.partidos.presentes} de {asistencia.partidos.total}
                </li>
              )}
              {asistencia.justificadas > 0 && (
                <li className="text-muted">Ausencias justificadas: {asistencia.justificadas}</li>
              )}
            </ul>
          )}
        </Card>

        <Card className={TARJETA}>
          <h3 className="mb-2 text-lg font-bold">En los partidos</h3>
          {partidos.jugados === 0 ? (
            <p className="text-sm text-muted">Sin partidos registrados en este período.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              <li>Partidos jugados: {partidos.jugados}</li>
              <li>Goles: {partidos.goles}</li>
              <li>Asistencias de gol: {partidos.asistencias}</li>
            </ul>
          )}
        </Card>

        {informe.logros.length > 0 && (
          <Card className={TARJETA}>
            <h3 className="mb-2 text-lg font-bold">Logros</h3>
            <ul className="space-y-1 text-sm">
              {informe.logros.map((l, i) => (
                <li key={i}>
                  {l.nombre} <span className="text-muted">· {diaAFormatoLatino(l.dia)}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {informe.objetivos.length > 0 && (
          <Card className={TARJETA}>
            <h3 className="mb-2 text-lg font-bold">Objetivos</h3>
            <ul className="space-y-1 text-sm">
              {informe.objetivos.map((o, i) => (
                <li key={i}>
                  Llegar a {o.meta} en {o.stat} antes del {diaAFormatoLatino(o.hasta)}:{" "}
                  <span className={cn("font-semibold", o.cumplido && "text-pitch")}>
                    {o.cumplido ? "Cumplido" : "En curso"}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>

      {informe.comentarios.length > 0 && (
        <Card className={TARJETA}>
          <h3 className="mb-2 text-lg font-bold">Comentarios del entrenador</h3>
          <ul className="space-y-2 text-sm">
            {informe.comentarios.map((c, i) => (
              <li key={i}>
                <p className="whitespace-pre-wrap">{c.texto}</p>
                <p className="text-xs text-muted">{diaAFormatoLatino(c.dia)}</p>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

function Carta({ titulo, carta }: { titulo: string; carta: CartaInformeDTO }) {
  return (
    <figure className="flex flex-col items-center gap-2">
      <PlayerCard data={carta.card} size="sm" />
      <figcaption className="text-center text-xs text-muted">
        <span className="font-bold uppercase">{titulo}</span> ·{" "}
        {diaAFormatoLatino(carta.dia)}
      </figcaption>
    </figure>
  );
}

function Tabla({
  titulo,
  filas,
}: {
  titulo: string;
  filas: (Comparacion & { unidad?: string })[];
}) {
  const conAntes = filas.some((f) => f.antes !== null);

  return (
    <Card className={cn(TARJETA, "p-4")}>
      <h3 className="mb-2 text-lg font-bold">{titulo}</h3>
      <table className="w-full text-sm">
        <thead className="border-b border-subtle text-xs uppercase text-muted">
          <tr>
            <th className="py-1 text-left">Medida</th>
            {conAntes && <th className="py-1 text-right">Antes</th>}
            <th className="py-1 text-right">Ahora</th>
            {conAntes && <th className="py-1 text-right">Cambio</th>}
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.etiqueta} className="border-b border-subtle/50">
              <td className="py-1 pr-2">
                {f.etiqueta}
                {f.unidad && <span className="block text-xs text-muted">{f.unidad}</span>}
              </td>
              {conAntes && (
                <td className="py-1 text-right tabular text-muted">{textoMedida(f.antes)}</td>
              )}
              <td className="py-1 text-right font-semibold tabular">{textoMedida(f.ahora)}</td>
              {conAntes && (
                <td
                  className={cn(
                    "whitespace-nowrap py-1 pl-2 text-right tabular",
                    f.mejoro ? "font-semibold text-pitch" : "text-muted",
                  )}
                >
                  {textoCambio(f.cambio)}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
