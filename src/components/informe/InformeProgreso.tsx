import { PlayerCard } from "@/components/cards/PlayerCard";
import { Card } from "@/components/ui/Card";
import { Barra, CurvaMedia, FichaPrueba, Puntos, Radar } from "@/components/informe/Graficos";
import { diaAFormatoLatino } from "@/lib/fecha-calendario";
import { mayoresSubas } from "@/lib/informe-graficos";
import { textoCambio } from "@/lib/informe-progreso";
import { enumerar } from "@/lib/reglas-evaluacion";
import { cn } from "@/lib/cn";
import { ETIQUETA_PIE_HABIL } from "@/types";
import type { CartaInformeDTO, InformeDTO } from "@/services/informe.service";

/** Al imprimir, menos relleno y sin sombra para aprovechar la hoja. */
const TARJETA = "break-inside-avoid print:p-3 print:shadow-none";
const DOS_COLUMNAS = "grid gap-4 md:grid-cols-2 print:grid-cols-2 print:gap-2";

const NOMBRE_STAT: Record<string, string> = {
  RIT: "Ritmo",
  TIR: "Tiro",
  PAS: "Pase",
  REG: "Regate",
  DEF: "Defensa",
  FIS: "Físico",
  MEN: "Mentalidad",
};

/**
 * Informe de progreso para la familia. Compara al jugador solo consigo mismo;
 * una mejora se destaca en verde y una baja se muestra sin color de alarma.
 */
export function InformeProgreso({ informe }: { informe: InformeDTO }) {
  const { jugador, cartaInicio, cartaFin, asistencia, partidos } = informe;
  const hayComparacion = !!cartaInicio;
  const media = informe.carta.find((f) => f.etiqueta === "OVR");
  const stats = informe.carta.filter((f) => f.etiqueta !== "OVR");
  // Con otras reglas, un punto de más puede no ser una mejora: no se festeja.
  const comparable = informe.cambiosDeReglas.length === 0;
  const subas = comparable ? mayoresSubas(stats) : [];
  const entrenos = asistencia.entrenamientos;
  const conAsistencia = entrenos.total + asistencia.partidos.total > 0;

  return (
    // El `zoom` de impresión hace que el informe habitual quepa en una hoja.
    <div className="space-y-4 print:space-y-2 print:[zoom:0.72]">
      <Card className={cn(TARJETA, "flex flex-wrap items-center justify-between gap-4")}>
        <div>
          <p className="text-sm text-muted">{informe.escuelaNombre} · Informe de progreso</p>
          <h2 className="text-2xl font-black italic uppercase">
            {jugador.nombre} {jugador.apellido}
          </h2>
          <p className="text-sm text-muted">
            {jugador.categoriaNombre} · {jugador.posicion}
            {jugador.pieHabil && ` · Pie hábil: ${ETIQUETA_PIE_HABIL[jugador.pieHabil]}`} · del{" "}
            {diaAFormatoLatino(informe.desde)} al {diaAFormatoLatino(informe.hasta)}
          </p>
          {subas.length > 0 && (
            <p className="mt-2 text-sm">
              <span className="font-bold">Donde más creció:</span>{" "}
              {subas
                .map((s) => `${NOMBRE_STAT[s.etiqueta] ?? s.etiqueta} (${textoCambio(s.cambio)})`)
                .join(", ")}
            </p>
          )}
        </div>
        {media && (
          <div className="sm:text-right print:text-right">
            <p className="text-xs font-bold uppercase text-muted">Media</p>
            <p className="text-6xl font-black leading-none">{media.ahora}</p>
            {media.antes !== null && !comparable && (
              <p className="text-sm font-semibold text-muted">Antes: {media.antes}</p>
            )}
            {media.antes !== null && comparable && (
              <p className={cn("text-sm font-semibold", media.mejoro ? "text-pitch" : "text-muted")}>
                {media.cambio === 0
                  ? "Igual que antes"
                  : `${media.mejoro ? "▲" : "▼"} ${textoCambio(media.cambio)} desde ${media.antes}`}
              </p>
            )}
          </div>
        )}
      </Card>

      {cartaFin ? (
        <>
          <div className={DOS_COLUMNAS}>
            <Card className={TARJETA}>
              <h3 className="mb-3 text-lg font-bold">La carta</h3>
              {/* Sin `print-color-adjust` el navegador imprime la carta sin fondos. */}
              <div className="flex flex-wrap items-start justify-center gap-4 [-webkit-print-color-adjust:exact] [print-color-adjust:exact]">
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
            <Card className={TARJETA}>
              <h3 className="text-lg font-bold">En qué creció</h3>
              {hayComparacion && (
                <p className="text-xs text-muted">
                  <span className="font-semibold text-pitch">Verde:</span> ahora · Gris: antes
                </p>
              )}
              <Radar filas={stats} />
              {!comparable && (
                <p className="mt-3 text-sm text-muted">
                  Entre estas dos evaluaciones cambió {enumerar(informe.cambiosDeReglas)}, así que
                  los puntos no se comparan uno a uno. Para ver el progreso, conviene mirar las
                  pruebas físicas y las notas.
                </p>
              )}
            </Card>
          </div>

          {informe.evolucion.length > 1 && (
            <Card className={TARJETA}>
              <h3 className="text-lg font-bold">Cómo viene la media</h3>
              <p className="mb-1 text-xs text-muted">
                Cada punto es una evaluación. Los puntos llenos son de este período.
              </p>
              <CurvaMedia puntos={informe.evolucion} desde={informe.desde} />
            </Card>
          )}

          <Card className={TARJETA}>
            <h3 className="text-lg font-bold">Pruebas físicas</h3>
            <p className="mb-2 text-xs text-muted">
              En cada dibujo, más arriba es mejor (también cuando el tiempo baja).
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 print:grid-cols-4">
              {informe.fisicas.map((f) => (
                <FichaPrueba key={f.etiqueta} fila={f} />
              ))}
            </div>
          </Card>

          <div className={DOS_COLUMNAS}>
            <Card className={TARJETA}>
              <h3 className="mb-2 text-lg font-bold">Técnica (1 a 10)</h3>
              <Puntos filas={informe.tecnicas} />
            </Card>
            <Card className={TARJETA}>
              <h3 className="mb-2 text-lg font-bold">Actitud (1 a 10)</h3>
              <Puntos filas={informe.actitud} />
            </Card>
          </div>
        </>
      ) : (
        <Card>
          <p className="text-sm text-muted">Todavía no hay evaluaciones en estas fechas.</p>
        </Card>
      )}

      <div className={DOS_COLUMNAS}>
        <Card className={TARJETA}>
          <h3 className="mb-2 text-lg font-bold">Asistencia</h3>
          {conAsistencia ? (
            <div className="space-y-3">
              {entrenos.total > 0 && (
                <Barra
                  etiqueta="Entrenamientos"
                  valor={entrenos.presentes}
                  total={entrenos.total}
                  detalle={`${entrenos.presentes} de ${entrenos.total}`}
                />
              )}
              {asistencia.partidos.total > 0 && (
                <Barra
                  etiqueta="Partidos"
                  valor={asistencia.partidos.presentes}
                  total={asistencia.partidos.total}
                  detalle={`${asistencia.partidos.presentes} de ${asistencia.partidos.total}`}
                />
              )}
              {asistencia.justificadas > 0 && (
                <p className="text-sm text-muted">
                  Ausencias justificadas: {asistencia.justificadas}
                </p>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted">Sin registros en este período.</p>
          )}
        </Card>

        <Card className={TARJETA}>
          <h3 className="mb-2 text-lg font-bold">En los partidos</h3>
          {partidos.jugados === 0 ? (
            <p className="text-sm text-muted">Sin partidos registrados en este período.</p>
          ) : (
            <dl className="grid grid-cols-3 gap-2 text-center">
              <Cifra etiqueta="Jugados" valor={partidos.jugados} />
              <Cifra etiqueta="Goles" valor={partidos.goles} />
              <Cifra etiqueta="Pases de gol" valor={partidos.asistencias} />
            </dl>
          )}
        </Card>

        {informe.objetivos.length > 0 && (
          <Card className={TARJETA}>
            <h3 className="mb-2 text-lg font-bold">Objetivos</h3>
            <div className="space-y-3">
              {informe.objetivos.map((o, i) => (
                <Barra
                  key={i}
                  etiqueta={
                    <>
                      Llegar a {o.meta} en {o.stat} antes del {diaAFormatoLatino(o.hasta)}
                    </>
                  }
                  valor={o.cumplido ? o.meta : o.actual}
                  total={o.meta}
                  detalle={o.cumplido ? "Cumplido" : `${o.actual} de ${o.meta}`}
                />
              ))}
            </div>
          </Card>
        )}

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

      {cartaFin && (
        <p className="text-xs text-muted">
          Las medidas cambian con el crecimiento, el descanso y el día de la prueba. Este informe
          compara al jugador únicamente consigo mismo. Cada puntaje usa las exigencias de la
          categoría en la fecha de la prueba, así que puede bajar al subir de categoría aunque las
          medidas mejoren. Las cartas son las medidas en cada evaluación: no suman los puntos de
          MEN que se ganan asistiendo.
        </p>
      )}
    </div>
  );
}

function Carta({ titulo, carta }: { titulo: string; carta: CartaInformeDTO }) {
  return (
    <figure className="flex flex-col items-center gap-2">
      <PlayerCard data={carta.card} size="md" />
      <figcaption className="text-center text-xs text-muted">
        <span className="font-bold uppercase">{titulo}</span> ·{" "}
        {diaAFormatoLatino(carta.dia)}
        {carta.bonus && <span className="block">Incluye {carta.bonus} por logros</span>}
      </figcaption>
    </figure>
  );
}

function Cifra({ etiqueta, valor }: { etiqueta: string; valor: number }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-xs text-muted">{etiqueta}</dt>
      <dd className="text-3xl font-black">{valor}</dd>
    </div>
  );
}
