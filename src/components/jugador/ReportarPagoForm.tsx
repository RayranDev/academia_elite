"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { reportarPagoAction } from "@/actions/pago.actions";
import { etiquetaEstado } from "@/lib/validators/membresia";
import { formatearMonto } from "@/lib/cobranza";
import { montoTrasMarcar, totalDeCuotasMarcadas } from "@/lib/monto-sugerido";
import { CamposMedios, type FilaMedio } from "@/components/escuela/CamposMedios";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useEnvioAccion } from "@/components/ui/useEnvioAccion";
import { hoyISO } from "@/lib/fecha-calendario";
import type { CuotaReportableDTO } from "@/services/pago.service";

const input =
  "w-full rounded-lg border border-subtle bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand";

const MEDIO_INICIAL: FilaMedio = { medio: "TRANSFERENCIA", monto: "", referencia: "" };

/**
 * Reporte de un pago. La familia tilda las cuotas que está pagando, dice cómo
 * pagó (uno o varios medios, cada uno con su comprobante opcional) y manda.
 * Queda EN REVISIÓN: la escuela lo valida antes de que la cuota se marque paga.
 */
export function ReportarPagoForm({ cuotas }: { cuotas: CuotaReportableDTO[] }) {
  const router = useRouter();
  const [seleccionadas, setSeleccionadas] = useState<Set<string>>(new Set());
  const [medios, setMedios] = useState<FilaMedio[]>([MEDIO_INICIAL]);
  // La familia escribió el monto a mano: el autollenado ya no lo pisa.
  const [montoManual, setMontoManual] = useState(false);
  const [fechaPago, setFechaPago] = useState("");
  // Tope del `<input type="date">`: se completa al montar, no en el
  // initializer — `new Date()` ahí corre distinto en el servidor (SSR, UTC)
  // y en el cliente durante la hidratación (mismo riesgo que
  // `GenerarCuotasCard`, AGENTS.md §6).
  const [hoy, setHoy] = useState("");
  useEffect(() => {
    // El día de la escuela, no el UTC: desde las 19:00 en Colombia el UTC ya es
    // "mañana" y el servidor rechaza la fecha por futura.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHoy(hoyISO());
  }, []);

  const totalCuotas = useMemo(
    () => totalDeCuotasMarcadas(cuotas, seleccionadas),
    [cuotas, seleccionadas],
  );
  const totalMedios = useMemo(
    () => medios.reduce((acc, m) => acc + (Number(m.monto) || 0), 0),
    [medios],
  );
  // Solo una guía visual: el servidor es quien decide de verdad. Redondeo a
  // centavos por el mismo motivo que el servicio (comparar floats con === es
  // frágil).
  const cierra =
    seleccionadas.size > 0 &&
    Math.round(totalCuotas * 100) === Math.round(totalMedios * 100);

  function alternar(id: string) {
    const next = new Set(seleccionadas);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSeleccionadas(next);

    // Con un solo medio de pago, el monto se llena con la suma de las cuotas
    // marcadas: lo normal es pagar exactamente lo que se debe. Un monto que la
    // familia escribió a mano no se pisa.
    if (medios.length === 1) {
      setMedios([
        {
          ...medios[0],
          monto: montoTrasMarcar({
            montoActual: medios[0].monto,
            editadoPorLaPersona: montoManual,
            totalNuevo: totalDeCuotasMarcadas(cuotas, next),
          }),
        },
      ]);
    }
  }

  // Cambia con cada envío aceptado: remonta el formulario y vacía la nota y los
  // archivos, que no son controlados.
  const [envio, setEnvio] = useState(0);
  // `onSubmit` y no `<form action>`: React desmarcaría las cuotas y borraría lo
  // escrito cuando el servidor responde con un error (AGENTS.md §5).
  const {
    enviar,
    pendiente: pending,
    exito,
    error,
    limpiar,
  } = useEnvioAccion((fd) => reportarPagoAction(undefined, fd), {
    alExito: () => {
      setSeleccionadas(new Set());
      setMedios([MEDIO_INICIAL]);
      setMontoManual(false);
      setFechaPago("");
      setEnvio((n) => n + 1);
      router.refresh();
    },
  });

  // La confirmación va también en el estado vacío: al reportar la última cuota
  // el formulario desaparece, y con él el mensaje de que se envió.
  const confirmacion = exito && (
    <p className="text-sm font-semibold text-pitch" role="status">
      Reportado. La escuela lo va a revisar.
    </p>
  );

  if (cuotas.length === 0) {
    return (
      <Card>
        {confirmacion}
        {/* Tras reportar, la aclaración de "sin cuotas" confunde: ya se envió. */}
        {!exito && (
          <p className="text-sm text-muted">
            No tienes cuotas pendientes por reportar. Si acabas de pagar algo que
            no aparece aquí, puede que la escuela todavía no haya cargado el
            precio de ese concepto.
          </p>
        )}
      </Card>
    );
  }

  return (
    <Card>
      <h2 className="mb-3 text-lg font-bold">Reportar un pago</h2>
      <p className="mb-4 text-sm text-muted">
        Marca las cuotas que pagaste y cuéntanos cómo y cuándo. La escuela lo
        revisa y te confirma.
      </p>

      <div className="mb-4 space-y-2">
        {cuotas.map((c) => (
          <label
            key={c.id}
            className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-subtle bg-surface-2 px-3 py-2 text-sm"
          >
            <span className="flex items-center gap-3">
              <input
                type="checkbox"
                name="membresiaId"
                value={c.id}
                checked={seleccionadas.has(c.id)}
                onChange={() => alternar(c.id)}
                form="form-reportar-pago"
              />
              <span>
                <span className="font-semibold">{c.jugadorNombre}</span>{" "}
                <span className="text-muted">
                  · {c.conceptoNombre} · {c.periodo}
                </span>
              </span>
            </span>
            <span className="flex items-center gap-2 tabular">
              {c.estado === "VENCIDA" && <Badge tono="alerta">{etiquetaEstado(c.estado)}</Badge>}
              {formatearMonto(c.neto)}
            </span>
          </label>
        ))}
      </div>

      <form
        key={envio}
        id="form-reportar-pago"
        onSubmit={enviar}
        onChange={limpiar}
        className="space-y-4"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-muted" htmlFor="fechaPago">
              ¿Cuándo pagaste?
            </label>
            <input
              id="fechaPago"
              name="fechaPago"
              type="date"
              required
              value={fechaPago}
              onChange={(e) => setFechaPago(e.target.value)}
              max={hoy || undefined}
              className={input}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted" htmlFor="nota">
              Nota (opcional)
            </label>
            <input id="nota" name="nota" maxLength={200} className={input} />
          </div>
        </div>

        <CamposMedios
          medios={medios}
          onChange={(i, cambios) => {
            if (i === 0 && cambios.monto !== undefined) {
              setMontoManual(cambios.monto !== "");
            }
            setMedios((prev) => prev.map((m, idx) => (idx === i ? { ...m, ...cambios } : m)));
          }}
          onAgregar={() =>
            setMedios((prev) => [...prev, { medio: "EFECTIVO", monto: "", referencia: "" }])
          }
        />

        <div className="flex items-center justify-between rounded-lg border border-subtle bg-surface-2 px-3 py-2 text-sm">
          <span className="text-muted">
            Cuotas elegidas: {formatearMonto(totalCuotas)} · Reportado:{" "}
            {formatearMonto(totalMedios)}
          </span>
          {seleccionadas.size > 0 && !cierra && (
            <span className="text-alerta" role="status">
              {totalMedios === 0
                ? "Falta indicar el monto que pagaste"
                : totalMedios < totalCuotas
                  ? `Faltan ${formatearMonto(totalCuotas - totalMedios)} para cubrir las cuotas`
                  : `Sobran ${formatearMonto(totalMedios - totalCuotas)} frente a las cuotas`}
            </span>
          )}
        </div>

        {error && (
          <p className="text-sm text-alerta" role="alert">
            {error}
          </p>
        )}
        {confirmacion}

        <Button type="submit" disabled={pending || seleccionadas.size === 0}>
          {pending ? "Enviando…" : "Reportar pago"}
        </Button>
      </form>
    </Card>
  );
}
