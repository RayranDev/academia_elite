import { PorAtender } from "@/components/panel/PorAtender";
import { formatearMonto } from "@/lib/cobranza";
import type { AsuntoEscuela } from "@/lib/panel-escuela";
import { plural } from "@/lib/plural";

interface Texto {
  titulo: (n: number) => string;
  detalle: string;
  accion: string;
  href: string;
}

const TEXTOS: Record<AsuntoEscuela, Texto> = {
  PAGO_POR_REVISAR: {
    titulo: (n) => plural(n, "pago por revisar", "pagos por revisar"),
    detalle: "Lo que reportan las familias espera tu aprobación.",
    accion: "Revisar pagos",
    href: "/escuela/pagos?estado=REPORTADO#bandeja",
  },
  VINCULO_POR_CONFIRMAR: {
    titulo: (n) =>
      plural(n, "vínculo de familia por confirmar", "vínculos de familia por confirmar"),
    detalle: "Hasta que confirmes, la familia no ve nada del jugador.",
    accion: "Confirmar",
    href: "/escuela/jugadores",
  },
  SOLICITUD_SIN_APROBAR: {
    titulo: (n) =>
      plural(n, "jugador espera entrar a la plantilla", "jugadores esperan entrar a la plantilla"),
    detalle: "La aprobación la hace el entrenador de su categoría, en Solicitudes.",
    accion: "Ver quiénes",
    href: "/escuela/jugadores?estado=PENDIENTE",
  },
  CUOTAS_SIN_GENERAR: {
    titulo: () => "mes sin cuotas generadas",
    detalle: "El mes pasado sí hubo. Genera las de este mes para poder cobrarlas.",
    accion: "Generar cuotas",
    href: "/escuela/membresias",
  },
  EN_MORA: {
    titulo: (n) => plural(n, "jugador en mora", "jugadores en mora"),
    detalle: "Tienen cuotas de meses anteriores sin pagar.",
    accion: "Ver morosos",
    href: "/escuela/morosos",
  },
  SIN_CARTA: {
    titulo: (n) => plural(n, "jugador sin carta", "jugadores sin carta"),
    detalle: "La carta nace con la primera evaluación, que hace el entrenador.",
    accion: "Ver quiénes",
    href: "/escuela/jugadores?estado=ACTIVO&evaluacion=SIN_EVALUAR",
  },
  EVALUACION_VENCIDA: {
    titulo: (n) => plural(n, "evaluación vencida", "evaluaciones vencidas"),
    detalle: "La carta quedó vieja: toca volver a evaluar.",
    accion: "Ver quiénes",
    href: "/escuela/jugadores?estado=ACTIVO&evaluacion=VENCIDA",
  },
  APTO_VENCIDO: {
    titulo: (n) => plural(n, "apto médico vencido", "aptos médicos vencidos"),
    detalle: "Es un dato de salud: se revisa en la ficha de cada jugador.",
    accion: "Ir a jugadores",
    href: "/escuela/jugadores?estado=ACTIVO",
  },
};

/** Lo primero del inicio de la escuela: qué espera una acción de la dirección. */
export function PorAtenderEscuela({
  asuntos,
  montoEnMora,
}: {
  asuntos: { asunto: AsuntoEscuela; cantidad: number }[];
  montoEnMora: number;
}) {
  return (
    <PorAtender
      vacio="Nada pendiente: ningún pago, familia ni evaluación espera."
      filas={asuntos.map(({ asunto, cantidad }) => {
        const { titulo, detalle, accion, href } = TEXTOS[asunto];
        return {
          clave: asunto,
          cantidad,
          titulo: titulo(cantidad),
          detalle:
            asunto === "EN_MORA" && montoEnMora > 0
              ? `Deben ${formatearMonto(montoEnMora)} de meses anteriores.`
              : detalle,
          accion,
          href,
        };
      })}
    />
  );
}
