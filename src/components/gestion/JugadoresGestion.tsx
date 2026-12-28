"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, Users, X } from "lucide-react";
import { ETIQUETA_GENERO, ETIQUETA_PIE_HABIL } from "@/types";
import { Badge } from "@/components/ui/Badge";
import { FechaLocal } from "@/components/ui/FechaLocal";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { MensajeAccion } from "@/components/ui/MensajeAccion";
import { JugadorEditarModal } from "@/components/gestion/JugadorEditarModal";
import { JugadorEstadoModal } from "@/components/gestion/JugadorEstadoModal";
import { JugadorBloqueoModal } from "@/components/gestion/JugadorBloqueoModal";
import { JugadorEliminarModal } from "@/components/gestion/JugadorEliminarModal";
import { FichaMedicaModal } from "@/components/gestion/FichaMedicaModal";
import { FichaFisicaModal } from "@/components/gestion/FichaFisicaModal";
import { HistorialSaludEliminarModal } from "@/components/gestion/HistorialSaludEliminarModal";
import { ReiniciarClaveButton } from "@/components/gestion/ReiniciarClaveButton";
import { Paginacion } from "@/components/ui/Paginacion";
import {
  reiniciarClaveFamiliaAction,
  restaurarJugadorAction,
} from "@/actions/gestion.actions";
import type { PaginatedJugadoresDTO, JugadorGestionDTO } from "@/services/gestion-jugadores.service";
import { formatearMonto } from "@/lib/cobranza";

type Accion = "editar" | "estado" | "bloqueo" | "eliminar" | "ficha" | "fisico" | "borrar-salud";

const TONO_ESTADO: Record<string, "pitch" | "neutral" | "alerta" | "info"> = {
  ACTIVO: "pitch",
  PENDIENTE: "info",
  INACTIVO: "neutral",
  ELIMINADO: "alerta",
};

const input =
  "rounded-lg border border-subtle bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand";

export function JugadoresGestion({
  res,
  categorias,
  esSuperAdmin,
}: {
  res: PaginatedJugadoresDTO;
  categorias: { id: string; nombre: string }[];
  esSuperAdmin: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [q, setQ] = useState(searchParams.get("q") ?? "");
  const [categoriaId, setCategoriaId] = useState(searchParams.get("categoriaId") ?? "");
  const [estado, setEstado] = useState(searchParams.get("estado") ?? "");
  const [modal, setModal] = useState<{ accion: Accion; jugador: JugadorGestionDTO } | null>(null);
  const [pending, startTransition] = useTransition();
  const [restauracion, setRestauracion] = useState<{
    jugadorId: string;
    exito?: string;
    error?: string;
  } | null>(null);

  // Sincronizar estados locales si la URL cambia (por ejemplo al borrar filtros)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setQ(searchParams.get("q") ?? "");
    setCategoriaId(searchParams.get("categoriaId") ?? "");
    setEstado(searchParams.get("estado") ?? "");
  }, [searchParams]);

  // Debounce para búsqueda por texto. Depende de `searchParams` para leer el
  // resto de los filtros vigentes, pero SOLO debe navegar cuando `q` cambió de
  // verdad: si no, cualquier otro cambio de searchParams (ej. click en
  // "página 2" de Paginacion) reprograma este timer y, a los 350ms, pisa la
  // página con "1".
  useEffect(() => {
    const timer = setTimeout(() => {
      const query = q.trim();
      const actual = searchParams.get("q") ?? "";
      if (query === actual) return;
      const params = new URLSearchParams(searchParams.toString());
      if (query) {
        params.set("q", query);
      } else {
        params.delete("q");
      }
      params.set("page", "1"); // Volver a la página 1 cuando cambia la búsqueda
      router.push(`${pathname}?${params.toString()}`);
    }, 350);

    return () => clearTimeout(timer);
  }, [q, pathname, router, searchParams]);

  function cambiarFiltro(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    params.set("page", "1"); // Volver a la página 1 cuando cambian los filtros
    router.push(`${pathname}?${params.toString()}`);

    if (key === "categoriaId") setCategoriaId(value);
    if (key === "estado") setEstado(value);
  }

  function cerrarModal(cambio: boolean) {
    setModal(null);
    setRestauracion(null);
    if (cambio) router.refresh();
  }

  function restaurar({ id: jugadorId, nombre, apellido }: JugadorGestionDTO) {
    const fd = new FormData();
    fd.set("jugadorId", jugadorId);
    setRestauracion({ jugadorId });
    startTransition(async () => {
      const result = await restaurarJugadorAction(undefined, fd);
      if (!result.ok) {
        setRestauracion({ jugadorId, error: result.error });
        return;
      }
      setRestauracion({ jugadorId, exito: `${nombre} ${apellido} volvió a la lista como inactivo.` });
      router.refresh();
    });
  }

  const filtrados = res.registros;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por nombre o código…"
            aria-label="Buscar jugador"
            className={`${input} pl-8`}
          />
        </div>
        <select
          value={categoriaId}
          onChange={(e) => cambiarFiltro("categoriaId", e.target.value)}
          className={input}
          aria-label="Filtrar por categoría"
        >
          <option value="">Todas las categorías</option>
          {categorias.map((c) => (
            <option key={c.id} value={c.id}>{c.nombre}</option>
          ))}
        </select>
        <select
          value={estado}
          onChange={(e) => cambiarFiltro("estado", e.target.value)}
          className={input}
          aria-label="Filtrar por estado"
        >
          <option value="">Todos los estados</option>
          <option value="ACTIVO">Activo</option>
          <option value="PENDIENTE">Pendiente</option>
          <option value="INACTIVO">Inactivo</option>
          {esSuperAdmin && <option value="ELIMINADO">Eliminado</option>}
        </select>
        <select
          value={searchParams.get("evaluacion") ?? ""}
          onChange={(e) => cambiarFiltro("evaluacion", e.target.value)}
          className={input}
          aria-label="Filtrar por evaluación"
        >
          <option value="">Todas las evaluaciones</option>
          <option value="SIN_EVALUAR">Sin evaluar</option>
          <option value="VENCIDA">Evaluación vencida</option>
        </select>
        {/* Se llega desde el inicio: sin decirlo, la lista parecería incompleta. */}
        {searchParams.get("bloqueado") === "1" && (
          <Button variant="secondary" size="sm" onClick={() => cambiarFiltro("bloqueado", "")}>
            Solo con acceso bloqueado
            <X className="ml-1 h-4 w-4" aria-hidden />
            <span className="sr-only">: quitar filtro</span>
          </Button>
        )}
      </div>

      {/* Arriba y no en la fila: con el filtro «Eliminado», la fila restaurada desaparece. */}
      {esSuperAdmin && <MensajeAccion exito={restauracion?.exito} reservarAltura={false} />}

      {filtrados.length === 0 ? (
        <EmptyState icon={Users} titulo="Sin jugadores" texto="Ningún jugador coincide con la búsqueda o filtros." />
      ) : (
        <div className="space-y-4">
          <ul className="divide-y divide-subtle overflow-hidden rounded-xl border border-subtle bg-surface">
            {filtrados.map((j) => (
              <li key={j.id} className="flex flex-wrap items-center gap-3 p-3 hover:bg-surface-2/50">
                <div className="min-w-40 flex-1">
                  <p className="font-semibold">
                    {j.nombre} {j.apellido}
                    {j.dorsal != null && <span className="text-muted"> · #{j.dorsal}</span>}
                  </p>
                  <p className="text-xs text-muted">
                    {j.categoriaNombre} · {j.posicion}
                    {/* Acá es donde la escuela arma sus planteles, así que es
                        el lugar donde el género tiene que verse (DECISIONES.md
                        §86). Sin declarar no se muestra nada. */}
                    {j.genero && ` · ${ETIQUETA_GENERO[j.genero]}`}
                    {j.pieHabil && ` · Pie hábil: ${ETIQUETA_PIE_HABIL[j.pieHabil]}`}
                    {j.ultimaEvaluacion && (
                      <>
                        {" · Última evaluación: "}
                        {/* Instante, no día de almanaque: con FechaCalendario, una evaluación
                            de las 8 p. m. en Colombia se vería con la fecha del día siguiente. */}
                        <FechaLocal iso={j.ultimaEvaluacion} formato="d MMM yyyy" />
                      </>
                    )}
                    {j.codigoRef && (
                      <>
                        {" · "}
                        <span className="select-all font-mono text-foreground/80">
                          {j.codigoRef}
                        </span>
                      </>
                    )}
                    {j.familiaEmail ? (
                      <> · {j.familiaEmail}</>
                    ) : (
                      j.codigoJugador && (
                        <>
                          {" "}
                          · sin familia · código{" "}
                          <span className="select-all font-mono font-semibold text-foreground">
                            {j.codigoJugador}
                          </span>
                        </>
                      )
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge tono={TONO_ESTADO[j.estado] ?? "neutral"}>{j.estado}</Badge>
                  {j.bloqueado && <Badge tono="alerta">Bloqueado</Badge>}
                  {j.enMora && (
                    <Badge tono="alerta">Debe {formatearMonto(j.montoVencido)}</Badge>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {/* A pedido de la familia; vale también para un jugador eliminado. */}
                  {esSuperAdmin && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-alerta hover:text-alerta"
                      onClick={() => setModal({ accion: "borrar-salud", jugador: j })}
                    >
                      Borrar salud
                    </Button>
                  )}
                  {j.estado === "ELIMINADO" ? (
                    esSuperAdmin && (
                      <Button variant="ghost" size="sm" onClick={() => restaurar(j)} disabled={pending}>
                        {pending && restauracion?.jugadorId === j.id ? "Restaurando…" : "Restaurar"}
                      </Button>
                    )
                  ) : (
                    <>
                      <Button variant="ghost" size="sm" onClick={() => setModal({ accion: "editar", jugador: j })}>
                        Editar
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setModal({ accion: "estado", jugador: j })}>
                        Estado
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setModal({ accion: "ficha", jugador: j })}>
                        Ficha
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setModal({ accion: "fisico", jugador: j })}>
                        Físico
                      </Button>
                      {/* El super admin reusa esta tabla y no tiene informe. */}
                      {!esSuperAdmin && (
                        <Link
                          href={`/escuela/jugadores/${j.id}/informe`}
                          aria-label={`Informe de ${j.nombre} ${j.apellido}`}
                          className="rounded-lg px-3 py-1.5 text-sm font-semibold text-muted hover:bg-surface-2 hover:text-foreground"
                        >
                          Informe
                        </Link>
                      )}
                      {j.familiaEmail && (
                        <>
                          <Button variant="ghost" size="sm" onClick={() => setModal({ accion: "bloqueo", jugador: j })}>
                            {j.bloqueado ? "Desbloquear" : "Bloquear"}
                          </Button>
                          <ReiniciarClaveButton
                            action={reiniciarClaveFamiliaAction}
                            campos={{ jugadorId: j.id }}
                            destinatario={`la familia de ${j.nombre} ${j.apellido}`}
                          />
                        </>
                      )}
                      {esSuperAdmin && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-alerta hover:text-alerta"
                          onClick={() => setModal({ accion: "eliminar", jugador: j })}
                        >
                          Eliminar
                        </Button>
                      )}
                    </>
                  )}
                </div>
                {esSuperAdmin && (
                  <MensajeAccion
                    className="basis-full empty:hidden"
                    reservarAltura={false}
                    error={restauracion?.jugadorId === j.id ? restauracion.error : null}
                  />
                )}
              </li>
            ))}
          </ul>

          <Paginacion page={res.pagina} totalPages={res.totalPaginas} totalItems={res.total} />
        </div>
      )}

      {modal?.accion === "editar" && (
        <JugadorEditarModal jugador={modal.jugador} categorias={categorias} onClose={cerrarModal} />
      )}
      {modal?.accion === "estado" && (
        <JugadorEstadoModal jugador={modal.jugador} onClose={cerrarModal} />
      )}
      {modal?.accion === "ficha" && (
        <FichaMedicaModal
          jugadorId={modal.jugador.id}
          nombreCompleto={`${modal.jugador.nombre} ${modal.jugador.apellido}`}
          onClose={cerrarModal}
        />
      )}
      {modal?.accion === "fisico" && (
        <FichaFisicaModal
          jugadorId={modal.jugador.id}
          nombreCompleto={`${modal.jugador.nombre} ${modal.jugador.apellido}`}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.accion === "borrar-salud" && (
        <HistorialSaludEliminarModal
          jugadorId={modal.jugador.id}
          nombreCompleto={`${modal.jugador.nombre} ${modal.jugador.apellido}`}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.accion === "bloqueo" && (
        <JugadorBloqueoModal jugador={modal.jugador} onClose={cerrarModal} />
      )}
      {modal?.accion === "eliminar" && (
        <JugadorEliminarModal jugador={modal.jugador} onClose={cerrarModal} />
      )}
    </div>
  );
}
