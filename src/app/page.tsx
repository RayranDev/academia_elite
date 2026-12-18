import type { Metadata } from "next";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { Hero } from "@/components/landing/Hero";
import { LiveDemo } from "@/components/landing/LiveDemo";
import { Features } from "@/components/landing/Features";
import { PreguntasFrecuentes } from "@/components/landing/PreguntasFrecuentes";
import { LeadForm } from "@/components/landing/LeadForm";
import { Footer } from "@/components/landing/Footer";
import { DatosEstructurados } from "@/components/seo/DatosEstructurados";
import { datosEstructuradosPortada, OPEN_GRAPH_BASE, SITIO } from "@/lib/seo";
import { urlPublicaBase } from "@/lib/url-publica";

export const metadata: Metadata = {
  title: SITIO.titulo,
  description: SITIO.descripcion,
  alternates: { canonical: "/" },
  openGraph: {
    ...OPEN_GRAPH_BASE,
    title: SITIO.titulo,
    description: SITIO.descripcion,
    url: "/",
  },
};

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <DatosEstructurados datos={datosEstructuradosPortada(urlPublicaBase())} />
      <LandingHeader />
      <main>
        <Hero />
        <LiveDemo />
        <Features />
        <PreguntasFrecuentes />
        <LeadForm />
      </main>
      <Footer />
    </div>
  );
}
