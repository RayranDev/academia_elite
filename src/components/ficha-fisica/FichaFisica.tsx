"use client";

import { Bandage, Plus, Ruler, Trash2, Weight, type LucideIcon } from "lucide-react";
import {
  eliminarLesionAction,
  eliminarMedicionAction,
  registrarLesionAction,
  registrarMedicionAction,
  registrarRegresoLesionAction,
} from "@/actions/ficha-fisica.actions";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { FechaCalendario } from "@/components/ui/FechaCalendario";
import { MensajeAccion } from "@/components/ui/MensajeAccion";
import { useConfirmacion } from "@/components/ui/useConfirmacion";
import { useEnvioAccion } from "@/components/ui/useEnvioAccion";
import { diaAFormatoLatino, diaDeISO, hoyISO } from "@/lib/fecha-calendario";
import {
  formatearCambio,
  formatearMedida,
  type LesionDTO,
  type MedicionDTO,
  type ResumenMedida,
} from "@/lib/ficha-fisica";
import type { FichaFisicaDTO } from "@/services/ficha-fisica.service";
import { ETIQUETA_ZONA_LESION, ZONAS_LESION } from "@/types";

// `text-[1rem]` en el celular: con menos, iOS hace zoom al enfocar el campo.
const campo =
  "h-11 w-full min-w-0 rounded-lg border border-subtle bg-surface-2 px-3 text-[1rem] outline-none focus:border-brand sm:text-sm";
const etiqueta = "mb-1 block text-xs text-muted";
const FECHA = "d MMM yyyy";

/** Quién la está usando: el personal de la escuela o la familia del jugador. */
type Vista = "personal" | "familia";

/** El personal corrige cualquier registro; la familia, solo los suyos. */
const puedeCorregir = (vista: Vista, registro: { porFamilia: boolean }) =>
  vista === "personal" || registro.porFamilia;

const origen = (registro: { porFamilia: boolean }) =>
  registro.porFamilia ? "Cargada por la familia" : "Cargada por la escuela";

/**
 * Estatura, peso y lesiones de un jugador. Los datos solo llegan si hay
 * autorización de salud: sin ella, al personal se le explica por qué no hay nada
 * (la familia ya lo ve en su control de autorización).
 */
export function FichaFisica({
  ficha,
  vista,
  alCambiar,
}: {
  ficha: FichaFisicaDTO;
  vista: Vista;
  /** Para quien no se refresca solo con la revalidación (el modal). */
  alCambiar?: () => void;
}) {
  if (!ficha.saludAutorizada) {
    return vista === "familia" ? null : (
      <p className="rounded-lg border border-subtle bg-surface-2 p-3 text-sm text-muted">
        La familia no ha autorizado el tratamiento de datos de salud, así que no se
        registran ni se muestran estatura, peso ni lesiones. Solo la familia puede
        autorizarlo, desde su perfil.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <Crecimiento ficha={ficha} vista={vista} alCambiar={alCambiar} />
      <Lesiones ficha={ficha} vista={vista} alCambiar={alCambiar} />
    </div>
  );
}

type PropsSeccion = {
  ficha: FichaFisicaDTO;
  vista: Vista;
  alCambiar?: () => void;
};

function Crecimiento({ ficha, vista, alCambiar }: PropsSeccion) {
  const guardar = useEnvioAccion(registrarMedicionAction, {
    alExito: (_data, form) => {
      form.reset();
      alCambiar?.();
    },
  });
  // El mensaje del borrado vive acá: la fila que lo originó desaparece.
  const borrar = useEnvioAccion(eliminarMedicionAction, { alExito: () => alCambiar?.() });
  const hoy = hoyISO();

  return (
    <section aria-label="Estatura y peso" className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Medida titulo="Estatura" unidad="cm" icono={Ruler} resumen={ficha.estatura} />
        <Medida titulo="Peso" unidad="kg" icono={Weight} resumen={ficha.peso} />
      </div>

      <Desplegable titulo="Registrar medición">
        <form onSubmit={guardar.enviar} className="space-y-3">
          <input type="hidden" name="jugadorId" value={ficha.jugadorId} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <label className="col-span-2 sm:col-span-1">
              <span className={etiqueta}>Fecha de la medición</span>
              <input
                name="fecha"
                type="date"
                defaultValue={hoy}
                max={hoy}
                required
                className={campo}
              />
            </label>
            <label>
              <span className={etiqueta}>Estatura (cm)</span>
              <input name="estaturaCm" inputMode="decimal" maxLength={5} className={campo} />
            </label>
            <label>
              <span className={etiqueta}>Peso (kg)</span>
              <input name="pesoKg" inputMode="decimal" maxLength={5} className={campo} />
            </label>
          </div>
          <Button type="submit" className="w-full sm:w-auto" disabled={guardar.pendiente}>
            {guardar.pendiente ? "Guardando…" : "Guardar medición"}
          </Button>
        </form>
      </Desplegable>
      <MensajeAccion
        exito={guardar.exito ? "Medición guardada." : null}
        error={guardar.error}
        reservarAltura={false}
      />

      <Historial
        mediciones={ficha.mediciones}
        jugadorId={ficha.jugadorId}
        vista={vista}
        borrar={borrar}
      />
      <MensajeAccion
        exito={borrar.exito ? "Medición eliminada." : null}
        error={borrar.error}
        reservarAltura={false}
      />
    </section>
  );
}

function Medida({
  titulo,
  unidad,
  icono: Icono,
  resumen,
}: {
  titulo: string;
  unidad: string;
  icono: LucideIcon;
  resumen: ResumenMedida | null;
}) {
  return (
    <div className="rounded-xl border border-subtle bg-surface-2 p-3">
      <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-muted">
        <Icono className="h-4 w-4" aria-hidden />
        {titulo}
      </p>
      {!resumen ? (
        <p className="mt-1 text-sm text-muted">Sin registro</p>
      ) : (
        <>
          <p className="mt-1 text-2xl font-black tabular">
            {formatearMedida(resumen.actual)}{" "}
            <span className="text-sm font-semibold text-muted">{unidad}</span>
          </p>
          <p className="text-xs text-muted">
            Medido el <FechaCalendario iso={resumen.fecha} formato={FECHA} />
          </p>
          {resumen.cambio !== null && resumen.desde && (
            <p className="mt-1 text-xs font-semibold">
              {formatearCambio(resumen.cambio, unidad)}{" "}
              <span className="font-normal text-muted">
                desde el <FechaCalendario iso={resumen.desde} formato={FECHA} />
              </span>
            </p>
          )}
        </>
      )}
    </div>
  );
}

type Envio = { enviarFormulario: (form: HTMLFormElement) => void; pendiente: boolean };

function Historial({
  mediciones,
  jugadorId,
  vista,
  borrar,
}: {
  mediciones: MedicionDTO[];
  jugadorId: string;
  vista: Vista;
  borrar: Envio;
}) {
  if (mediciones.length === 0) {
    return <p className="text-sm text-muted">Todavía no hay mediciones registradas.</p>;
  }
  return (
    <div>
      <h3 className="mb-1 text-sm font-bold">Historial de mediciones</h3>
      <ul className="max-h-60 divide-y divide-subtle overflow-y-auto text-sm">
        {mediciones.map((m) => (
          <li key={m.id} className="flex items-center justify-between gap-2 py-1.5">
            <span className="text-muted">
              <FechaCalendario iso={m.fecha} formato={FECHA} />
              <span className="block text-xs">{origen(m)}</span>
            </span>
            <span className="ml-auto text-right font-semibold tabular">
              {[
                m.estaturaCm !== null && `${formatearMedida(m.estaturaCm)} cm`,
                m.pesoKg !== null && `${formatearMedida(m.pesoKg)} kg`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
            {puedeCorregir(vista, m) ? (
              <Eliminar
                jugadorId={jugadorId}
                registroId={m.id}
                nombre={`Eliminar medición del ${diaAFormatoLatino(diaDeISO(m.fecha))}`}
                pregunta="¿Eliminar esta medición?"
                detalle="No se puede deshacer."
                envio={borrar}
              />
            ) : (
              <span className="w-11 shrink-0" aria-hidden />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Lesiones({ ficha, vista, alCambiar }: PropsSeccion) {
  const guardar = useEnvioAccion(registrarLesionAction, {
    alExito: (_data, form) => {
      form.reset();
      alCambiar?.();
    },
  });
  const regreso = useEnvioAccion(registrarRegresoLesionAction, {
    alExito: () => alCambiar?.(),
  });
  const borrar = useEnvioAccion(eliminarLesionAction, { alExito: () => alCambiar?.() });
  const hoy = hoyISO();
  const { activas, pasadas } = ficha.lesiones;

  return (
    <section aria-label="Lesiones" className="space-y-3 border-t border-subtle pt-4">
      <h3 className="flex items-center gap-1.5 text-sm font-bold">
        <Bandage className="h-4 w-4" aria-hidden />
        Lesiones
      </h3>

      {activas.length === 0 ? (
        <p className="text-sm text-muted">Sin lesiones activas.</p>
      ) : (
        <ul className="space-y-2">
          {activas.map((l) => (
            <li key={l.id} className="rounded-xl border border-alerta/40 p-3">
              <Lesion lesion={l}>
                <Badge tono="alerta">Activa</Badge>
              </Lesion>
              {!puedeCorregir(vista, l) && (
                <p className="mt-2 text-xs text-muted">
                  La escuela anota el regreso y corrige esta lesión.
                </p>
              )}
              {puedeCorregir(vista, l) && (
                <div className="mt-2 flex flex-wrap items-end gap-2">
                  <form onSubmit={regreso.enviar} className="flex flex-1 flex-wrap items-end gap-2">
                    <input type="hidden" name="jugadorId" value={ficha.jugadorId} />
                    <input type="hidden" name="lesionId" value={l.id} />
                    <label className="min-w-36 flex-1">
                      <span className={etiqueta}>Fecha de regreso</span>
                      <input
                        name="fechaRegreso"
                        type="date"
                        defaultValue={hoy}
                        min={diaDeISO(l.fechaInicio)}
                        max={hoy}
                        required
                        className={campo}
                      />
                    </label>
                    <Button type="submit" variant="secondary" disabled={regreso.pendiente}>
                      Registrar regreso
                    </Button>
                  </form>
                  <Eliminar
                    jugadorId={ficha.jugadorId}
                    registroId={l.id}
                    nombre={`Eliminar lesión: ${l.descripcion}`}
                    pregunta="¿Eliminar esta lesión del historial?"
                    detalle="Úsalo solo si se registró por error. No se puede deshacer."
                    envio={borrar}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {pasadas.length > 0 && (
        <div>
          <h4 className="mb-1 text-xs font-bold uppercase tracking-wide text-muted">
            Lesiones anteriores
          </h4>
          <ul className="divide-y divide-subtle">
            {pasadas.map((l) => (
              <li key={l.id} className="flex items-start gap-2 py-2">
                <Lesion lesion={l} />
                {puedeCorregir(vista, l) && (
                  <Eliminar
                    jugadorId={ficha.jugadorId}
                    registroId={l.id}
                    nombre={`Eliminar lesión: ${l.descripcion}`}
                    pregunta="¿Eliminar esta lesión del historial?"
                    detalle="Úsalo solo si se registró por error. No se puede deshacer."
                    envio={borrar}
                  />
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <MensajeAccion
        exito={regreso.exito ? "Regreso registrado." : null}
        error={regreso.error}
        reservarAltura={false}
      />
      <MensajeAccion
        exito={borrar.exito ? "Lesión eliminada." : null}
        error={borrar.error}
        reservarAltura={false}
      />
      <Desplegable titulo="Registrar lesión">
        <form onSubmit={guardar.enviar} className="space-y-3">
          <input type="hidden" name="jugadorId" value={ficha.jugadorId} />
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="sm:col-span-2">
              <span className={etiqueta}>Zona del cuerpo</span>
              <select name="zona" defaultValue="" required className={campo}>
                <option value="" disabled>
                  Elige la zona
                </option>
                {ZONAS_LESION.map((z) => (
                  <option key={z} value={z}>
                    {ETIQUETA_ZONA_LESION[z]}
                  </option>
                ))}
              </select>
            </label>
            <label className="sm:col-span-2">
              <span className={etiqueta}>Qué pasó (breve)</span>
              <input name="descripcion" required maxLength={200} className={campo} />
            </label>
            <label>
              <span className={etiqueta}>Fecha de la lesión</span>
              <input
                name="fechaInicio"
                type="date"
                defaultValue={hoy}
                max={hoy}
                required
                className={campo}
              />
            </label>
            <label>
              <span className={etiqueta}>Regreso (si ya volvió)</span>
              <input name="fechaRegreso" type="date" max={hoy} className={campo} />
            </label>
          </div>
          <Button type="submit" className="w-full sm:w-auto" disabled={guardar.pendiente}>
            {guardar.pendiente ? "Guardando…" : "Guardar lesión"}
          </Button>
        </form>
      </Desplegable>
      <MensajeAccion
        exito={guardar.exito ? "Lesión guardada." : null}
        error={guardar.error}
        reservarAltura={false}
      />
    </section>
  );
}

function Lesion({ lesion, children }: { lesion: LesionDTO; children?: React.ReactNode }) {
  return (
    <div className="min-w-0 flex-1 text-sm">
      <p className="flex flex-wrap items-center gap-2 font-semibold">
        {ETIQUETA_ZONA_LESION[lesion.zona] ?? lesion.zona}
        {children}
      </p>
      <p className="break-words">{lesion.descripcion}</p>
      <p className="text-xs text-muted">{origen(lesion)}</p>
      <p className="text-xs text-muted">
        Desde el <FechaCalendario iso={lesion.fechaInicio} formato={FECHA} />
        {lesion.fechaRegreso && (
          <>
            {" "}
            · regresó el <FechaCalendario iso={lesion.fechaRegreso} formato={FECHA} />
          </>
        )}
      </p>
    </div>
  );
}

function Eliminar({
  jugadorId,
  registroId,
  nombre,
  pregunta,
  detalle,
  envio,
}: {
  jugadorId: string;
  registroId: string;
  nombre: string;
  pregunta: string;
  detalle: string;
  envio: Envio;
}) {
  const { confirmar, dialogo } = useConfirmacion();
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const acepta = await confirmar({ titulo: pregunta, detalle, confirmar: "Eliminar" });
        if (acepta) envio.enviarFormulario(form);
      }}
    >
      {dialogo}
      <input type="hidden" name="jugadorId" value={jugadorId} />
      <input type="hidden" name="registroId" value={registroId} />
      <button
        type="submit"
        aria-label={nombre}
        title="Eliminar"
        disabled={envio.pendiente}
        className="flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-alerta disabled:opacity-50"
      >
        <Trash2 className="h-4 w-4" aria-hidden />
      </button>
    </form>
  );
}

/** Formulario plegado: en el celular, primero los datos y después la carga. */
function Desplegable({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <details className="group rounded-xl border border-subtle">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
        <Plus
          className="h-4 w-4 text-pitch transition-transform group-open:rotate-45"
          aria-hidden
        />
        {titulo}
      </summary>
      <div className="border-t border-subtle p-3">{children}</div>
    </details>
  );
}
