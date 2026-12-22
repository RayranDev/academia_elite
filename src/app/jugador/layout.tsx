import type { CSSProperties } from "react";
import { redirect } from "next/navigation";
import { DomainError } from "@/lib/errors";
import { requirePanelUser, requireAuthContext } from "@/lib/auth/session";
import { obtenerBrandingTenant } from "@/services/escuela.service";
import { obtenerEstadoPolitica } from "@/services/politica.service";
import { PanelShell } from "@/components/PanelShell";
import { AvisoVerificarEmail } from "@/components/auth/AvisoVerificarEmail";
import { navJugador } from "@/lib/nav/jugador";
import { leerHijoActivo } from "@/lib/auth/cookie-hijo-activo";
import { resolverHijoActivo } from "@/services/hijo-activo.service";
import { SelectorHijo } from "@/components/jugador/SelectorHijo";

export default async function JugadorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // permitirBloqueado: una familia bloqueada por mora igual puede entrar acá
  // (el layout compartido), pero solo llega a ver contenido en
  // /jugador/mensajes — las demás páginas siguen bloqueándose solas con su
  // propio requireAuthContext() sin el flag (ver AGENTS.md, PENDIENTES).
  const user = await requirePanelUser("JUGADOR", { permitirBloqueado: true });
  // Compuerta de la Política (primer ingreso de cuentas del alta asistida): se
  // lee de la base, no del JWT, que no se refresca al aceptar. La pantalla
  // vive FUERA de /jugador a propósito, o este layout la redirigiría a sí misma.
  const politica = await obtenerEstadoPolitica(user.id);
  if (!politica.aceptada) redirect("/aceptar-politica");

  const ctx = await requireAuthContext({ permitirBloqueado: true });
  const branding = await obtenerBrandingTenant(ctx);
  const brandStyle = { ["--brand"]: branding.colorPrimario } as CSSProperties;
  const escudoUrl = branding.tieneEscudo
    ? `/api/archivos/escudo/${branding.escuelaId}`
    : null;
  // Bloqueado: el menú se reduce a Mensajes y Pagos (ver `navJugador`).
  const nav = navJugador(user.bloqueado);
  // Con más de un hijo confirmado, el selector; bloqueada solo ve Mensajes y Pagos,
  // que son de la cuenta. La cookie es una preferencia: se valida en el servidor.
  // Nunca rompe el panel: ante datos raros la familia sigue entrando (sin selector).
  const seleccion = user.bloqueado
    ? null
    : await resolverHijoActivo(ctx, await leerHijoActivo()).catch((e) => {
        if (e instanceof DomainError) return null;
        throw e;
      });

  return (
    <div style={brandStyle}>
      <PanelShell
        rol="JUGADOR"
        nombre={user.nombre}
        navItems={nav}
        base="/jugador"
        marca={branding.nombre}
        escudoUrl={escudoUrl}
      >
        <div className="contents print:hidden">
          <AvisoVerificarEmail />
        </div>
        {seleccion && seleccion.hijos.length > 1 && (
          <div className="contents print:hidden">
            <SelectorHijo hijos={seleccion.hijos} activoId={seleccion.activoId} />
          </div>
        )}
        {children}
      </PanelShell>
    </div>
  );
}
