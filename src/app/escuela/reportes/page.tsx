import Link from "next/link";
import { notFound } from "next/navigation";
import { NotFoundError } from "@/lib/errors";
import { primerValor, type Parametro } from "@/lib/parametros-url";
import { requireAuthContext } from "@/lib/auth/session";
import {
  carteraPorEdades,
  estadoDeCuenta,
  libroDeCaja,
  mesPedido,
} from "@/services/reportes.service";
import { listarJugadoresParaSelector } from "@/services/gestion-jugadores.service";
import { ComboboxJugador } from "@/components/escuela/ComboboxJugador";
import { LibroDeCaja } from "@/components/reportes/LibroDeCaja";
import { CarteraPorEdades } from "@/components/reportes/CarteraPorEdades";
import { EstadoDeCuenta } from "@/components/reportes/EstadoDeCuenta";
import { SelectorMes } from "@/components/reportes/SelectorMes";
import { BotonImprimir } from "@/components/reportes/BotonImprimir";

export const metadata = { title: "Reportes" };

const VISTAS = [
  { id: "caja", titulo: "Libro de caja" },
  { id: "cartera", titulo: "Cartera por edades" },
  { id: "cuenta", titulo: "Estado de cuenta" },
] as const;

const BOTON =
  "rounded-lg border border-subtle bg-surface-2 px-3 py-2 text-sm font-semibold hover:border-brand print:hidden";

/** Reportes contables de la escuela: lo que se le entrega al contador. */
export default async function ReportesPage({
  searchParams,
}: {
  searchParams: Promise<{ vista?: Parametro; mes?: Parametro; jugadorId?: Parametro }>;
}) {
  const ctx = await requireAuthContext();
  const params = await searchParams;
  const vista = VISTAS.find((v) => v.id === params.vista)?.id ?? "caja";
  const mes = mesPedido(primerValor(params.mes));
  const jugadorId = vista === "cuenta" ? primerValor(params.jugadorId) : undefined;

  const [libro, cartera, jugadores, cuenta] = await Promise.all([
    vista === "caja" ? libroDeCaja(ctx, mes) : null,
    vista === "cartera" ? carteraPorEdades(ctx) : null,
    vista === "cuenta" ? listarJugadoresParaSelector(ctx) : null,
    jugadorId
      ? estadoDeCuenta(ctx, jugadorId).catch((e: unknown) => {
          if (e instanceof NotFoundError) notFound();
          throw e;
        })
      : null,
  ]);

  const descarga = new URLSearchParams({ tipo: vista });
  if (vista === "caja") descarga.set("mes", mes);
  if (jugadorId) descarga.set("jugadorId", jugadorId);
  const hayQueDescargar = vista !== "cuenta" || !!cuenta;
  const titulo = VISTAS.find((v) => v.id === vista)!.titulo;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-display italic uppercase">Reportes</h1>
        {hayQueDescargar && (
          <div className="flex flex-wrap gap-2 print:hidden">
            <a href={`/api/reportes-export?${descarga}`} className={BOTON}>
              Descargar Excel
            </a>
            <BotonImprimir />
          </div>
        )}
      </div>

      <nav className="flex flex-wrap gap-2 print:hidden" aria-label="Elegir reporte">
        {VISTAS.map((v) => (
          <Link
            key={v.id}
            href={`/escuela/reportes?vista=${v.id}`}
            aria-current={vista === v.id ? "page" : undefined}
            className={`rounded-lg border px-3 py-1.5 text-sm font-semibold ${
              vista === v.id
                ? "border-brand bg-brand/10 text-brand"
                : "border-subtle bg-surface-2 hover:border-brand"
            }`}
          >
            {v.titulo}
          </Link>
        ))}
      </nav>

      {/* El título del reporte, para que lo impreso diga qué es. */}
      <h2 className="hidden text-xl font-bold print:block">{titulo}</h2>

      {libro && (
        <>
          <p className="text-sm text-muted">
            Entradas y salidas de <strong>{mes}</strong>, según el día en que se movió el dinero.
          </p>
          <SelectorMes mes={mes} accion="/escuela/reportes" ocultos={{ vista: "caja" }} />
          <LibroDeCaja libro={libro} />
        </>
      )}

      {cartera && (
        <>
          <p className="text-sm text-muted">
            Lo que le deben a la escuela al día de hoy, con la deuda más antigua arriba.
          </p>
          <CarteraPorEdades cartera={cartera} />
        </>
      )}

      {jugadores && (
        <>
          <form
            action="/escuela/reportes"
            method="get"
            className="flex max-w-xl items-end gap-2 print:hidden"
          >
            <input type="hidden" name="vista" value="cuenta" />
            <div className="flex-1">
              <label className="mb-1 block text-xs text-muted" htmlFor="jugador-cuenta">
                Jugador
              </label>
              <ComboboxJugador
                key={jugadorId ?? "ninguno"}
                jugadores={jugadores.map((j) => ({
                  id: j.id,
                  nombre: `${j.apellido}, ${j.nombre}`,
                }))}
                inputId="jugador-cuenta"
              />
            </div>
            <button type="submit" className={BOTON}>
              Ver cuenta
            </button>
          </form>
          {cuenta ? (
            <EstadoDeCuenta cuenta={cuenta} rutaRecibos="/escuela/recibos" />
          ) : (
            <p className="text-sm text-muted">Elige un jugador para ver sus cuotas y recibos.</p>
          )}
        </>
      )}
    </div>
  );
}
