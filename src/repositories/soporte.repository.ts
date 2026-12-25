import { cache } from "react";
import { db } from "@/lib/db";
import { inicioMinimoSoporte } from "@/lib/soporte";

// Repositorio de sesiones de soporte (Capa 4, ROL-SUPER-ADMIN.md M2). Estas
// sesiones pertenecen al SUPER_ADMIN (se consultan por superAdminId o por id de
// sesión), no a una escuela: no son datos operativos de un tenant.

/**
 * Sin finalizar y dentro de su duración. Una sesión vencida queda con
 * `finalizadaEn` en null: nadie la cerró, y ponerle una fecha posterior diría
 * que el acceso duró más de lo que duró.
 */
function vigente(superAdminId: string) {
  return { superAdminId, finalizadaEn: null, iniciadaEn: { gt: inicioMinimoSoporte() } };
}

/** Sesión de soporte vigente del súper admin, si existe (una lectura por render). */
export const sesionActivaDe = cache((superAdminId: string) =>
  db.soporteSesion.findFirst({
    where: vigente(superAdminId),
    orderBy: { iniciadaEn: "desc" },
  }),
);

/** Cierra cualquier sesión abierta del súper admin (idempotente). */
export function cerrarSesionesAbiertas(superAdminId: string) {
  return db.soporteSesion.updateMany({
    where: vigente(superAdminId),
    data: { finalizadaEn: new Date() },
  });
}

/** Crea una sesión de soporte, siempre en solo-lectura (valor por defecto del modelo). */
export function crearSesion(data: {
  superAdminId: string;
  escuelaId: string;
  motivo: string;
}) {
  return db.soporteSesion.create({ data });
}

/** Finaliza una sesión activa (idempotente: solo si sigue abierta). */
export function finalizarSesion(id: string, superAdminId: string) {
  return db.soporteSesion.updateMany({
    where: { id, ...vigente(superAdminId) },
    data: { finalizadaEn: new Date() },
  });
}

/** Habilita la escritura en una sesión activa (de solo-lectura a escritura). */
export function habilitarEscritura(id: string, superAdminId: string) {
  return db.soporteSesion.updateMany({
    where: { id, ...vigente(superAdminId) },
    data: { soloLectura: false },
  });
}
