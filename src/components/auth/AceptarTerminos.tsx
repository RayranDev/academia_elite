import Link from "next/link";
import { DECLARACION_ACUDIENTE, TERMINOS_VERSION } from "@/lib/legal";

/**
 * Las dos casillas obligatorias de los formularios de familia: declaración de ser
 * el acudiente y aceptación de las condiciones y la Política de Tratamiento de
 * Datos. `required` valida en el cliente; el schema de registro exige "on" en el
 * servidor y ambas se guardan con fecha y versión.
 */
export function AceptarTerminos() {
  return (
    <fieldset className="space-y-2">
      <legend className="sr-only">Declaración y autorización</legend>
      <Casilla name="declaraAcudiente">{DECLARACION_ACUDIENTE}</Casilla>
      <Casilla name="aceptaTerminos">
        Acepto las condiciones de las cuentas de familia y autorizo el tratamiento
        de mis datos y los de mi hijo/a menor de edad conforme a la{" "}
        <Link
          href="/legal"
          target="_blank"
          className="font-semibold text-pitch hover:underline"
        >
          Política de Tratamiento de Datos y Habeas Data
        </Link>{" "}
        (versión {TERMINOS_VERSION}).
      </Casilla>
    </fieldset>
  );
}

/**
 * Solo la declaración de acudiente, para quien suma a otro hijo a una cuenta que ya
 * aceptó la Política: la declaración se firma de nuevo por cada menor.
 */
export function DeclaracionAcudiente() {
  return (
    <Casilla name="declaraAcudiente">{DECLARACION_ACUDIENTE}</Casilla>
  );
}

function Casilla({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <label className="flex items-start gap-2 text-xs text-muted">
      <input
        type="checkbox"
        name={name}
        required
        className="mt-0.5 accent-[color:var(--brand)]"
      />
      <span>{children}</span>
    </label>
  );
}
