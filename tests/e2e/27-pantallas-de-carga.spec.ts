import { test, expect } from "@playwright/test";
import { login } from "./helpers";

// Con una conexión lenta, cada toque se nota al instante: las secciones muestran su
// pantalla de carga y los detalles, la barra de arriba. El gráfico llega al verse.

test("con señal lenta, el DT ve que la app está cargando", async ({ page }) => {
  await login(page, "dt@demo.app", "Demo1234!");
  await page.waitForLoadState("networkidle");

  // Lo que se pide al navegar tarda; lo que ya se precargó, no.
  await page.route(/_rsc=/, async (ruta) => {
    if (!ruta.request().headers()["next-router-prefetch"]) {
      await new Promise((r) => setTimeout(r, 1500));
    }
    await ruta.continue();
  });
  const cargando = page.getByRole("status").filter({ hasText: "Cargando…" });

  await page.getByRole("link", { name: "Plantilla" }).first().click();
  await expect(cargando).toBeVisible({ timeout: 1000 });
  await expect(page.getByRole("heading", { level: 1, name: "Plantilla" })).toBeVisible();
  await expect(cargando).toHaveCount(0);

  await page.locator('a[href^="/dt/jugadores/"]').first().click();
  await expect(cargando).toBeVisible({ timeout: 1000 });
  await expect(page).toHaveURL(/\/dt\/jugadores\//);
  await expect(cargando).toHaveCount(0);
});

test("el gráfico de evolución se dibuja al llegar a él", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, "jugador@demo.app", "Demo1234!");
  await page.goto("/jugador");
  await page.waitForLoadState("networkidle");
  await expect(page.locator(".recharts-surface")).toHaveCount(0);

  await page.getByText("Cargando el gráfico…").scrollIntoViewIfNeeded();
  await expect(page.locator(".recharts-line-curve").first()).toBeVisible();
});
