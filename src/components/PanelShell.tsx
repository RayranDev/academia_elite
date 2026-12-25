import { cache } from "react";
import { logoutAction } from "@/actions/auth.actions";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/Button";
import { Sidebar, type NavItem } from "@/components/shell/Sidebar";
import { TabBarMovil } from "@/components/shell/TabBarMovil";
import { BarraNavegacion } from "@/components/shell/BarraNavegacion";
import { SplashScreen } from "@/components/shell/SplashScreen";
import { ThemeToggle } from "@/components/shell/ThemeToggle";
import { NotificacionesMenu } from "@/components/shell/NotificacionesMenu";
import { AvisoImportante } from "@/components/shell/AvisoImportante";
import { getAuthContext } from "@/lib/auth/session";
import { listarMisNotificaciones } from "@/services/notificacion.service";
import type { Rol } from "@/types";

const ETIQUETA_ROL: Record<Rol, string> = {
  SUPER_ADMIN: "Súper Admin",
  ESCUELA_ADMIN: "Administrador de escuela",
  DT: "Director técnico",
  JUGADOR: "Jugador / Familia",
};

/** Las piden dos componentes del shell; se leen una sola vez por render. */
const misNotificaciones = cache(async () => {
  const ctx = await getAuthContext();
  return ctx ? listarMisNotificaciones(ctx) : [];
});

/*
 * Componentes aparte, y no un `await` en `PanelShell`: así React arma la página al mismo
 * tiempo que las notificaciones, en vez de esperarlas para recién empezar.
 */
async function AvisoDelPanel() {
  return <AvisoImportante notificaciones={await misNotificaciones()} />;
}

async function MenuDelPanel() {
  return <NotificacionesMenu inicial={await misNotificaciones()} />;
}

export function PanelShell({
  rol,
  nombre,
  navItems,
  base,
  marca,
  escudoUrl,
  children,
}: {
  rol: Rol;
  nombre: string;
  navItems: NavItem[];
  base: string;
  marca?: string;
  escudoUrl?: string | null;
  children: React.ReactNode;
}) {
  // En móvil TODOS los roles usan la barra inferior (el pulgar llega abajo, no
  // arriba). Reemplaza al desplegable de arriba, que no era intuitivo. En
  // escritorio se sigue viendo el aside lateral. (Origen DT: PLAN-UX-DT PR-2 B6.)
  const conTabBar = true;

  return (
    <div className="flex min-h-dvh flex-col">
      <BarraNavegacion />
      <SplashScreen marca={marca} />
      <div className="contents print:hidden">
        <AvisoDelPanel />
      </div>
      {/* `print:hidden`: un recibo o un estado de cuenta se imprimen sin la app alrededor. */}
      <header className="flex items-center justify-between border-b border-subtle bg-surface px-4 py-3 sm:px-6 print:hidden">
        <div className="flex items-center gap-3">
          {escudoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={escudoUrl}
              alt=""
              className="h-9 w-9 rounded-md object-contain"
            />
          ) : null}
          <div className="leading-tight">
            <p className="text-xs font-bold uppercase tracking-widest text-brand">
              {marca ?? "Academia Élite"}
            </p>
            <p className="text-xs text-muted">{ETIQUETA_ROL[rol]}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 sm:gap-4">
          <ThemeToggle />
          <MenuDelPanel />
          <span className="hidden text-sm text-muted sm:inline">
            Hola, <span className="text-foreground">{nombre}</span>
          </span>
          {/* suppressHydrationWarning: algunas extensiones del navegador inyectan
              atributos en los <form> (p. ej. __gcruniqueid) antes de hidratar. */}
          <form action={logoutAction} suppressHydrationWarning>
            <Button variant="ghost" size="sm" type="submit">
              Salir
            </Button>
          </form>
        </div>
      </header>

      <div className="flex flex-1 flex-col md:flex-row">
        <div className="contents print:hidden">
          <Sidebar items={navItems} base={base} ocultarMovil={conTabBar} />
        </div>
        <main
          // `min-w-0`: sin esto un hijo flex no baja de su contenido y una tabla ancha
          // ensancha TODA la página; así el desplazamiento queda dentro de su contenedor.
          className={cn("min-w-0 flex-1 p-4 sm:p-6", conTabBar && "pb-20 md:pb-6")}
        >
          {children}
        </main>
      </div>

      {conTabBar && (
        <div className="contents print:hidden">
          <TabBarMovil items={navItems} base={base} />
        </div>
      )}
    </div>
  );
}
