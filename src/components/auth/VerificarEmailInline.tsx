"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  verificarMiEmailAction,
  reenviarVerificacionAction,
} from "@/actions/recuperacion.actions";

/**
 * Verificación de correo del usuario logueado con CÓDIGO: pide el código a su
 * correo y lo ingresa acá. Reemplaza al enlace de verificación (un código no es
 * clickeable desde un buzón ajeno). Lo usan el aviso suave del panel y la
 * autorización de la foto. Al verificar refresca la página, para que lo que
 * dependía del correo se habilite sin recargar.
 */
export function VerificarEmailInline({
  onVerificado,
}: {
  onVerificado?: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviado, setEnviado] = useState(false);

  function confirmar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const fd = new FormData();
    fd.set("codigo", codigo);
    startTransition(async () => {
      const res = await verificarMiEmailAction(undefined, fd);
      if (res.ok) {
        onVerificado?.();
        router.refresh();
      } else {
        setError(res.error);
      }
    });
  }

  function reenviar() {
    setError(null);
    startTransition(async () => {
      const res = await reenviarVerificacionAction();
      if (res.ok) setEnviado(true);
      else setError(res.error);
    });
  }

  return (
    <form
      onSubmit={confirmar}
      className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center"
    >
      <input
        name="codigo"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        required
        placeholder="Código de 6 dígitos"
        value={codigo}
        onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))}
        className="w-44 rounded-lg border border-subtle bg-surface-2 px-3 py-1.5 text-sm text-foreground outline-none focus:border-pitch"
      />
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-pitch px-3 py-1.5 text-sm font-semibold text-base disabled:opacity-60"
      >
        {pending ? "Verificando…" : "Verificar"}
      </button>
      <button
        type="button"
        onClick={reenviar}
        disabled={pending}
        className="text-xs font-semibold text-pitch underline-offset-2 hover:underline disabled:opacity-60"
      >
        {enviado ? "Reenviar código" : "Enviar código"}
      </button>
      {enviado && !error && (
        <span className="text-xs text-muted" role="status">
          Código enviado. Revisa tu correo y la carpeta de no deseados.
        </span>
      )}
      {error && (
        <span className="text-xs text-alerta" role="alert">
          {error}
        </span>
      )}
    </form>
  );
}
