import Link from "next/link";
import { PlayerCard } from "@/components/cards/PlayerCard";
import { Button } from "@/components/ui/Button";
import { cartaDemo } from "@/lib/carta-demo";

/**
 * Portada. La entrada es CSS (`.entrada`) y no framer-motion: con framer el
 * HTML del servidor llegaba con el titular invisible hasta que cargaba el
 * JavaScript, y eso retrasaba lo primero que ve el visitante (y que mide Google).
 */
export function Hero() {
  return (
    <section className="relative overflow-hidden px-6 pb-20 pt-24">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          background:
            "radial-gradient(circle at 50% 0%, var(--color-pitch), transparent 60%)",
        }}
      />
      <div className="mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-2">
        <div>
          <p className="entrada text-xs font-bold uppercase tracking-[0.3em] text-pitch">
            Plataforma para academias de fútbol
          </p>
          <h1 className="entrada entrada-2 mt-3 text-4xl font-black italic uppercase leading-[0.95] sm:text-6xl">
            Convierte el esfuerzo
            <br />
            en una <span className="text-pitch">carta</span>
          </h1>
          <p className="entrada entrada-3 mt-5 max-w-md text-muted">
            Las evaluaciones físicas, técnicas y de mentalidad de tu escuela de
            fútbol se transforman en una carta con stats 1–99, niveles y evolución
            histórica. Además: asistencia, cobros e informes para las familias.
          </p>
          <div className="entrada entrada-4 mt-8 flex flex-wrap gap-3 whitespace-nowrap">
            <Link href="#contacto">
              <Button size="lg">Quiero mi academia</Button>
            </Link>
            <Link href="/login">
              <Button size="lg" variant="secondary">
                Iniciar sesión
              </Button>
            </Link>
          </div>
        </div>

        <div className="flex justify-center perspective-[1000px]">
          <PlayerCard data={cartaDemo("HEROE")} size="hero" interactive />
        </div>
      </div>
    </section>
  );
}
