import type { EstadoLead } from "@/types";

/** Lo que decide el inicio del súper admin (PURO): qué espera una acción suya. */

export type Asunto = "LEAD_NUEVO" | "LEAD_PAGO" | "LEAD_RECONTACTAR" | "ESCUELA_TRABADA";

/** Lo que espera una acción del súper admin, de lo más a lo menos urgente. Sin ceros. */
export function asuntosPorAtender(
  leads: Partial<Record<EstadoLead, number>>,
  escuelasTrabadas: number,
): { asunto: Asunto; cantidad: number }[] {
  const todos: { asunto: Asunto; cantidad: number }[] = [
    { asunto: "LEAD_NUEVO", cantidad: leads.NUEVO ?? 0 },
    { asunto: "LEAD_PAGO", cantidad: leads.PENDIENTE_PAGO ?? 0 },
    { asunto: "LEAD_RECONTACTAR", cantidad: leads.RECONTACTAR ?? 0 },
    { asunto: "ESCUELA_TRABADA", cantidad: escuelasTrabadas },
  ];
  return todos.filter((a) => a.cantidad > 0);
}
