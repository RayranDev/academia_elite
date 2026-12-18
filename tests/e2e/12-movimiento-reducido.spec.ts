import { test, expect } from "@playwright/test";
import { login } from "./helpers";

// Con "reducir movimiento" activado, un primer render distinto al del servidor
// hacía fallar la hidratación (React #418): la página se volvía a montar y
// perdía el tema elegido.
test.use({ reducedMotion: "reduce" });

test("la portada hidrata sin errores con movimiento reducido", async ({ page }) => {
  const errores: string[] = [];
  page.on("pageerror", (error) => errores.push(error.message));

  await page.goto("/", { waitUntil: "networkidle" });

  expect(errores).toEqual([]);
  await expect(page.locator("html")).toHaveAttribute("data-tema", "light");
});

test("la ficha del jugador conserva el tema claro con movimiento reducido", async ({ page }) => {
  await login(page, "escuela@demo.app", "Demo1234!");
  await page.goto("/escuela/jugadores?q=Lucas");
  const href = await page.getByRole("link", { name: "Informe de Lucas García" }).getAttribute("href");
  const jugadorId = href!.split("/")[3]!;
  await page.goto("/api/salir");
  await page.waitForURL(/\/login/);
  await login(page, "dt@demo.app", "Demo1234!");

  const errores: string[] = [];
  page.on("pageerror", (error) => errores.push(error.message));
  await page.goto(`/dt/jugadores/${jugadorId}`, { waitUntil: "networkidle" });

  await expect(page.getByRole("heading", { name: "Historial de evaluaciones" })).toBeVisible();
  expect(errores).toEqual([]);
  await expect(page.locator("html")).toHaveAttribute("data-tema", "light");
});
