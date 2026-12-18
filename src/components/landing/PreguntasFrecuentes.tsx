import Link from "next/link";
import { ChevronDown } from "lucide-react";

/**
 * Preguntas frecuentes de la portada. `<details>` nativo: se abre sin
 * JavaScript y las respuestas están en el HTML, así que los buscadores las leen.
 *
 * Cada respuesta describe algo que el producto ya hace. Si una función cambia,
 * se corrige acá también.
 */
const PREGUNTAS = [
  {
    pregunta: "¿Qué es Academia Élite?",
    respuesta:
      "Una plataforma web para escuelas y academias de fútbol formativo. Reúne en un solo lugar las evaluaciones de los jugadores, la asistencia, los cobros, los informes de progreso y la comunicación con las familias.",
  },
  {
    pregunta: "¿Quién la usa dentro de la escuela?",
    respuesta:
      "La dirección de la escuela, los entrenadores y las familias. Cada uno entra con su propia cuenta y ve solo lo que le corresponde.",
  },
  {
    pregunta: "¿Cómo se calcula la carta de un jugador?",
    respuesta:
      "El entrenador registra pruebas físicas medidas, notas técnicas y de mentalidad. Con esos datos se calculan las estadísticas y una media de 1 a 99, según las exigencias de su categoría. El jugador se compara consigo mismo, no con otros niños.",
  },
  {
    pregunta: "¿Sirve para llevar las mensualidades de la escuela?",
    respuesta:
      "Sí. Genera las cuotas del mes, registra cada pago con su medio y comprobante, entrega recibos numerados y muestra quién debe y hace cuánto. No procesa pagos en línea ni reemplaza la factura electrónica.",
  },
  {
    pregunta: "¿Hay que instalar algo?",
    respuesta:
      "No. Funciona desde el navegador del celular o del computador.",
  },
  {
    pregunta: "¿Cómo se protegen los datos de los menores?",
    respuesta:
      "Cada escuela accede solo a sus propios datos. La foto de un jugador requiere el consentimiento de su acudiente, nunca es pública y se puede revocar. No hay rankings entre niños de distintas escuelas.",
  },
] as const;

export function PreguntasFrecuentes() {
  return (
    <section id="preguntas" className="px-6 py-20">
      <div className="mx-auto max-w-3xl">
        <div className="mb-10 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-pitch">
            Preguntas frecuentes
          </p>
          <h2 className="mt-2 text-3xl font-black italic uppercase sm:text-4xl">
            Software para escuelas de fútbol, sin vueltas
          </h2>
        </div>

        <div className="space-y-3">
          {PREGUNTAS.map(({ pregunta, respuesta }) => (
            <details
              key={pregunta}
              className="group rounded-xl border border-subtle bg-surface px-5 py-4"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold [&::-webkit-details-marker]:hidden">
                <h3>{pregunta}</h3>
                <ChevronDown
                  aria-hidden
                  className="h-4 w-4 shrink-0 text-pitch transition-transform group-open:rotate-180"
                />
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-muted">{respuesta}</p>
            </details>
          ))}
        </div>

        <p className="mt-6 text-center text-xs text-muted">
          El detalle del tratamiento de datos está en la{" "}
          <Link href="/legal" className="font-semibold text-pitch underline">
            política de datos
          </Link>
          .
        </p>
      </div>
    </section>
  );
}
