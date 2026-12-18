import { cn } from "@/lib/cn";

// `cn` solo concatena: con `p-6` y `p-0` juntas gana `p-6` por orden en el CSS.
// El relleno por defecto se omite cuando quien usa la tarjeta pide el suyo.
const PIDE_RELLENO = /(^|\s)p-\d/;

export function Card({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-subtle bg-surface shadow-lg shadow-black/20",
        !PIDE_RELLENO.test(className ?? "") && "p-6",
        className,
      )}
      {...props}
    />
  );
}
