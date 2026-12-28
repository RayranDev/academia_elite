/**
 * Un `Decimal` de Prisma nunca sale hacia la UI (AGENTS.md §4: DTOs planos). La
 * ausencia se decide sobre el valor original: un monto de 0 es legítimo.
 */
export function aNumero(valor: { toString(): string } | null): number | null {
  return valor == null ? null : Number(valor.toString());
}
