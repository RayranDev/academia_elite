import { test, expect, type Page } from "@playwright/test";
import { login } from "./helpers";

// Informe de progreso: la escuela lo abre, el DT deja un comentario, la familia
// lo ve, y nadie puede pedir el de un jugador que no le corresponde.

async function logout(page: Page) {
  await page.goto("/api/salir");
  await page.waitForURL(/\/login/, { timeout: 15000 });
}

test("el informe llega a la familia con el comentario del DT y no se cruza", async ({ page }) => {
  test.slow();
  const comentario = `Mejoró la concentración ${Date.now()}`;

  await login(page, "escuela@demo.app", "Demo1234!");
  await page.goto("/escuela/jugadores?q=Lucas");
  const enlace = page.getByRole("link", { name: "Informe de Lucas García" });
  const href = await enlace.getAttribute("href");
  const jugadorId = href!.split("/")[3]!;
  await enlace.click();
  await expect(page.getByRole("heading", { name: "Lucas García" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Asistencia" })).toBeVisible();

  await page.goto("/escuela/jugadores");
  const ajeno = (
    await page
      .getByRole("link", { name: /^Informe de (?!Lucas García)/ })
      .first()
      .getAttribute("href")
  )!.split("/")[3]!;
  await logout(page);

  await login(page, "dt@demo.app", "Demo1234!");
  await page.goto(`/dt/jugadores/${jugadorId}`);
  await page.getByRole("link", { name: "Informe de progreso" }).click();
  await page.getByLabel("Comentario para la familia").fill(comentario);
  await page.getByRole("button", { name: "Agregar al informe" }).click();
  await expect(page.getByText("Comentario guardado.")).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole("listitem").filter({ hasText: comentario })).toBeVisible();
  await logout(page);

  // Según qué pruebas corrieron antes, a la familia le aparece el modal de avisos
  // importantes (AvisoImportante.tsx), que tapa la pantalla: se cierra si sale.
  const avisos = page.getByRole("dialog", { name: "Avisos importantes" });
  await page.addLocatorHandler(avisos, async () => {
    await avisos.getByRole("button", { name: "Aceptar" }).click();
  });
  await login(page, "jugador@demo.app", "Demo1234!");
  await page.getByRole("link", { name: "Ver el informe de progreso para imprimir" }).click();
  await expect(page.getByRole("heading", { name: "Lucas García" })).toBeVisible();
  await expect(page.getByText(comentario)).toBeVisible();
  await expect(page.getByLabel("Comentario para la familia")).toHaveCount(0);

  await page.goto(`/jugador/informe?jugadorId=${ajeno}`);
  await expect(page.getByRole("heading", { name: "Esta jugada no existe" })).toBeVisible();
});
