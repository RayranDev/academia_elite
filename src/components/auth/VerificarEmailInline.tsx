"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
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
 *
 * Con `pedirClave` (cuentas de familia) el mismo paso crea una contraseña nueva:
 * el servidor cierra todas las sesiones y la acción lleva a iniciar sesión de nuevo.
 */
export function VerificarEmailInline({
  onVerificado,
  pedirClave = false,
}: {
  onVerificado?: () => void;
  pedirClave?: boolean;
}) {
  const router = useRouter();
  const idBase = useId();
  const [pending, startTransition] = useTransition();
  const [codigo, setCodigo] = useState("");
  const [password, setPassword] = useState("");
  const [confirmacion, setConfirmacion] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviado, setEnviado] = useState(false);

  function confirmar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (pedirClave && password !== confirmacion) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    const fd = new FormData();
    fd.set("codigo", codigo);
    if (pedirClave) {
      fd.set("password", password);
      fd.set("confirmacion", confirmacion);
    }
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
      {pedirClave && (
        <p className="w-full text-xs text-muted">
          Al verificar tu correo creas una contraseña nueva, para que solo tú
          puedas entrar a esta cuenta; cerraremos las sesiones abiertas.
        </p>
      )}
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
      {pedirClave && (
        <>
          <label htmlFor={`${idBase}-password`} className="sr-only">
            Contraseña nueva
          </label>
          <input
            id={`${idBase}-password`}
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            placeholder="Contraseña nueva (mín. 8)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-52 rounded-lg border border-subtle bg-surface-2 px-3 py-1.5 text-sm text-foreground outline-none focus:border-pitch"
          />
          <label htmlFor={`${idBase}-confirmacion`} className="sr-only">
            Repite la contraseña nueva
          </label>
          <input
            id={`${idBase}-confirmacion`}
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            placeholder="Repite la contraseña"
            value={confirmacion}
            onChange={(e) => setConfirmacion(e.target.value)}
            className="w-52 rounded-lg border border-subtle bg-surface-2 px-3 py-1.5 text-sm text-foreground outline-none focus:border-pitch"
          />
        </>
      )}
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
