/**
 * Huella de lo que un formulario de ficha médica tenía a la vista al abrirse.
 * Viaja con el envío: si al guardar ya no coincide, otra persona cambió la ficha
 * entretanto y se pide abrirla de nuevo, en vez de pisar lo suyo con valores
 * viejos. Los mismos valores son la condición de la escritura, así que tampoco se
 * cuela un cambio entre la lectura y el guardado.
 */
import { createHash } from "node:crypto";
import { saludAutorizada, type ConAutorizacionDeSalud } from "@/lib/salud-autorizacion";

export interface FichaEditable extends ConAutorizacionDeSalud {
  tipoDocumento: string | null;
  numeroDocumento: string | null;
  autorizaTraslado: boolean;
  eps: string | null;
  rh: string | null;
  alergias: string | null;
  condicionesMedicas: string | null;
  aptoMedicoVence: Date | null;
  contactoEmergenciaNombre: string | null;
  contactoEmergenciaTelefono: string | null;
  contactoEmergenciaParentesco: string | null;
}

export type QuienEdita = "escuela" | "familia";

/**
 * Los campos que ese formulario puede escribir. Sin autorización no entra ningún
 * dato de salud: tampoco a través de la huella.
 */
export function valoresEditables(j: FichaEditable, quien: QuienEdita) {
  return {
    contactoEmergenciaNombre: j.contactoEmergenciaNombre,
    contactoEmergenciaTelefono: j.contactoEmergenciaTelefono,
    contactoEmergenciaParentesco: j.contactoEmergenciaParentesco,
    ...(quien === "escuela"
      ? {
          tipoDocumento: j.tipoDocumento,
          numeroDocumento: j.numeroDocumento,
          autorizaTraslado: j.autorizaTraslado,
        }
      : {}),
    ...(saludAutorizada(j)
      ? {
          eps: j.eps,
          rh: j.rh,
          alergias: j.alergias,
          condicionesMedicas: j.condicionesMedicas,
          aptoMedicoVence: j.aptoMedicoVence,
        }
      : {}),
  };
}

export function huellaDeFicha(j: FichaEditable, quien: QuienEdita): string {
  return createHash("sha256")
    .update(JSON.stringify([saludAutorizada(j), valoresEditables(j, quien)]))
    .digest("base64url");
}
