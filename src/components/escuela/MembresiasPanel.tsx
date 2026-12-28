"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  registrarMembresiaAction,
  cobrarCuotaAction,
  anularCobroAction,
} from "@/actions/membresia.actions";
import {
  ESTADOS_MEMBRESIA,
  MEDIOS_PAGO,
  etiquetaEstado,
  etiquetaMedioPago,
} from "@/lib/validators/membresia";
import { ConceptoSelect } from "@/components/escuela/ConceptoSelect";
import { ComboboxJugador } from "@/components/escuela/ComboboxJugador";
import type { ConceptoCobroDTO } from "@/services/concepto-cobro.service";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { FechaCalendario } from "@/components/ui/FechaCalendario";
import { useEnvioAccion } from "@/components/ui/useEnvioAccion";
import { formatearMonto } from "@/lib/cobranza";
import type { MembresiaDTO } from "@/services/membresia.service";

const input =
  "w-full rounded-lg border border-subtle bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand";

// Tipado contra la union por el mismo motivo que las etiquetas: al sumar un
// estado, TypeScript avisa que le falta el tono en vez de caer a uno cualquiera.
const TONO: Record<(typeof ESTADOS_MEMBRESIA)[number], "pitch" | "oro" | "alerta"> = {
  PAGADA: "pitch",
  PENDIENTE: "oro",
  VENCIDA: "alerta",
};

/** El DTO trae el estado como `string`, así que la búsqueda cae a un tono neutro. */
const tonoEstado = (v: string) =>
  (TONO as Record<string, "pitch" | "oro" | "alerta">)[v] ?? "oro";

export function MembresiasPanel({
  membresias,
  jugadores,
  conceptos,
}: {
  membresias: MembresiaDTO[];
  jugadores: { id: string; nombre: string }[];
  conceptos: ConceptoCobroDTO[];
}) {
  const router = useRouter();
  // `onSubmit` y no `<form action>`: React reiniciaría el formulario al volver
  // con un error ("ya tiene un cobro") y habría que escribir todo otra vez.
  const {
    enviar,
    pendiente: pending,
    exito,
    error,
    limpiar,
  } = useEnvioAccion((fd) => registrarMembresiaAction(undefined, fd), {
    // Vacía monto y descuento: que la beca de un jugador no se cuele en la
    // cuota del siguiente.
    alExito: (_datos, form) => {
      form.reset();
      router.refresh();
    },
  });

  return (
    <div className="space-y-4">
      <Card>
        <h2 className="mb-3 text-lg font-bold">Crear o corregir una cuota</h2>
        <form onSubmit={enviar} onChange={limpiar} className="grid gap-3 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs text-muted" htmlFor="jugador-cobro">
              Jugador
            </label>
            <ComboboxJugador jugadores={jugadores} inputId="jugador-cobro" />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted" htmlFor="periodo-cobro">
              Período
            </label>
            <input
              id="periodo-cobro"
              name="periodo"
              type="month"
              required
              className={input}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted" htmlFor="concepto-cobro">
              Concepto
            </label>
            <ConceptoSelect id="concepto-cobro" conceptos={conceptos} className={input} />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted" htmlFor="monto-cobro">
              Monto (opcional)
            </label>
            <input
              id="monto-cobro"
              name="monto"
              type="number"
              min={0}
              step="any"
              className={input}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted" htmlFor="descuento-cobro">
              Descuento (opcional)
            </label>
            <input
              id="descuento-cobro"
              name="descuento"
              type="number"
              min={0}
              step="any"
              className={input}
            />
          </div>
          <div className="flex items-end">
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? "Guardando…" : "Guardar cuota"}
            </Button>
          </div>
        </form>
        {error && (
          <p className="mt-2 text-sm text-alerta" role="alert">{error}</p>
        )}
        {exito && !pending && (
          <p className="mt-2 text-sm text-pitch" role="status">Cuota guardada.</p>
        )}
        <p className="mt-2 text-xs text-muted">
          Guardar de nuevo el mismo jugador, mes y concepto corrige el monto de
          esa cuota. El descuento (beca, hermano) se resta del total. Aquí no se
          cobra: usa «Cobrar» en la tabla.
        </p>
      </Card>

      <Card className="overflow-x-auto p-0">
        <div className="flex items-center justify-between p-4">
          <h2 className="text-lg font-bold">Cuotas</h2>
        </div>
        {membresias.length === 0 ? (
          <p className="p-4 pt-0 text-sm text-muted">Sin cuotas registradas.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-subtle text-xs uppercase text-muted">
              <tr>
                <th className="px-4 py-2">Jugador</th>
                <th className="px-4 py-2">Categoría</th>
                <th className="px-4 py-2">Período</th>
                <th className="px-4 py-2">Concepto</th>
                <th className="px-4 py-2">Neto</th>
                <th className="px-4 py-2">Estado</th>
                <th className="px-4 py-2">Pago</th>
                <th className="px-4 py-2">Cobro</th>
              </tr>
            </thead>
            <tbody>
              {membresias.map((m) => (
                <tr key={m.id} className="border-b border-subtle/50">
                  <td className="px-4 py-2">{m.jugadorNombre}</td>
                  <td className="px-4 py-2 text-muted">{m.categoriaNombre}</td>
                  <td className="whitespace-nowrap px-4 py-2 tabular">{m.periodo}</td>
                  <td className="px-4 py-2 text-muted">
                    {m.conceptoNombre}
                  </td>
                  {/* El neto viene calculado del servicio (`netoCuota`): la tabla
                      no reimplementa la resta, para que no pueda divergir del
                      total del dashboard. */}
                  <td className="px-4 py-2 tabular">
                    {m.neto == null ? (
                      "—"
                    ) : (
                      <>
                        {formatearMonto(m.neto)}
                        {m.descuento ? (
                          <span className="ml-1 text-xs text-muted">
                            (−{formatearMonto(m.descuento)})
                          </span>
                        ) : null}
                      </>
                    )}
                  </td>
                  <td className="px-4 py-2">
                    <Badge tono={tonoEstado(m.estado)}>{etiquetaEstado(m.estado)}</Badge>
                    {m.estado === "VENCIDA" && (
                      <Link
                        href={`/escuela/jugadores?jugadorId=${m.jugadorId}`}
                        className="ml-2 text-xs font-semibold text-brand hover:underline"
                      >
                        Bloquear
                      </Link>
                    )}
                  </td>
                  <td className="px-4 py-2 text-xs text-muted">
                    {m.cobro?.estado === "REPORTADO" ? (
                      "La familia reportó un pago"
                    ) : m.pagadaEn ? (
                      <>
                        {/* `pagadaEn` es día de almanaque (viene de `Pago.fechaPago`,
                            que se guarda a medianoche UTC), no un instante — con
                            FechaLocal se leía un día menos en Colombia. Mismo
                            criterio que BandejaPagos/HistorialPagos. */}
                        <FechaCalendario iso={m.pagadaEn} formato="d MMM yyyy" />
                        {m.medioPago && (
                          <span className="ml-1">
                            · {m.medioPago.split(" + ").map(etiquetaMedioPago).join(" + ")}
                          </span>
                        )}
                        {m.referenciaPago && (
                          <span className="ml-1 opacity-70">
                            #{m.referenciaPago}
                          </span>
                        )}
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2">
                    <AccionesCuota cuota={m} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}

const BOTON_TEXTO = "text-xs font-semibold hover:underline disabled:opacity-50";

/**
 * Lo que se puede hacer con una cuota según su cobro. El estado no se elige a
 * mano: cobrar registra un pago (y de ahí sale "Pagada"), y deshacer es anular
 * con motivo. Un desplegable de estados dejaba plata sin rastro y cuotas que no
 * se podían volver a cobrar.
 */
function AccionesCuota({ cuota }: { cuota: MembresiaDTO }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [paso, setPaso] = useState<"cobrar" | "anular" | null>(null);
  const [medioPago, setMedioPago] = useState<string>(MEDIOS_PAGO[0]);
  const [referencia, setReferencia] = useState("");
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);

  function enviar(accion: typeof cobrarCuotaAction, campos: Record<string, string>) {
    const fd = new FormData();
    fd.set("membresiaId", cuota.id);
    for (const [clave, valor] of Object.entries(campos)) fd.set(clave, valor);
    startTransition(async () => {
      const res = await accion(undefined, fd);
      if (res.ok) {
        setPaso(null);
        setReferencia("");
        setMotivo("");
        setError(null);
        router.refresh();
      } else {
        setError(res.error);
      }
    });
  }

  function cerrar() {
    setPaso(null);
    setError(null);
  }

  const campo =
    "rounded-lg border border-subtle bg-surface-2 px-2 py-1 text-xs outline-none focus:border-brand";
  const cancelar = (
    <button type="button" onClick={cerrar} className="px-1 text-xs text-muted hover:text-foreground">
      Cancelar
    </button>
  );
  const aviso = error && <p className="text-xs text-alerta" role="alert">{error}</p>;

  if (cuota.cobro?.estado === "REPORTADO") {
    return (
      <Link href="/escuela/pagos?estado=REPORTADO#bandeja" className="text-xs font-semibold text-brand hover:underline">
        Revisar en Pagos
      </Link>
    );
  }

  if (paso === "cobrar") {
    return (
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-1">
          <select
            value={medioPago}
            onChange={(e) => setMedioPago(e.target.value)}
            aria-label="Medio de pago"
            className={campo}
          >
            {MEDIOS_PAGO.map((m) => (
              <option key={m} value={m}>{etiquetaMedioPago(m)}</option>
            ))}
          </select>
          <input
            value={referencia}
            onChange={(e) => setReferencia(e.target.value)}
            placeholder="Comprobante"
            aria-label="Referencia o comprobante del pago"
            maxLength={60}
            className={`w-28 ${campo}`}
          />
          <Button
            type="button"
            disabled={pending}
            onClick={() =>
              enviar(cobrarCuotaAction, {
                medioPago,
                referenciaPago: referencia,
                netoEsperado: String(cuota.neto),
              })
            }
            className="px-2 py-1 text-xs"
          >
            {pending ? "Cobrando…" : `Cobrar ${formatearMonto(cuota.neto ?? 0)}`}
          </Button>
          {cancelar}
        </div>
        {aviso}
      </div>
    );
  }

  if (paso === "anular") {
    return (
      <div className="flex flex-col gap-1">
        {(cuota.cobro?.cuotas ?? 0) > 1 && (
          <p className="text-xs text-alerta">
            Este pago cubre {cuota.cobro?.cuotas} cuotas: se reabren todas.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-1">
          <input
            autoFocus
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="Motivo"
            aria-label="Motivo de la anulación"
            maxLength={300}
            className={`w-40 ${campo}`}
          />
          <button
            type="button"
            disabled={pending || motivo.trim().length < 3}
            onClick={() =>
              enviar(anularCobroAction, { motivo, pagoId: cuota.cobro?.pagoId ?? "" })
            }
            className={`${BOTON_TEXTO} text-alerta`}
          >
            {pending ? "Anulando…" : "Confirmar anulación"}
          </button>
          {cancelar}
        </div>
        {aviso}
      </div>
    );
  }

  // Un pago aprobado manda aunque la cuota no figure pagada (dato que dejaba el
  // desplegable anterior): anularlo es lo que la destraba.
  if (cuota.estado === "PAGADA" || cuota.cobro) {
    return (
      <div className="flex flex-col items-start gap-1">
        {cuota.estado !== "PAGADA" && (
          <p className="text-xs text-alerta">Tiene un pago aprobado sin cerrar.</p>
        )}
        <button type="button" onClick={() => setPaso("anular")} className={`${BOTON_TEXTO} text-alerta`}>
          Anular cobro
        </button>
      </div>
    );
  }

  if (cuota.neto == null) {
    return <span className="text-xs text-muted">Falta el monto</span>;
  }

  return (
    <div className="flex flex-col items-start gap-1">
      {cuota.neto > 0 ? (
        <button type="button" onClick={() => setPaso("cobrar")} className={`${BOTON_TEXTO} text-brand`}>
          Cobrar
        </button>
      ) : (
        <button
          type="button"
          disabled={pending}
          onClick={() => enviar(cobrarCuotaAction, { netoEsperado: "0" })}
          className={`${BOTON_TEXTO} text-brand`}
        >
          {pending ? "Guardando…" : "Dar por saldada"}
        </button>
      )}
      {aviso}
    </div>
  );
}
