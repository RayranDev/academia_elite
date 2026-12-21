import { describe, expect, it } from "vitest";
import {
  datosEstructuradosEscuela,
  datosEstructuradosPortada,
  serializarJsonLd,
  SITIO,
} from "@/lib/seo";
import type { LandingPublicaDTO } from "@/lib/mappers/landing-publica";

const BASE = "https://www.ejemplo.co";

const escuela = {
  nombre: "Escuela Norte",
  slug: "norte",
  tieneEscudo: false,
  descripcion: null,
  email: null,
  instagramUrl: null,
  sedes: [{ nombre: "Sede sin dirección", direccion: null }],
} as LandingPublicaDTO;

describe("serializarJsonLd", () => {
  it("no deja cerrar la etiqueta script desde un texto de la escuela", () => {
    const salida = serializarJsonLd({ name: "</script><script>alert(1)" });

    expect(salida).not.toContain("<");
    expect(JSON.parse(salida).name).toBe("</script><script>alert(1)");
  });
});

describe("datosEstructuradosPortada", () => {
  it("declara la organización, el sitio y la aplicación con URL absolutas", () => {
    const grafo = datosEstructuradosPortada(BASE)["@graph"];

    expect(grafo.map((n) => n["@type"])).toEqual([
      "Organization",
      "WebSite",
      "SoftwareApplication",
    ]);
    expect(grafo.every((n) => n.url === `${BASE}/`)).toBe(true);
  });

  it("vincula la organización con su Instagram oficial", () => {
    const [organizacion] = datosEstructuradosPortada(BASE)["@graph"];

    expect(organizacion).toHaveProperty("sameAs", [
      "https://www.instagram.com/academia_elite_lat/",
    ]);
  });

  it("presenta el producto como plataforma, no como escuela", () => {
    expect(SITIO.titulo).toContain("Plataforma para escuelas");
  });
});

describe("datosEstructuradosEscuela", () => {
  it("no inventa lo que la escuela no cargó", () => {
    const datos = datosEstructuradosEscuela(BASE, escuela);

    expect(datos.url).toBe(`${BASE}/e/norte`);
    for (const campo of ["description", "logo", "email", "address", "sameAs"]) {
      expect(datos).not.toHaveProperty(campo);
    }
  });

  it("incluye contacto y direcciones cuando existen", () => {
    const datos = datosEstructuradosEscuela(BASE, {
      ...escuela,
      tieneEscudo: true,
      email: "hola@ejemplo.co",
      instagramUrl: "https://instagram.com/norte",
      sedes: [{ nombre: "Principal", direccion: "Calle 1 # 2-3" }],
    });

    expect(datos).toMatchObject({
      email: "hola@ejemplo.co",
      address: ["Calle 1 # 2-3"],
      sameAs: ["https://instagram.com/norte"],
      logo: `${BASE}/api/archivos/escudo-publico/norte`,
    });
  });
});
