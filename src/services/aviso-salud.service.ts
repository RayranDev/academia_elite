/**
 * Aviso dentro de la app cuando la familia cambia la ficha médica o retira la
 * autorización de salud: a la dirección de la escuela y a los entrenadores de la
 * categoría del jugador. El texto nunca lleva datos de salud: dice que hay que
 * revisar la ficha, donde cada rol ve solo lo que le corresponde.
 *
 * Solo arma las filas: se guardan en la misma transacción que el cambio, así un
 * aviso no se pierde si la escritura falla y se reintenta.
 */
import type { NotificacionData } from "@/repositories/notificacion.repository";
import { listarPersonalDeJugador } from "@/repositories/user.repository";
import { armarNotificaciones } from "@/services/notificacion.service";

export type CambioDeSalud = "FICHA_ACTUALIZADA" | "AUTORIZACION_RETIRADA";

const TEXTOS: Record<CambioDeSalud, { titulo: string; cuerpo: (nombre: string) => string }> = {
  FICHA_ACTUALIZADA: {
    titulo: "La familia actualizó la ficha médica",
    cuerpo: (nombre) => `Revisa la ficha de ${nombre} antes de la próxima actividad.`,
  },
  AUTORIZACION_RETIRADA: {
    titulo: "La familia retiró la autorización de datos de salud",
    cuerpo: (nombre) => `Los datos de salud de ${nombre} ya no se muestran.`,
  },
};

export async function prepararAvisoDeSalud(
  jugador: {
    id: string;
    escuelaId: string;
    categoriaId: string;
    nombre: string;
    apellido: string;
  },
  cambio: CambioDeSalud,
): Promise<NotificacionData[]> {
  const personal = await listarPersonalDeJugador(jugador.escuelaId, jugador.categoriaId);
  const { titulo, cuerpo } = TEXTOS[cambio];
  const destinos = {
    ESCUELA_ADMIN: `/escuela/jugadores?q=${encodeURIComponent(jugador.apellido)}`,
    DT: `/dt/jugadores/${jugador.id}`,
  };
  return Object.entries(destinos).flatMap(([rol, url]) =>
    armarNotificaciones(
      personal.filter((p) => p.rol === rol).map((p) => p.id),
      {
        tipo: "SISTEMA",
        titulo,
        cuerpo: cuerpo(`${jugador.nombre} ${jugador.apellido}`),
        url,
      },
    ),
  );
}
