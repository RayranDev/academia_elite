"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Upload } from "lucide-react";
import { importarJugadoresAction } from "@/actions/gestion.actions";
import { Button } from "@/components/ui/Button";
import { MensajeAccion } from "@/components/ui/MensajeAccion";
import { Modal } from "@/components/ui/Modal";
import { useEnvioAccion } from "@/components/ui/useEnvioAccion";

/**
 * Carga masiva de jugadores por Excel (.xlsx). La plantilla se descarga ya con
 * las categorías válidas de la escuela; el resultado detalla creados / omitidos
 * / errores por fila. El estado se reinicia SIEMPRE al cerrar el modal (botón,
 * clic fuera o Escape) para no arrastrar errores de una importación anterior.
 */
export function ImportarJugadoresDialog({ escuelaId }: { escuelaId?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  // Lo que se corrige antes de enviar; el resto de los errores los trae la acción.
  const [aviso, setAviso] = useState<string | null>(null);
  const { enviarFormulario, pendiente, exito, error, limpiar } = useEnvioAccion((fd) =>
    importarJugadoresAction(undefined, fd),
  );
  const resultado = exito?.data ?? null;
  const inputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  // Solo el SUPER_ADMIN llega con `escuelaId`: entra a un tenant ajeno por una
  // sesión de soporte, y toda escritura suya exige un motivo auditado (§5/M1).
  const [motivo, setMotivo] = useState("");

  const plantillaHref = escuelaId
    ? `/api/plantilla-jugadores?escuelaId=${encodeURIComponent(escuelaId)}`
    : "/api/plantilla-jugadores";

  /** Limpia TODO el estado del modal (archivo, errores, mensajes). */
  function resetEstado() {
    limpiar();
    setAviso(null);
    formRef.current?.reset();
    if (inputRef.current) inputRef.current.value = "";
    setMotivo("");
  }

  function abrir() {
    resetEstado();
    setOpen(true);
  }

  function cerrar() {
    const huboCreados = !!resultado && resultado.creados > 0;
    setOpen(false);
    resetEstado(); // reset obligatorio al cerrar (X/clic fuera/Escape)
    if (huboCreados) router.refresh();
  }

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!inputRef.current?.files?.[0]) {
      setAviso("Adjunta un archivo Excel (.xlsx).");
      return;
    }
    if (escuelaId && !motivo.trim()) {
      setAviso("Indica el motivo del soporte: queda en la auditoría.");
      return;
    }
    setAviso(null);
    enviarFormulario(e.currentTarget);
  }

  return (
    <>
      <Button variant="secondary" onClick={abrir}>
        <Upload className="mr-1 h-4 w-4" aria-hidden /> Importar Excel
      </Button>

      <Modal open={open} onClose={cerrar} title="Importar jugadores (Excel)">
        <div className="space-y-4">
          <a
            href={plantillaHref}
            className="inline-flex items-center gap-2 rounded-lg border border-subtle bg-surface-2 px-3 py-2 text-sm font-semibold hover:border-brand"
          >
            <Download className="h-4 w-4" aria-hidden /> Descargar plantilla (.xlsx)
          </a>
          <p className="text-xs text-muted">
            Rellena la plantilla en Excel y vuelve a subirla. Columnas: nombre,
            apellido, fechaNacimiento (AAAA-MM-DD), posicion (POR/DEF/MED/DEL),
            dorsal (opcional), categoria, genero (opcional) y pieHabil (opcional).
            Se crean solo jugadores; las familias se vinculan luego con su código
            de invitación.
          </p>

          <MensajeAccion
            reservarAltura={false}
            exito={
              resultado &&
              `${resultado.creados} creados · ${resultado.omitidos} omitidos · ${resultado.errores.length} con error`
            }
            error={resultado ? null : (aviso ?? error)}
          />

          {resultado ? (
            <div className="space-y-2 rounded-lg border border-subtle bg-surface-2 p-4 text-sm">
              {resultado.errores.length > 0 && (
                <ul className="max-h-40 space-y-1 overflow-y-auto text-xs text-alerta">
                  {resultado.errores.map((er) => (
                    <li key={er.fila}>Fila {er.fila}: {er.mensaje}</li>
                  ))}
                </ul>
              )}
              <Button className="w-full" onClick={cerrar}>
                Listo
              </Button>
            </div>
          ) : (
            <form ref={formRef} onSubmit={enviar} className="space-y-3">
              <input
                ref={inputRef}
                name="archivo"
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                required
                className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-brand file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white"
              />
              {escuelaId && <input type="hidden" name="escuelaId" value={escuelaId} />}
              {escuelaId && (
                <div>
                  <label
                    className="mb-1 block text-xs text-muted"
                    htmlFor="motivo-import-jugadores"
                  >
                    Motivo del soporte (queda en la auditoría)
                  </label>
                  <input
                    id="motivo-import-jugadores"
                    name="motivo"
                    value={motivo}
                    onChange={(e) => setMotivo(e.target.value)}
                    maxLength={200}
                    required
                    placeholder="Ej.: la escuela pidió cargar el plantel inicial"
                    className="w-full rounded-lg border border-subtle bg-surface-2 px-3 py-2 text-sm outline-none focus:border-brand"
                  />
                </div>
              )}
              <div className="flex gap-2">
                <Button type="submit" className="flex-1" disabled={pendiente}>
                  {pendiente ? "Importando…" : "Importar"}
                </Button>
                <Button type="button" variant="secondary" onClick={cerrar}>
                  Cancelar
                </Button>
              </div>
            </form>
          )}
        </div>
      </Modal>
    </>
  );
}
