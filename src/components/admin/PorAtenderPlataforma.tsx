import { PorAtender } from "@/components/panel/PorAtender";
import type { Asunto } from "@/lib/panel-plataforma";
import { plural } from "@/lib/plural";
import { DIAS_META } from "@/lib/primeros-pasos";

const TEXTOS: Record<
  Asunto,
  { titulo: (n: number) => string; detalle: string; accion: string; href: string }
> = {
  LEAD_NUEVO: {
    titulo: (n) => plural(n, "escuela pidió información", "escuelas pidieron información"),
    detalle: "Sin contactar todavía.",
    accion: "Contactar",
    href: "/admin/leads?estado=NUEVO",
  },
  LEAD_PAGO: {
    titulo: (n) => plural(n, "escuela está por pagar", "escuelas están por pagar"),
    detalle: "Confirma el pago y crea la cuenta.",
    accion: "Revisar pago",
    href: "/admin/leads?estado=PENDIENTE_PAGO",
  },
  LEAD_RECONTACTAR: {
    titulo: (n) => plural(n, "lead por recontactar", "leads por recontactar"),
    detalle: "Quedó una conversación por retomar.",
    accion: "Recontactar",
    href: "/admin/leads?estado=RECONTACTAR",
  },
  ESCUELA_TRABADA: {
    titulo: (n) =>
      plural(n, "escuela nueva no terminó de arrancar", "escuelas nuevas no terminaron de arrancar"),
    detalle: `Pasaron los ${DIAS_META} días. Más abajo está el paso que les falta.`,
    accion: "Ver escuelas",
    href: "/admin/escuelas",
  },
};

export function PorAtenderPlataforma({ asuntos }: { asuntos: { asunto: Asunto; cantidad: number }[] }) {
  return (
    <PorAtender
      vacio="Nada pendiente: ningún lead ni escuela nueva espera por ti."
      filas={asuntos.map(({ asunto, cantidad }) => ({
        clave: asunto,
        cantidad,
        ...TEXTOS[asunto],
        titulo: TEXTOS[asunto].titulo(cantidad),
      }))}
    />
  );
}
