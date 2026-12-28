"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { DotsThree, X } from "@phosphor-icons/react";
import { cn } from "@/lib/cn";
import { ICONOS, esActivo, pesoIcono, type NavItem } from "@/components/shell/Sidebar";

/**
 * Barra inferior en móvil, para TODOS los roles. En el celular el pulgar llega
 * abajo, no arriba: la barra pone los 4 accesos principales al alcance y agrupa
 * el resto en "Más". Los 4 principales son las 4 PRIMERAS secciones del menú de
 * cada rol (mismo orden que el aside de escritorio). Targets ≥ 44px.
 */
const CANT_PRINCIPALES = 4;

export function TabBarMovil({
  items,
  base,
}: {
  items: NavItem[];
  base: string;
}) {
  const pathname = usePathname();
  const [abierto, setAbierto] = useState(false);
  const botonMas = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!abierto) return;
    function cerrarConEscape(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      setAbierto(false);
      botonMas.current?.focus();
    }
    document.addEventListener("keydown", cerrarConEscape);
    return () => document.removeEventListener("keydown", cerrarConEscape);
  }, [abierto]);

  const principales = items.slice(0, CANT_PRINCIPALES);
  const resto = items.slice(CANT_PRINCIPALES);
  const hayBadgeEnResto = resto.some((i) => (i.badge ?? 0) > 0);

  return (
    <>
      {abierto && (
        <div
          className="fixed inset-0 z-40 bg-overlay/50 md:hidden"
          onClick={() => setAbierto(false)}
          aria-hidden
        />
      )}

      {abierto && (
        <nav
          id="tabbar-mas"
          className="fixed inset-x-0 bottom-16 z-50 max-h-[60dvh] overflow-y-auto border-t border-subtle bg-surface p-2 md:hidden"
        >
          {resto.map((item) => (
            <ItemMenu
              key={item.href}
              item={item}
              activo={esActivo(pathname, item.href, base)}
              onNavegar={() => setAbierto(false)}
            />
          ))}
        </nav>
      )}

      <nav className="fixed inset-x-0 bottom-0 z-50 flex border-t border-subtle bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
        {principales.map((item) => (
          <ItemTab
            key={item.href}
            item={item}
            activo={esActivo(pathname, item.href, base)}
            onNavegar={() => setAbierto(false)}
          />
        ))}
        <button
          ref={botonMas}
          type="button"
          onClick={() => setAbierto((o) => !o)}
          aria-expanded={abierto}
          aria-controls="tabbar-mas"
          className={cn(
            "relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold",
            abierto ? "text-brand" : "text-muted",
          )}
        >
          {abierto ? (
            <X className="h-5 w-5" aria-hidden />
          ) : (
            <DotsThree weight="bold" className="h-5 w-5" aria-hidden />
          )}
          Más
          {hayBadgeEnResto && !abierto && (
            <span
              className="absolute right-[28%] top-2 h-2 w-2 rounded-full bg-alerta"
              aria-hidden
            />
          )}
        </button>
      </nav>
    </>
  );
}

function ItemTab({
  item,
  activo,
  onNavegar,
}: {
  item: NavItem;
  activo: boolean;
  onNavegar: () => void;
}) {
  const Icon = ICONOS[item.icon] ?? DotsThree;
  return (
    <Link
      href={item.href}
      onClick={onNavegar}
      aria-current={activo ? "page" : undefined}
      className={cn(
        "relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold",
        activo ? "text-brand" : "text-muted",
      )}
    >
      <Icon weight={pesoIcono(activo)} className="h-5 w-5" aria-hidden />
      {item.label}
      {item.badge != null && item.badge > 0 && (
        <span className="absolute right-[28%] top-2 h-2 w-2 rounded-full bg-alerta" aria-hidden />
      )}
    </Link>
  );
}

function ItemMenu({
  item,
  activo,
  onNavegar,
}: {
  item: NavItem;
  activo: boolean;
  onNavegar: () => void;
}) {
  const Icon = ICONOS[item.icon] ?? DotsThree;
  return (
    <Link
      href={item.href}
      onClick={onNavegar}
      aria-current={activo ? "page" : undefined}
      className={cn(
        "flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold",
        activo ? "bg-brand/15 text-brand" : "text-muted hover:text-foreground",
      )}
    >
      <Icon weight={pesoIcono(activo)} className="h-4 w-4 shrink-0" aria-hidden />
      <span>{item.label}</span>
      {item.badge != null && item.badge > 0 && (
        <span className="ml-auto rounded-full bg-alerta px-1.5 text-xs font-bold text-base">
          {item.badge}
        </span>
      )}
    </Link>
  );
}
