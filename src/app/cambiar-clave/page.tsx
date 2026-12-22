import type { Metadata } from "next";
import Link from "next/link";
import { KeyRound } from "lucide-react";
import { requireCambioDeClave } from "@/lib/auth/session";
import { logoutAction } from "@/actions/auth.actions";
import { CambiarPasswordForm } from "@/components/cuenta/CambiarPasswordForm";
import { Button } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Crea tu contraseña",
  robots: { index: false },
};

/**
 * Primer ingreso con contraseña temporal: quien la entregó la vio, así que no se
 * entra a nada hasta poner una propia.
 */
export default async function CambiarClavePage() {
  await requireCambioDeClave();

  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        <div className="text-center">
          <KeyRound className="mx-auto h-10 w-10 text-brand" aria-hidden />
          <h1 className="mt-3 font-display text-2xl italic uppercase">
            Crea tu contraseña
          </h1>
          <p className="mt-2 text-sm text-muted">
            Entraste con una contraseña temporal que otra persona conoce. Pon una
            tuya para continuar.
          </p>
        </div>
        <CambiarPasswordForm temporal />
        <p className="text-center text-sm">
          <Link href="/recuperar" className="font-semibold underline">
            No tengo la contraseña temporal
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
