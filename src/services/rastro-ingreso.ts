import { after } from "next/server";
import { crearAuditGlobal } from "@/repositories/audit.repository";

interface CuentaQueIngresa {
  id: string;
  rol: string;
  escuelaId: string | null;
}

/**
 * Rastro de ingresos en el AuditLog. Los fallos se anotan para toda cuenta
 * existente; los ingresos correctos, solo para quienes administran datos de
 * otros (no para las familias, que taparían todo lo demás).
 *
 * Se escribe después de responder, para que el tiempo del login no delate si la
 * cuenta existe, y un fallo al anotar nunca impide entrar.
 */
export async function anotarIngreso(cuenta: CuentaQueIngresa, correcto: boolean) {
  if (correcto && cuenta.rol === "JUGADOR") return;
  const anotar = async () => {
    try {
      await crearAuditGlobal({
        actorId: cuenta.id,
        actorRol: cuenta.rol,
        accion: correcto ? "INGRESO_CORRECTO" : "INGRESO_FALLIDO",
        entidad: "User",
        entidadId: cuenta.id,
        escuelaId: cuenta.escuelaId,
      });
    } catch (e) {
      console.error("[auditoria] no se anotó el ingreso:", e instanceof Error ? e.message : e);
    }
  };
  try {
    after(anotar);
  } catch {
    // Fuera de una petición (pruebas, scripts): se anota en el momento.
    await anotar();
  }
}
