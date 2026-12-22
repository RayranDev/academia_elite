"use client";

import { useState } from "react";
import { MensajeAccion } from "@/components/ui/MensajeAccion";
import { VerificarEmailInline } from "@/components/auth/VerificarEmailInline";

/**
 * Cara visible del aviso de correo sin verificar. Es cliente para que la
 * confirmación quede en pantalla: al verificar, el servidor deja de considerar
 * pendiente el correo y, sin este estado, el aviso desaparecería sin decir nada.
 * Se oculta cuando la página ya trae su propio bloque de verificación
 * (`data-verificacion-correo`), para no mostrar dos formularios iguales.
 */
export function BannerVerificarEmail({ verificado }: { verificado: boolean }) {
  const [recienVerificado, setRecienVerificado] = useState(false);

  if (verificado && !recienVerificado) return null;

  return (
    <div className="mb-4 flex flex-col gap-2 rounded-lg border border-info/40 bg-info/10 px-4 py-3 text-sm text-info [body:has([data-verificacion-correo])_&]:hidden">
      {recienVerificado ? (
        <MensajeAccion exito="Correo verificado." reservarAltura={false} />
      ) : (
        <>
          <span>
            Verifica tu correo para asegurar tu cuenta. Pide un código e
            ingrésalo aquí.
          </span>
          <VerificarEmailInline
            pedirClave
            onVerificado={() => setRecienVerificado(true)}
          />
        </>
      )}
    </div>
  );
}
