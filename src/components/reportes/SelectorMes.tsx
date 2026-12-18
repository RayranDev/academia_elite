/** Elegir el mes a mirar: un form GET nativo, funciona sin JavaScript. */
export function SelectorMes({
  mes,
  accion,
  ocultos = {},
}: {
  mes: string;
  accion: string;
  /** Otros parámetros de la URL que hay que conservar. */
  ocultos?: Record<string, string>;
}) {
  return (
    <form action={accion} method="get" className="flex items-end gap-2 print:hidden">
      {Object.entries(ocultos).map(([nombre, valor]) => (
        <input key={nombre} type="hidden" name={nombre} value={valor} />
      ))}
      <div>
        <label className="mb-1 block text-xs text-muted" htmlFor="mes-reporte">
          Mes
        </label>
        <input
          key={mes}
          id="mes-reporte"
          name="mes"
          type="month"
          required
          defaultValue={mes}
          className="rounded-lg border border-subtle bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand"
        />
      </div>
      <button
        type="submit"
        className="rounded-lg border border-subtle bg-surface-2 px-3 py-2 text-sm font-semibold hover:border-brand"
      >
        Ver mes
      </button>
    </form>
  );
}
