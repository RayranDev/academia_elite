"use client";

import { editarUsuarioAction } from "@/actions/gestion.actions";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useEnvioAccion } from "@/components/ui/useEnvioAccion";
import type { UsuarioAdminDTO } from "@/services/admin-usuarios.service";

const input =
  "w-full rounded-lg border border-subtle bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand";

export function UsuarioEditarModal({
  usuario,
  onClose,
}: {
  usuario: UsuarioAdminDTO;
  onClose: (cambio: boolean) => void;
}) {
  // Se envía con `onSubmit` + transición: con `<form action>` React 19 reinicia el DOM
  // al terminar y desmarcaría "Cuenta activa" ante un error (AGENTS.md §5).
  const { enviar, pendiente, exito, error } = useEnvioAccion(
    (fd: FormData) => editarUsuarioAction(undefined, fd),
    {
      // Una reactivación no se cierra sola: hay que decir que falta la contraseña.
      alExito: (data) => {
        if (!data?.reactivada) onClose(true);
      },
    },
  );

  if (exito?.data?.reactivada) {
    return (
      <Modal open onClose={() => onClose(true)} title="Cuenta reactivada">
        <div className="space-y-4">
          <p className="text-sm" role="status">
            La cuenta de {usuario.nombre} quedó activa, pero sin contraseña: la anterior se
            anuló para que ninguna sesión vieja vuelva. Usa «Reiniciar contraseña» en su fila
            para entregarle una temporal.
          </p>
          <Button className="w-full" onClick={() => onClose(true)}>
            Entendido
          </Button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal open onClose={() => onClose(false)} title="Editar usuario">
      <form onSubmit={enviar} className="space-y-3">
        <input type="hidden" name="userId" value={usuario.id} />
        <div>
          <label className="mb-1 block text-xs text-muted">Nombre</label>
          <input name="nombre" defaultValue={usuario.nombre} required className={input} />
        </div>
        <div>
          <label className="mb-1 block text-xs text-muted">Email</label>
          <input name="email" type="email" defaultValue={usuario.email} required className={input} />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="activo"
            defaultChecked={usuario.activo}
            className="accent-[color:var(--brand)]"
          />
          Cuenta activa
        </label>
        <p className="text-xs text-muted">
          Rol: {usuario.rol}
          {usuario.escuelaNombre && <> · {usuario.escuelaNombre}</>}
        </p>
        {error && (
          <p className="text-sm text-alerta" role="alert">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <Button type="submit" className="flex-1" disabled={pendiente}>
            {pendiente ? "Guardando…" : "Guardar cambios"}
          </Button>
          <Button type="button" variant="secondary" onClick={() => onClose(false)}>
            Cancelar
          </Button>
        </div>
      </form>
    </Modal>
  );
}
