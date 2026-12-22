import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Hourglass } from "lucide-react";
import { panelPorRol, requireAuthContext } from "@/lib/auth/session";
import { obtenerMiEsperaDeVinculo } from "@/services/vinculo.service";
import { emailVerificadoDe } from "@/services/recuperacion.service";
import { logoutAction } from "@/actions/auth.actions";
import { BannerVerificarEmail } from "@/components/auth/BannerVerificarEmail";
import { CambiarPasswordForm } from "@/components/cuenta/CambiarPasswordForm";
import { Button } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Esperando a la escuela",
  robots: { index: false },
};

/**
 * Lo único que ve una familia que se vinculó a un jugador ya existente mientras la
 * escuela no la confirma: nada del jugador, solo el código que ella misma escribió,
 * y la gestión de su propia cuenta.
 */
export default async function EsperandoConfirmacionPage({
  searchParams,
}: {
  searchParams: Promise<{ revisado?: string }>;
}) {
  const ctx = await requireAuthContext({ permitirVinculoPendiente: true });
  const espera = ctx.rol === "JUGADOR" ? await obtenerMiEsperaDeVinculo(ctx) : null;
  if (!espera) redirect(panelPorRol(ctx.rol));

  const [{ revisado }, correoVerificado] = await Promise.all([
    searchParams,
    emailVerificadoDe(ctx.userId),
  ]);

  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        <div className="rounded-2xl border border-subtle bg-surface p-6 text-center">
          <Hourglass className="mx-auto h-10 w-10 text-brand" aria-hidden />
          <h1 className="mt-3 font-display text-2xl italic uppercase">
            Falta que la escuela te confirme
          </h1>
          <p className="mt-3 text-sm text-muted">
            Tu cuenta quedó creada
            {espera.porInscripcion && " porque un entrenador inscribió al jugador"}.{" "}
            {espera.escuelaNombre} debe confirmar que eres el padre, la madre o el
            acudiente del jugador
            {espera.codigos.length > 0 && (
              <>
                {" "}
                con código{" "}
                <span className="font-mono font-semibold text-foreground">
                  {espera.codigos.join(", ")}
                </span>
              </>
            )}
            .
          </p>
          <p className="mt-3 text-sm text-muted">
            Hasta entonces <b>no puedes ver nada del jugador</b>: ni su carta, foto,
            datos de salud, estadísticas, agenda, mensajes o pagos, ni autorizar o
            cargar información. Si se demora, habla con la escuela.
          </p>
          {correoVerificado ? (
            <p className="mt-3 text-sm text-muted">
              Tu correo ya está verificado: solo falta la escuela.
            </p>
          ) : (
            <p className="mt-3 text-sm font-semibold">
              Te falta un paso: verifica tu correo aquí abajo. La escuela solo puede
              confirmarte cuando esté verificado.
              <span className="mt-1 block font-normal text-muted">
                {espera.porInscripcion
                  ? "Si el correo está mal escrito, avisa a la escuela para que rechace la solicitud y te inscriba de nuevo."
                  : "Si escribiste mal el correo, pide a la escuela que rechace la solicitud y vuelve a registrarte."}
              </span>
            </p>
          )}
          <p className="mt-3 text-sm text-muted">
            {espera.porInscripcion
              ? "Si la escuela no la confirma, pídele que te inscriba de nuevo."
              : "Si la escuela no la confirma (por ejemplo, por un código mal escrito), puedes volver a registrarte con este mismo correo y contraseña."}
          </p>
          {revisado && (
            <p className="mt-3 text-sm font-semibold" role="status">
              La escuela todavía no ha confirmado tu cuenta.
            </p>
          )}
          <p className="mt-4 text-sm">
            <Link
              href="/esperando-confirmacion?revisado=1"
              className="font-semibold underline"
            >
              Ver si ya me confirmaron
            </Link>
          </p>
        </div>

        <BannerVerificarEmail verificado={correoVerificado} />
        <CambiarPasswordForm />

        <p className="text-center text-sm">
          <Link href="/legal" className="font-semibold underline">
            Política de datos y condiciones
          </Link>
        </p>
        <form action={logoutAction} className="text-center" suppressHydrationWarning>
          <Button variant="ghost" type="submit">
            Cerrar sesión
          </Button>
        </form>
      </div>
    </main>
  );
}
