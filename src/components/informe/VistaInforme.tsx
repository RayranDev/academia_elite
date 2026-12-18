import { BotonImprimir } from "@/components/reportes/BotonImprimir";
import { InformeProgreso } from "@/components/informe/InformeProgreso";
import type { InformeDTO } from "@/services/informe.service";

const input =
  "rounded-lg border border-subtle bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand";

/** Elegir las fechas, imprimir y leer el informe: igual para los tres roles. */
export function VistaInforme({
  informe,
  accion,
  ocultos = {},
  children,
}: {
  informe: InformeDTO;
  /** Ruta a la que envía el formulario de fechas. */
  accion: string;
  ocultos?: Record<string, string>;
  /** Controles propios del rol, debajo de las fechas. No se imprimen. */
  children?: React.ReactNode;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2 print:hidden">
        <form action={accion} method="get" className="flex flex-wrap items-end gap-2">
          {Object.entries(ocultos).map(([nombre, valor]) => (
            <input key={nombre} type="hidden" name={nombre} value={valor} />
          ))}
          <label className="text-xs text-muted">
            Desde
            <input
              key={informe.desde}
              type="date"
              name="desde"
              defaultValue={informe.desde}
              className={`mt-1 block ${input}`}
            />
          </label>
          <label className="text-xs text-muted">
            Hasta
            <input
              key={informe.hasta}
              type="date"
              name="hasta"
              defaultValue={informe.hasta}
              className={`mt-1 block ${input}`}
            />
          </label>
          <button type="submit" className={`${input} font-semibold hover:border-brand`}>
            Ver informe
          </button>
        </form>
        <BotonImprimir />
      </div>
      {children && <div className="print:hidden">{children}</div>}
      <InformeProgreso informe={informe} />
    </div>
  );
}
