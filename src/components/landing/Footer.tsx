import Link from "next/link";
import { SITIO } from "@/lib/seo";

export function Footer() {
  return (
    <footer className="border-t border-subtle px-6 py-10 text-sm text-muted">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 sm:flex-row">
        <p className="font-black italic uppercase text-foreground">
          Academia Élite
        </p>
        <p className="text-center">
          Hecho para formar, no para rankear. Los niños nunca ven comparaciones
          entre ellos.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <a
            href={SITIO.instagram}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Instagram de Academia Élite (se abre en otra pestaña)"
            className="hover:text-foreground"
          >
            Instagram
          </a>
          <Link href="/legal" className="hover:text-foreground">
            Tratamiento de datos
          </Link>
          <Link href="/login" className="hover:text-foreground">
            Iniciar sesión
          </Link>
        </div>
      </div>
    </footer>
  );
}
