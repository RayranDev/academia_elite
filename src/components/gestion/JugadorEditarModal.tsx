"use client";

import { editarJugadorAction } from "@/actions/gestion.actions";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useEnvioAccion } from "@/components/ui/useEnvioAccion";
import {
  POSICIONES,
  GENEROS,
  ETIQUETA_GENERO,
  PIES_HABILES,
  ETIQUETA_PIE_HABIL,
} from "@/types";
import type { JugadorGestionDTO } from "@/services/gestion-jugadores.service";

const input =
  "w-full rounded-lg border border-subtle bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand";

export function JugadorEditarModal({
  jugador,
  categorias,
  onClose,
}: {
  jugador: JugadorGestionDTO;
  categorias: { id: string; nombre: string }[];
  onClose: (cambio: boolean) => void;
}) {
  // Se envía con `onSubmit` + transición: con `<form action>` React 19 reinicia el DOM
  // al terminar y borraría lo editado ante un error (AGENTS.md §5).
  const { enviar, pendiente, error } = useEnvioAccion(
    (fd: FormData) => editarJugadorAction(undefined, fd),
    { alExito: () => onClose(true) },
  );

  return (
    <Modal open onClose={() => onClose(false)} title="Editar jugador">
      <form onSubmit={enviar} className="space-y-3">
        <input type="hidden" name="jugadorId" value={jugador.id} />
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs text-muted">Nombre</label>
            <input name="nombre" defaultValue={jugador.nombre} required className={input} />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted">Apellido</label>
            <input name="apellido" defaultValue={jugador.apellido} required className={input} />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs text-muted">Fecha de nacimiento</label>
          <input
            name="fechaNacimiento"
            type="date"
            defaultValue={jugador.fechaNacimiento.slice(0, 10)}
            required
            className={input}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs text-muted">Posición</label>
            <select name="posicion" defaultValue={jugador.posicion} className={input}>
              {POSICIONES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted">Dorsal (opcional)</label>
            <input
              name="dorsal"
              type="number"
              inputMode="numeric"
              min={1}
              max={100}
              step={1}
              defaultValue={jugador.dorsal ?? ""}
              className={input}
            />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs text-muted">Género (opcional)</label>
          {/* "Sin especificar" también se puede volver a elegir: rectificar
              incluye retirar el dato (HABEAS-DATA.md §8). */}
          <select name="genero" defaultValue={jugador.genero ?? ""} className={input}>
            <option value="">Sin especificar</option>
            {GENEROS.map((g) => (
              <option key={g} value={g}>
                {ETIQUETA_GENERO[g]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs text-muted" htmlFor="pieHabil">
            Pie hábil (opcional)
          </label>
          <select
            id="pieHabil"
            name="pieHabil"
            defaultValue={jugador.pieHabil ?? ""}
            className={input}
          >
            <option value="">Sin especificar</option>
            {PIES_HABILES.map((p) => (
              <option key={p} value={p}>
                {ETIQUETA_PIE_HABIL[p]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs text-muted">Categoría</label>
          <select name="categoriaId" defaultValue={jugador.categoriaId} className={input}>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </div>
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
