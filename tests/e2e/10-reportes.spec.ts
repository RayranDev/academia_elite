import { test, expect, type Page } from "@playwright/test";
import { login } from "./helpers";

// Reportes de punta a punta: lo que se cobra aparece en el libro de caja y en el
// estado de cuenta, tiene recibo, se descarga en Excel y la familia ve el suyo.

const PERIODO = "2031-02";

async function logout(page: Page) {
  await page.goto("/api/salir");
  await page.waitForURL(/\/login/, { timeout: 15000 });
}

test("un cobro llega al libro de caja, al estado de cuenta y al recibo", async ({ page }) => {
  test.slow();
  await login(page, "escuela@demo.app", "Demo1234!");

  await page.goto("/escuela/membresias");
  await page.locator("#jugador-cobro").fill("García");
  await page.getByRole("button", { name: "García, Lucas" }).click();
  await page.locator("#periodo-cobro").fill(PERIODO);
  await page.locator("#monto-cobro").fill("80000");
  await page.getByRole("button", { name: "Guardar cuota" }).click();
  await expect(page.getByText("Cuota guardada.")).toBeVisible({ timeout: 15000 });

  await page.goto(`/escuela/membresias?periodo=${PERIODO}`);
  const fila = page.getByRole("row").filter({ hasText: "García, Lucas" });
  await fila.getByRole("button", { name: "Cobrar", exact: true }).click();
  await fila.getByLabel("Medio de pago").selectOption("NEQUI");
  await fila.getByRole("button", { name: /^Cobrar \S/ }).click();
  await expect(fila.getByText("Pagada", { exact: true })).toBeVisible({ timeout: 15000 });

  // Libro de caja del mes en curso.
  await page.goto("/escuela/reportes");
  const movimiento = page.getByRole("row").filter({ hasText: PERIODO });
  await expect(movimiento).toContainText("Lucas García");
  await expect(movimiento).toContainText("Nequi");

  const excel = await page.request.get("/api/reportes-export?tipo=caja");
  expect(excel.status()).toBe(200);
  expect(excel.headers()["content-type"]).toContain("spreadsheet");
  expect(excel.headers()["cache-control"]).toBe("no-store");

  await page.getByRole("link", { name: "Cartera por edades" }).click();
  await expect(page.getByText("al día de hoy")).toBeVisible();

  // Estado de cuenta y recibo.
  await page.getByRole("link", { name: "Estado de cuenta" }).click();
  await page.getByLabel("Jugador").fill("García");
  await page.getByRole("button", { name: "García, Lucas" }).click();
  await page.getByRole("button", { name: "Ver cuenta" }).click();
  await page
    .getByRole("listitem")
    .filter({ hasText: PERIODO })
    .getByRole("link", { name: /^Recibo N\.º \d{6}$/ })
    .click();
  await expect(page.getByRole("heading", { name: "Recibo de pago" })).toBeVisible({
    timeout: 15000,
  });
  await expect(page.getByText("No es una factura.")).toBeVisible();
  const rutaRecibo = new URL(page.url()).pathname;

  // Impreso sale solo el comprobante, sin la app alrededor.
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("header")).toBeHidden();
  await expect(page.getByRole("button", { name: "Imprimir o guardar PDF" })).toBeHidden();
  await expect(page.getByText("No es una factura.")).toBeVisible();
  await page.emulateMedia({ media: "screen" });
  await logout(page);

  // La familia ve el mismo cobro y su recibo, pero no los reportes de la escuela.
  await login(page, "jugador@demo.app", "Demo1234!");
  await page.goto("/jugador/pagos");
  await page
    .getByRole("listitem")
    .filter({ hasText: PERIODO })
    .getByRole("link", { name: /^Recibo N\.º \d{6}$/ })
    .click();
  await expect(page).toHaveURL(
    new RegExp(rutaRecibo.replace("/escuela/", "/jugador/")),
    { timeout: 15000 },
  );
  await expect(page.getByRole("heading", { name: "Recibo de pago" })).toBeVisible();
  expect((await page.request.get("/api/reportes-export?tipo=caja")).status()).toBe(404);
});
