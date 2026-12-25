import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  capturarCarta,
  conFotoHorneada,
  FOTO_MASK,
  geometriaFundido,
} from "@/lib/cartas/mascara-foto";
import { SITIO } from "@/lib/seo";

function archivos(ruta: string): string[] {
  if (!statSync(ruta).isDirectory()) return [ruta];
  return readdirSync(ruta).flatMap((nombre) =>
    nombre === "generated" ? [] : archivos(path.join(ruta, nombre)),
  );
}

describe("dominio del sitio", () => {
  // El dominio equivocado que llegó a imprimirse en cada carta compartida.
  const AJENO = /academia-?elite\.app/i;

  it("la carta exportada usa el dominio propio", () => {
    expect(SITIO.dominio).toBe("academiaelite.co");
    const hub = readFileSync("src/components/jugador/HubHero.tsx", "utf8");
    expect(hub).toContain("{SITIO.dominio}");
  });

  it("el dominio equivocado no vuelve al código ni a los textos legales", () => {
    const revisados = ["src", "public", "docs/HABEAS-DATA.md", "docs/DECISIONES.md"]
      .flatMap(archivos)
      .filter((f) => /\.(tsx?|md|json|txt|html|webmanifest)$/.test(f));
    expect(revisados.filter((f) => AJENO.test(readFileSync(f, "utf8")))).toEqual([]);
  });
});

describe("foto al exportar la carta", () => {
  const foto = () =>
    ({
      src: "original",
      style: { webkitMaskImage: FOTO_MASK, maskImage: FOTO_MASK },
      decode: () => Promise.resolve(),
    }) as unknown as HTMLImageElement;

  const estado = (img: HTMLImageElement) => [img.src, img.style.maskImage];

  it("captura con la imagen fundida y sin máscara, y restaura", async () => {
    const img = foto();
    const durante = await conFotoHorneada(img, async () => estado(img), () => "fundida");
    expect(durante).toEqual(["fundida", "none"]);
    expect(estado(img)).toEqual(["original", FOTO_MASK]);
  });

  it("restaura aunque la captura falle", async () => {
    const img = foto();
    const captura = () => Promise.reject(new Error("sin lienzo"));
    await expect(conFotoHorneada(img, captura, () => "fundida")).rejects.toThrow("sin lienzo");
    expect(estado(img)).toEqual(["original", FOTO_MASK]);
  });

  it("si no puede fundirla, exporta la foto sin máscara en vez de perderla", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const img = foto();
    const durante = await conFotoHorneada(img, async () => estado(img), () => {
      throw new Error("canvas");
    });
    expect(durante).toEqual(["original", "none"]);
  });

  it("no pisa la foto si cambió durante la exportación (otro hijo)", async () => {
    const img = foto();
    await conFotoHorneada(
      img,
      async () => {
        img.src = "foto-del-otro-hijo";
      },
      () => "fundida",
    );
    expect(estado(img)).toEqual(["foto-del-otro-hijo", FOTO_MASK]);
  });

  it("la carta se captura en dos pasadas, ambas con la foto fundida", async () => {
    const img = foto();
    const nodo = { offsetWidth: 320, querySelector: () => img } as unknown as HTMLElement;
    const pasadas: unknown[] = [];
    await capturarCarta(
      nodo,
      async (_nodo, { pixelRatio }) => {
        pasadas.push([...estado(img), pixelRatio]);
        return "png";
      },
      () => "fundida",
    );
    expect(pasadas).toEqual([
      ["fundida", "none", 4],
      ["fundida", "none", 4],
    ]);
    expect(estado(img)).toEqual(["original", FOTO_MASK]);
  });

  it("el hub exporta por ese camino y remonta la carta al cambiar de hijo", () => {
    const hub = readFileSync("src/components/jugador/HubHero.tsx", "utf8");
    expect(hub).toContain("capturarCarta(cartaRef.current!, toPng)");
    expect(hub).not.toMatch(/maskImage|toPng\(/);
    // Si la foto no carga se avisa: la carta no se exporta sin ella.
    expect(hub).toContain("throw new FotoNoCargada()");
    const pagina = readFileSync("src/app/jugador/(secciones)/page.tsx", "utf8");
    expect(pagina).toContain("<HubHero key={hub.jugadorId}");
  });

  it("sin foto (avatar) solo captura", async () => {
    await expect(conFotoHorneada(null, async () => "png")).resolves.toBe("png");
  });

  it("la máscara de pantalla conserva su forma", () => {
    expect(FOTO_MASK).toBe(
      "radial-gradient(ellipse 82% 96% at 50% 36%, #000 62%, transparent 100%)",
    );
  });
});

describe("recorte y proporción de la foto fundida", () => {
  const caja = { ancho: 225, alto: 300 };

  it("una foto 3:4 en su caja 3:4 entra entera, con la elipse de la máscara", () => {
    const g = geometriaFundido({ ancho: 600, alto: 800 }, caja);
    expect(g.lienzo).toEqual({ ancho: 600, alto: 800 });
    expect(g.dibujo).toEqual({ x: 0, y: 0, ancho: 600, alto: 800 });
    expect(g.elipse).toMatchObject({ cx: 300, cy: 288, ry: 768 });
    expect(g.elipse.rx).toBeCloseTo(492);
  });

  it("una foto más ancha se recorta a los lados, centrada", () => {
    const g = geometriaFundido({ ancho: 600, alto: 600 }, caja);
    expect(g.lienzo).toEqual({ ancho: 600, alto: 800 });
    expect(g.dibujo).toEqual({ x: -100, y: 0, ancho: 800, alto: 800 });
  });

  it("una foto más alta se recorta por abajo, pegada arriba", () => {
    const g = geometriaFundido({ ancho: 300, alto: 600 }, caja);
    expect(g.lienzo).toEqual({ ancho: 300, alto: 400 });
    expect(g.dibujo).toEqual({ x: 0, y: 0, ancho: 300, alto: 600 });
  });

  it("sin medidas (foto sin cargar u oculta) no intenta dibujar", () => {
    expect(() => geometriaFundido({ ancho: 0, alto: 0 }, caja)).toThrow();
    expect(() => geometriaFundido({ ancho: 600, alto: 800 }, { ancho: 0, alto: 0 })).toThrow();
    expect(() => geometriaFundido({ ancho: 600, alto: 800 }, { ancho: 0, alto: 300 })).toThrow();
  });
});
