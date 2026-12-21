import { test, expect, type Page } from "@playwright/test";

// El color lo elige cada escuela y puede ser cualquiera: las utilidades `*-brand`
// tienen que seguir leyéndose en los dos temas.
const COLORES = ["#000000", "#ffffff", "#1e3a8a", "#facc15", "#ff0000", "#3b82f6", "#4ade80"];
const FONDOS = ["--color-base", "--color-surface", "--color-surface-2"];

/** Menor contraste entre `text-brand` y los fondos del tema, por color de escuela. */
async function contrastes(page: Page, tema: "light" | "dark") {
  return page.evaluate(
    ({ tema, colores, fondos }) => {
      document.documentElement.dataset.tema = tema;
      const lienzo = document.createElement("canvas").getContext("2d", {
        willReadFrequently: true,
      })!;
      const luminancia = (color: string) => {
        lienzo.fillStyle = color;
        lienzo.fillRect(0, 0, 1, 1);
        const [r, g, b] = [...lienzo.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => {
          const c = v / 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      const raiz = getComputedStyle(document.documentElement);
      const luzFondos = fondos.map((f) => luminancia(raiz.getPropertyValue(f).trim()));

      return colores.map((escuela) => {
        const marco = document.createElement("div");
        marco.style.setProperty("--brand", escuela);
        const texto = marco.appendChild(document.createElement("span"));
        texto.className = "text-brand";
        document.body.appendChild(marco);
        const luz = luminancia(getComputedStyle(texto).color);
        marco.remove();
        const peor = Math.min(
          ...luzFondos.map((f) => (Math.max(luz, f) + 0.05) / (Math.min(luz, f) + 0.05)),
        );
        return { escuela, contraste: Math.round(peor * 100) / 100 };
      });
    },
    { tema, colores: COLORES, fondos: FONDOS },
  );
}

for (const tema of ["light", "dark"] as const) {
  test(`el color de la escuela se lee en tema ${tema}`, async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });

    const ilegibles = (await contrastes(page, tema)).filter((c) => c.contraste < 4.5);

    expect(ilegibles).toEqual([]);
  });
}

test("el pie de la portada enlaza el Instagram oficial en otra pestaña", async ({ page }) => {
  await page.goto("/");

  const enlace = page.locator("footer").getByRole("link", { name: /Instagram/ });

  await expect(enlace).toHaveAttribute("href", "https://www.instagram.com/academia_elite_lat/");
  await expect(enlace).toHaveAttribute("target", "_blank");
  await expect(enlace).toHaveAttribute("rel", "noopener noreferrer");
});
