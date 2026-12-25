/**
 * Lo que se ve al instante de tocar una sección, mientras llegan sus datos. Imita la
 * forma común de todas (título, resumen y lista) para que al llegar nada salte.
 *
 * La usa el `loading.tsx` de cada grupo `(secciones)`. Las páginas de detalle van fuera
 * de ese grupo: con una pantalla de carga, un recurso ajeno o inexistente respondería
 * 200 en vez de 404 (la respuesta ya empezó a enviarse).
 */
export function EsqueletoPanel() {
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">Cargando…</span>
      <div aria-hidden className="space-y-6 motion-safe:animate-pulse">
        <div className="space-y-2">
          <div className="h-8 w-48 rounded-lg bg-subtle" />
          <div className="h-4 w-64 max-w-full rounded bg-subtle" />
        </div>
        <div className="h-36 rounded-2xl border border-subtle bg-surface" />
        <div className="divide-y divide-subtle rounded-2xl border border-subtle bg-surface">
          {[0, 1, 2, 3].map((fila) => (
            <div key={fila} className="flex items-center gap-3 p-4">
              <div className="h-10 w-10 shrink-0 rounded-full bg-surface-2" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-1/2 rounded bg-surface-2" />
                <div className="h-3 w-1/3 rounded bg-surface-2" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
