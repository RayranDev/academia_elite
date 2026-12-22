import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { panelPorRol, requireAuthContext } from "@/lib/auth/session";
import { obtenerEstadoBloqueo } from "@/services/cuenta.service";
import { obtenerPrivacidadDeMisJugadores } from "@/services/privacidad.service";
import { RetirarAutorizacion } from "@/components/privacidad/RetirarAutorizacion";

export const metadata: Metadata = {
  title: "Privacidad",
  robots: { index: false },
};

/**
 * La suspensión del acceso no quita el derecho a retirar autorizaciones. Acá no
 * hay nada más: ni carta, ni fotos, ni datos de salud.
 */
export default async function PrivacidadBloqueadaPage() {
  const ctx = await requireAuthContext({ permitirBloqueado: true });
  if (ctx.rol !== "JUGADOR") redirect(panelPorRol(ctx.rol));
  const estado = await obtenerEstadoBloqueo(ctx.userId);
  // Sin bloqueo, las autorizaciones se manejan en el perfil.
  if (!estado?.bloqueado) redirect("/jugador/perfil");

  const jugadores = await obtenerPrivacidadDeMisJugadores(ctx);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 p-4 py-8">
      <div className="text-center">
        <ShieldCheck className="mx-auto h-10 w-10 text-brand" aria-hidden />
        <h1 className="mt-3 font-display text-2xl italic uppercase">Privacidad</h1>
        <p className="mt-2 text-sm text-muted">
          Puedes retirar tus autorizaciones aunque el acceso esté suspendido. Para
          volver a otorgarlas necesitarás el acceso completo.
        </p>
      </div>
      {jugadores.map((j) => (
        <section
          key={j.jugadorId}
          aria-label={`Autorizaciones de ${j.nombre}`}
          className="space-y-3 rounded-2xl border border-subtle bg-surface p-4 text-sm"
        >
          <h2 className="text-lg font-bold">{j.nombre}</h2>
          <RetirarAutorizacion
            jugadorId={j.jugadorId}
            nombre={j.nombre}
            tipo="foto"
            autorizada={j.foto}
          />
          <RetirarAutorizacion
            jugadorId={j.jugadorId}
            nombre={j.nombre}
            tipo="salud"
            autorizada={j.salud}
          />
        </section>
      ))}
      <p className="text-center text-sm">
        <Link href="/legal" className="font-semibold underline">
          Política de datos
        </Link>
        {" · "}
        <Link href="/bloqueado" className="font-semibold underline">
          Volver
        </Link>
      </p>
    </main>
  );
}
