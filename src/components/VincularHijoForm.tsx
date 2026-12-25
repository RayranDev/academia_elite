"use client";

import { useActionState, startTransition, type FormEvent } from "react";
import Link from "next/link";
import { vincularHijoAction } from "@/actions/registro.actions";
import { AceptarTerminos } from "@/components/auth/AceptarTerminos";
import { CamposPassword } from "@/components/auth/CamposPassword";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { ActionResult } from "@/lib/action-result";

const input =
  "w-full rounded-lg border border-subtle bg-surface-2 px-3 py-2 text-sm outline-none focus:border-pitch";

/**
 * Registro del padre que se vincula a un hijo YA creado por la escuela, con el
 * código de escuela y el código de jugador. Si los datos son incorrectos o el
 * jugador ya tiene un padre, no se crea ninguna cuenta y se avisa.
 */
export function VincularHijoForm() {
  const [state, action, pending] = useActionState<
    ActionResult<{ redirectTo: string }> | undefined,
    FormData
  >(vincularHijoAction, undefined);

  // Envío sin reiniciar el formulario: un error no borra lo escrito ni las casillas.
  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    startTransition(() => action(datos));
  }

  // Sin redirección automática: hay que leer que falta la confirmación.
  if (state?.ok) {
    return (
      <Card className="w-full max-w-md text-center">
        <h1 className="text-2xl font-display italic uppercase text-pitch">
          Cuenta creada
        </h1>
        <p className="mt-3 font-semibold" role="status">
          Falta que la escuela confirme que eres el acudiente.
        </p>
        <p className="mt-2 text-sm text-muted">
          Hasta entonces <b>no puedes ver nada del jugador</b>: ni su carta, foto,
          datos de salud, estadísticas, agenda, mensajes o pagos, ni autorizar o
          cargar información. La escuela ya recibió el aviso.
        </p>
        <p className="mt-2 text-sm font-semibold">
          Verifica tu correo con el código que te enviamos (te pediremos crear una
          contraseña nueva): la escuela solo puede confirmarte cuando esté verificado.
        </p>
        <Link
          href={state.data?.redirectTo ?? "/esperando-confirmacion"}
          className="mt-4 inline-block font-semibold text-pitch underline"
        >
          Entendido, ir a mi cuenta
        </Link>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-md">
      <div className="mb-5 text-center">
        <p className="text-xs font-bold uppercase tracking-widest text-pitch">
          Soy el padre / tutor
        </p>
        <h1 className="mt-1 text-2xl font-display italic uppercase">Vincular a mi hijo</h1>
        <p className="mt-1 text-xs text-muted">
          Pide a la escuela el <b>código de escuela</b> (por ejemplo{" "}
          <span className="font-mono">ESC-XXXXX</span>) y el <b>código del
          jugador</b> de tu hijo/a.
        </p>
      </div>

      <form action={action} onSubmit={enviar} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field name="codigoEscuela" label="Código de escuela" />
          <Field name="codigoJugador" label="Código del jugador" />
        </div>

        <p className="pt-2 text-xs font-bold uppercase text-muted">Tus datos (tutor)</p>
        <Field name="padreNombre" label="Tu nombre" />
        <Field name="padreEmail" label="Email" type="email" />
        <CamposPassword />

        <AceptarTerminos />

        {state && !state.ok && (
          <p className="text-sm text-alerta" role="alert">
            {state.error}
          </p>
        )}

        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending ? "Vinculando…" : "Vincular y crear cuenta"}
        </Button>
      </form>
    </Card>
  );
}

function Field({
  name,
  label,
  type = "text",
}: {
  name: string;
  label: string;
  type?: string;
}) {
  return (
    <div>
      <label htmlFor={name} className="mb-1 block text-xs text-muted">
        {label}
      </label>
      <input id={name} name={name} type={type} required className={input} />
    </div>
  );
}
