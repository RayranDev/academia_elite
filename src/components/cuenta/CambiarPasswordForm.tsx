"use client";

import { cambiarMiPasswordAction } from "@/actions/gestion.actions";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useEnvioAccion } from "@/components/ui/useEnvioAccion";

const input =
  "w-full rounded-lg border border-subtle bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand";

/** Cambio de contraseña propio (G10). Mismo formulario para todos los roles. */
export function CambiarPasswordForm({
  temporal = false,
}: {
  /** En el primer ingreso, lo que se tiene es la contraseña temporal. */
  temporal?: boolean;
}) {
  // Al guardar con éxito la action cierra la sesión y redirige a /login: acá solo
  // queda el caso de error. Se envía con `onSubmit` + transición: con `<form action>`
  // React 19 borraría las contraseñas escritas ante un error (AGENTS.md §5).
  const { enviar, pendiente, error } = useEnvioAccion((fd: FormData) =>
    cambiarMiPasswordAction(undefined, fd),
  );

  return (
    <Card className="max-w-md">
      <h2 className="mb-1 text-lg font-bold">Cambiar contraseña</h2>
      <p className="mb-4 text-sm text-muted">
        Mínimo 8 caracteres. Evita contraseñas comunes.
      </p>
      <form onSubmit={enviar} className="space-y-3">
        <div>
          <label className="mb-1 block text-xs text-muted">
            {temporal ? "Contraseña temporal" : "Contraseña actual"}
          </label>
          <input name="actual" type="password" required autoComplete="current-password" className={input} />
        </div>
        <div>
          <label className="mb-1 block text-xs text-muted">Nueva contraseña</label>
          <input name="nueva" type="password" required minLength={8} autoComplete="new-password" className={input} />
        </div>
        <div>
          <label className="mb-1 block text-xs text-muted">Confirmar nueva contraseña</label>
          <input name="confirmacion" type="password" required minLength={8} autoComplete="new-password" className={input} />
        </div>
        {error && (
          <p className="text-sm text-alerta" role="alert">{error}</p>
        )}
        <p className="text-xs text-muted">
          Al guardar cerraremos tu sesión en todos tus dispositivos y tendrás que
          iniciar sesión con la contraseña nueva.
        </p>
        <Button type="submit" disabled={pendiente}>
          {pendiente ? "Guardando…" : "Cambiar contraseña"}
        </Button>
      </form>
    </Card>
  );
}
