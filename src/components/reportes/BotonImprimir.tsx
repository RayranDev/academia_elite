"use client";

/** Imprime la página; desde el mismo diálogo se guarda como PDF. */
export function BotonImprimir() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded-lg border border-subtle bg-surface-2 px-3 py-2 text-sm font-semibold hover:border-brand print:hidden"
    >
      Imprimir o guardar PDF
    </button>
  );
}
