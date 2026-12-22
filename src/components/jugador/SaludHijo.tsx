"use client";

import Link from "next/link";
import { FilePlus2, ShieldCheck } from "lucide-react";
import {
  actualizarAutorizacionSaludAction,
  actualizarFichaMedicaFamiliaAction,
} from "@/actions/salud-familia.actions";
import { FichaFisica } from "@/components/ficha-fisica/FichaFisica";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FechaLocal } from "@/components/ui/FechaLocal";
import { MensajeAccion } from "@/components/ui/MensajeAccion";
import { useEnvioAccion } from "@/components/ui/useEnvioAccion";
import { PARENTESCOS } from "@/lib/validators/cuenta";
import { TIPOS_RH } from "@/lib/validators/gestion";
import type {
  FichaMedicaFamiliaDTO,
  SaludFamiliaDTO,
} from "@/services/salud-familia.service";
import { ETIQUETA_PIE_HABIL } from "@/types";

// `text-[1rem]` en el celular: con menos, iOS hace zoom al enfocar el campo.
const campo =
  "h-11 w-full min-w-0 rounded-lg border border-subtle bg-surface-2 px-3 text-[1rem] outline-none focus:border-brand sm:text-sm";
const area = campo.replace("h-11", "py-2");
const etiqueta = "mb-1 block text-xs text-muted";

/**
 * Salud de UN hijo, desde la cuenta de la familia: la autorización (que decide
 * ella), la ficha médica y el historial físico.
 */
export function SaludHijo({
  salud,
  conNombre,
}: {
  salud: SaludFamiliaDTO;
  /** Con varios hijos, cada tarjeta dice de quién es. */
  conNombre: boolean;
}) {
  const { pieHabil } = salud.fisica;
  return (
    <Card id={`salud-${salud.jugadorId}`} className="scroll-mt-24 space-y-4 p-4 sm:p-6">
      <div>
        <h2 className="text-lg font-bold">
          Salud y físico{conNombre && ` de ${salud.nombre}`}
        </h2>
        <p className="text-sm text-muted">
          Pie hábil: {pieHabil ? ETIQUETA_PIE_HABIL[pieHabil] : "sin especificar"}
        </p>
      </div>

      <Autorizacion salud={salud} />

      {salud.medica && (
        <>
          <FichaMedica jugadorId={salud.jugadorId} ficha={salud.medica} />
          <FichaFisica ficha={salud.fisica} vista="familia" />
        </>
      )}
    </Card>
  );
}

function Autorizacion({ salud }: { salud: SaludFamiliaDTO }) {
  const envio = useEnvioAccion(actualizarAutorizacionSaludAction);
  const { autorizada, requiereVerificarCorreo } = salud;
  // Espera a que la tarjeta refleje el cambio: si no, dice «retirada» mientras
  // todavía muestra «Autorizados».
  const aviso = !envio.pendiente && envio.exito?.data
    ? envio.exito.data.autoriza
      ? "Autorización guardada. Ya puedes cargar los datos de salud."
      : "Autorización retirada. Los datos de salud quedaron ocultos."
    : null;

  return (
    <section
      aria-label={`Autorización de datos de salud de ${salud.nombre}`}
      className="space-y-2 rounded-xl border border-subtle p-3 text-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 font-bold">
          <ShieldCheck className="h-4 w-4" aria-hidden />
          Datos de salud
        </h3>
        {autorizada ? (
          <Badge tono="pitch">Autorizados</Badge>
        ) : (
          <Badge tono="alerta">Sin autorización</Badge>
        )}
      </div>
      <p>
        Autorizas a la escuela a registrar y consultar de {salud.nombre}: EPS, tipo
        de sangre, alergias, condiciones médicas, apto médico, estatura, peso y
        lesiones. Tú también puedes cargarlos aquí.
      </p>
      <p className="text-xs text-muted">
        Los ven tú y la dirección de la escuela; sus entrenadores, solo alergias,
        apto médico, estatura, peso y lesiones. Es voluntario y puedes retirarlo
        cuando quieras: lo guardado queda oculto.{" "}
        <Link href="/legal" className="font-semibold underline">
          Política de datos
        </Link>
      </p>
      {salud.decididaPorFamiliaEn && (
        <p className="text-xs text-muted">
          {autorizada ? "Autorizado por tu familia el " : "Retirado por tu familia el "}
          <FechaLocal iso={salud.decididaPorFamiliaEn} formato="d MMM yyyy" />.
        </p>
      )}

      {requiereVerificarCorreo && (
        <p className="rounded-lg border border-info/40 bg-info/10 p-3">
          {autorizada
            ? "Para ver o cambiar los datos de salud verifica tu correo."
            : "Para autorizar primero debes verificar tu correo, así confirmamos que quien autoriza es el acudiente."}{" "}
          <a href="#verificar-correo" className="font-semibold underline">
            Verificar mi correo
          </a>
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {/* Autorizar, solo con correo verificado. */}
        {!autorizada && !requiereVerificarCorreo && (
          <form onSubmit={envio.enviar} className="w-full sm:w-auto">
            <input type="hidden" name="jugadorId" value={salud.jugadorId} />
            <input type="hidden" name="autoriza" value="true" />
            <Button type="submit" className="w-full" disabled={envio.pendiente}>
              {envio.pendiente ? "Guardando…" : "Autorizar datos de salud"}
            </Button>
          </form>
        )}
        {/* Retirar está siempre disponible. */}
        {autorizada && (
          <form onSubmit={envio.enviar} className="w-full sm:w-auto">
            <input type="hidden" name="jugadorId" value={salud.jugadorId} />
            <input type="hidden" name="autoriza" value="false" />
            <Button
              type="submit"
              variant="secondary"
              className="w-full"
              disabled={envio.pendiente}
            >
              Retirar autorización de salud
            </Button>
          </form>
        )}
      </div>
      <MensajeAccion exito={aviso} error={envio.error} reservarAltura={false} />
    </section>
  );
}

function FichaMedica({
  jugadorId,
  ficha,
}: {
  jugadorId: string;
  ficha: FichaMedicaFamiliaDTO;
}) {
  const guardar = useEnvioAccion(actualizarFichaMedicaFamiliaAction);
  return (
    <details className="group rounded-xl border border-subtle">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
        <FilePlus2 className="h-4 w-4 text-pitch" aria-hidden />
        Ficha médica y contacto de emergencia
      </summary>
      <form onSubmit={guardar.enviar} className="space-y-3 border-t border-subtle p-3">
        <input type="hidden" name="jugadorId" value={jugadorId} />
        <input type="hidden" name="huella" value={ficha.huella} />
        {/* Con la huella nueva los campos se vuelven a montar: muestran lo que hay
            guardado (p. ej. lo que cambió la escuela) sin perder el mensaje. */}
        <div key={ficha.huella} className="grid gap-3 sm:grid-cols-2">
          <label>
            <span className={etiqueta}>EPS</span>
            <input name="eps" defaultValue={ficha.eps ?? ""} maxLength={80} className={campo} />
          </label>
          <label>
            <span className={etiqueta}>Tipo de sangre (RH)</span>
            <select name="rh" defaultValue={ficha.rh ?? ""} className={campo}>
              <option value="">Sin especificar</option>
              {TIPOS_RH.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>
          <label className="sm:col-span-2">
            <span className={etiqueta}>El apto médico vence el</span>
            <input
              name="aptoMedicoVence"
              type="date"
              defaultValue={ficha.aptoMedicoVence?.slice(0, 10) ?? ""}
              className={campo}
            />
          </label>
          <label className="sm:col-span-2">
            <span className={etiqueta}>Alergias</span>
            <textarea
              name="alergias"
              defaultValue={ficha.alergias ?? ""}
              maxLength={300}
              rows={2}
              className={area}
            />
          </label>
          <label className="sm:col-span-2">
            <span className={etiqueta}>Condiciones médicas</span>
            <textarea
              name="condicionesMedicas"
              defaultValue={ficha.condicionesMedicas ?? ""}
              maxLength={300}
              rows={2}
              className={area}
            />
          </label>
          <label>
            <span className={etiqueta}>Contacto de emergencia</span>
            <input
              name="contactoEmergenciaNombre"
              defaultValue={ficha.contactoEmergenciaNombre ?? ""}
              maxLength={60}
              className={campo}
            />
          </label>
          <label>
            <span className={etiqueta}>Teléfono del contacto</span>
            <input
              name="contactoEmergenciaTelefono"
              type="tel"
              defaultValue={ficha.contactoEmergenciaTelefono ?? ""}
              maxLength={30}
              className={campo}
            />
          </label>
          <label>
            <span className={etiqueta}>Parentesco</span>
            <select
              name="contactoEmergenciaParentesco"
              defaultValue={ficha.contactoEmergenciaParentesco ?? ""}
              className={campo}
            >
              <option value="">Sin especificar</option>
              {PARENTESCOS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
        </div>
        <Button type="submit" className="w-full sm:w-auto" disabled={guardar.pendiente}>
          {guardar.pendiente ? "Guardando…" : "Guardar ficha médica"}
        </Button>
        <MensajeAccion
          exito={guardar.exito ? "Ficha médica guardada." : null}
          error={guardar.error}
          reservarAltura={false}
        />
      </form>
    </details>
  );
}
