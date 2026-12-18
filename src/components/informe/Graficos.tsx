import { diaAFormatoLatino } from "@/lib/fecha-calendario";
import { textoCambio, textoMedida, type Comparacion } from "@/lib/informe-progreso";
import { dominioMedia, escalar, poligonoRadar, puntoRadar } from "@/lib/informe-graficos";

/*
 * Gráficos del informe: SVG generado en el servidor, sin librerías, para que
 * salgan iguales en pantalla y en papel. Un solo color para "ahora" y gris para
 * "antes"; los números van escritos, así el color nunca es el único dato.
 */

/** Radar de la carta: la forma de antes (línea gris) contra la de ahora. */
export function Radar({ filas }: { filas: Comparacion[] }) {
  const centro = { x: 170, y: 132 };
  const radio = 88;
  const n = filas.length;
  const conAntes = filas.every((f) => f.antes !== null);
  const descripcion = filas
    .map((f) => `${f.etiqueta} ${f.ahora}${f.antes === null ? "" : `, antes ${f.antes}`}`)
    .join("; ");

  return (
    <svg viewBox="0 0 340 264" className="mx-auto w-full max-w-sm print:max-w-[22rem]" role="img" aria-label={descripcion}>
      {[33, 66, 99].map((aro) => (
        <polygon
          key={aro}
          points={poligonoRadar(Array(n).fill(aro), 99, radio, centro)}
          className="fill-none stroke-subtle"
          strokeWidth={1}
        />
      ))}
      {filas.map((f, i) => {
        const punta = puntoRadar(i, n, radio, centro);
        return (
          <line
            key={f.etiqueta}
            x1={centro.x}
            y1={centro.y}
            x2={punta.x}
            y2={punta.y}
            className="stroke-subtle"
            strokeWidth={1}
          />
        );
      })}
      {conAntes && (
        <polygon
          points={poligonoRadar(filas.map((f) => f.antes!), 99, radio, centro)}
          className="fill-none stroke-muted"
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
      )}
      <polygon
        points={poligonoRadar(filas.map((f) => f.ahora), 99, radio, centro)}
        className="fill-pitch/15 stroke-pitch"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      {filas.map((f, i) => {
        const punto = puntoRadar(i, n, escalar(f.ahora, 0, 99, 0, radio), centro);
        const rotulo = puntoRadar(i, n, radio + 24, centro);
        const ancla =
          Math.abs(rotulo.x - centro.x) < 10 ? "middle" : rotulo.x > centro.x ? "start" : "end";
        return (
          <g key={f.etiqueta}>
            <circle cx={punto.x} cy={punto.y} r={4} className="fill-pitch stroke-surface" strokeWidth={2} />
            <text x={rotulo.x} y={rotulo.y - 3} textAnchor={ancla} className="fill-muted text-[11px]">
              {f.etiqueta}
            </text>
            <text x={rotulo.x} y={rotulo.y + 11} textAnchor={ancla} className="fill-foreground text-[13px] font-bold">
              {f.ahora}
              {f.cambio !== null && f.cambio !== 0 && (
                <tspan className={f.mejoro ? "fill-pitch text-[11px]" : "fill-muted text-[11px]"}>
                  {" "}
                  {textoCambio(f.cambio)}
                </tspan>
              )}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** La media en cada evaluación. Los puntos llenos son los del período. */
export function CurvaMedia(props: { puntos: { dia: string; ovr: number }[]; desde: string }) {
  // Dos dibujos: el ancho achicado al celular deja los números ilegibles.
  return (
    <>
      <div className="sm:hidden print:hidden">
        <Curva {...props} ancho={340} />
      </div>
      <div className="hidden sm:block print:block">
        <Curva {...props} ancho={640} />
      </div>
    </>
  );
}

function Curva({
  puntos,
  desde,
  ancho,
}: {
  puntos: { dia: string; ovr: number }[];
  desde: string;
  ancho: number;
}) {
  const { min, max } = dominioMedia(puntos.map((p) => p.ovr));
  const x = (i: number) => escalar(i, 0, puntos.length - 1, 48, ancho - 36);
  const y = (v: number) => escalar(v, min, max, 96, 22);
  // Con poco ancho, el día y el mes; y si no entran todos, solo las puntas.
  const angosto = ancho < 500;
  const fecha = (dia: string, i: number) => {
    if (!angosto) return diaAFormatoLatino(dia);
    const sinLugar = puntos.length > 5 && i > 0 && i < puntos.length - 1;
    return sinLugar ? "" : diaAFormatoLatino(dia).slice(0, 5);
  };
  const linea = puntos.map((p, i) => `${x(i)},${y(p.ovr)}`).join(" ");
  const descripcion = puntos
    .map((p) => `${diaAFormatoLatino(p.dia)}: ${p.ovr}`)
    .join("; ");

  return (
    <svg viewBox={`0 0 ${ancho} 122`} className="w-full" role="img" aria-label={`Media: ${descripcion}`}>
      {[min, (min + max) / 2, max].map((v) => (
        <g key={v}>
          <line x1={32} x2={ancho - 12} y1={y(v)} y2={y(v)} className="stroke-subtle" strokeWidth={1} />
          <text x={26} y={y(v) + 4} textAnchor="end" className="fill-muted text-[11px]">
            {Math.round(v)}
          </text>
        </g>
      ))}
      <polygon points={`${x(0)},96 ${linea} ${x(puntos.length - 1)},96`} className="fill-pitch/10" />
      <polyline points={linea} className="fill-none stroke-pitch" strokeWidth={2} strokeLinejoin="round" />
      {puntos.map((p, i) => (
        <g key={p.dia}>
          <circle
            cx={x(i)}
            cy={y(p.ovr)}
            r={5}
            className={p.dia >= desde ? "fill-pitch stroke-surface" : "fill-surface stroke-pitch"}
            strokeWidth={2}
          />
          <text x={x(i)} y={y(p.ovr) - 10} textAnchor="middle" className="fill-foreground text-[13px] font-bold">
            {p.ovr}
          </text>
          <text x={x(i)} y={116} textAnchor="middle" className="fill-muted text-[10px]">
            {fecha(p.dia, i)}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** Antes → ahora en una escala de 1 a 10, una fila por aspecto. */
export function Puntos({ filas }: { filas: Comparacion[] }) {
  const x = (v: number) => `${escalar(v, 1, 10, 0, 100)}%`;

  return (
    <ul className="space-y-1.5">
      {filas.map((f) => (
        <li key={f.etiqueta} className="grid grid-cols-[1fr_auto] items-center gap-x-3 text-sm sm:grid-cols-[8.5rem_1fr_5.5rem] print:grid-cols-[8.5rem_1fr_5.5rem]">
          <span>{f.etiqueta}</span>
          <svg
            className="order-last col-span-2 h-4 w-full overflow-visible sm:order-none sm:col-span-1 print:order-none print:col-span-1"
            aria-hidden
          >
            <line x1="0" x2="100%" y1="8" y2="8" className="stroke-subtle" strokeWidth={2} />
            {f.antes !== null && (
              <>
                <line
                  x1={x(f.antes)}
                  x2={x(f.ahora)}
                  y1="8"
                  y2="8"
                  className={f.mejoro ? "stroke-pitch" : "stroke-muted"}
                  strokeWidth={4}
                />
                <circle cx={x(f.antes)} cy="8" r={4.5} className="fill-surface stroke-muted" strokeWidth={2} />
              </>
            )}
            <circle cx={x(f.ahora)} cy="8" r={5.5} className="fill-pitch stroke-surface" strokeWidth={2} />
          </svg>
          <span className="whitespace-nowrap text-right tabular">
            {f.antes !== null && <span className="text-muted">{textoMedida(f.antes)} → </span>}
            <span className="font-bold">{textoMedida(f.ahora)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Ficha de una prueba física, con su historia. En el dibujo, arriba es mejor. */
export function FichaPrueba({
  fila,
}: {
  fila: Comparacion & { unidad: string; serie: number[]; menorEsMejor: boolean };
}) {
  const { serie, menorEsMejor, cambio } = fila;
  const min = Math.min(...serie);
  const max = Math.max(...serie);
  const x = (i: number) => escalar(i, 0, serie.length - 1, 6, 134);
  const y = (v: number) =>
    menorEsMejor ? escalar(v, min, max, 6, 30) : escalar(v, min, max, 30, 6);
  const delta =
    cambio === null
      ? "Primera medida"
      : cambio === 0
        ? "Igual que antes"
        : `${fila.mejoro ? "▲ Mejoró" : "▼ Bajó"} ${textoMedida(Math.abs(cambio))}`;

  return (
    <div className="rounded-lg border border-subtle p-3 break-inside-avoid print:p-2">
      <p className="text-xs text-muted">{fila.etiqueta}</p>
      <p className="text-2xl font-black">
        {textoMedida(fila.ahora)} <span className="text-xs font-normal text-muted">{fila.unidad}</span>
      </p>
      <p className={fila.mejoro ? "text-xs font-semibold text-pitch" : "text-xs text-muted"}>{delta}</p>
      {/* Con dos puntos la línea no dice más que el número. */}
      {serie.length > 2 && (
        <svg viewBox="0 0 140 36" className="mt-1 w-full" aria-hidden>
          <polyline
            points={serie.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
            className="fill-none stroke-muted"
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <circle cx={x(serie.length - 1)} cy={y(serie[serie.length - 1])} r={4} className="fill-pitch" />
        </svg>
      )}
    </div>
  );
}

/** Cuánto de un total: asistencia u objetivo. */
export function Barra({
  etiqueta,
  valor,
  total,
  detalle,
}: {
  etiqueta: React.ReactNode;
  valor: number;
  total: number;
  detalle: string;
}) {
  return (
    <div className="space-y-1 text-sm">
      <div className="flex items-baseline justify-between gap-2">
        <span>{etiqueta}</span>
        <span className="whitespace-nowrap font-semibold tabular">{detalle}</span>
      </div>
      <svg className="h-2 w-full" aria-hidden>
        <rect width="100%" height="100%" rx={4} className="fill-subtle" />
        <rect width={`${escalar(valor, 0, total, 0, 100)}%`} height="100%" rx={4} className="fill-pitch" />
      </svg>
    </div>
  );
}
