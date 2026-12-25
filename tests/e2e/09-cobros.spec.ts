import { test, expect, type Page } from "@playwright/test";
import { login } from "./helpers";
import { hoyISO } from "../../src/lib/fecha-calendario";

// Cobros de punta a punta: la plata entra por un solo camino (siempre queda un
// pago), anular deja la cuota cobrable otra vez, la escuela ve de quién es cada
// pago y la familia ve a dónde pagar.

const PERIODO = "2031-01";
const DATOS_PAGO = "Nequi 300 000 0000 (cuenta de prueba)";

async function logout(page: Page) {
  await page.goto("/api/salir");
  await page.waitForURL(/\/login/, { timeout: 15000 });
}

async function filaDeLaCuota(page: Page) {
  await page.goto(`/escuela/membresias?periodo=${PERIODO}`);
  return page.getByRole("row").filter({ hasText: "García, Lucas" });
}

test("la escuela cobra, anula y vuelve a cobrar; la familia sabe a dónde pagar", async ({
  page,
}) => {
  // Recorre tres sesiones y una decena de pantallas.
  test.slow();
  await login(page, "escuela@demo.app", "Demo1234!");

  // La escuela publica cómo pagarle.
  await page.goto("/escuela/pagos");
  await page.getByLabel("Datos de pago").fill(DATOS_PAGO);
  await page.getByRole("button", { name: "Guardar datos" }).click();
  await expect(page.getByText("Datos de pago guardados.")).toBeVisible({ timeout: 15000 });

  // Desactivar un precio no tiene vuelta atrás: pregunta, y cancelar lo deja como está.
  await page.goto("/escuela/aranceles");
  await page.getByLabel("Monto").fill("76543");
  await page.getByRole("button", { name: "Agregar precio" }).click();
  const precio = page.getByRole("row").filter({ hasText: "76.543" });
  await expect(precio.getByText("Activo", { exact: true })).toBeVisible({ timeout: 15000 });
  const pregunta = page.getByRole("alertdialog", { name: "¿Desactivar este precio?" });
  await precio.getByRole("button", { name: "Desactivar" }).click();
  await pregunta.getByRole("button", { name: "Cancelar" }).click();
  await expect(pregunta).toHaveCount(0);
  await expect(precio.getByText("Activo", { exact: true })).toBeVisible();
  await precio.getByRole("button", { name: "Desactivar" }).click();
  await pregunta.getByRole("button", { name: "Desactivar" }).click();
  await expect(precio.getByText("Inactivo", { exact: true })).toBeVisible({ timeout: 15000 });

  // Crea la cuota.
  await page.goto("/escuela/membresias");
  await page.locator("#jugador-cobro").fill("García");
  await page.getByRole("button", { name: "García, Lucas" }).click();
  await page.locator("#periodo-cobro").fill(PERIODO);
  await page.locator("#monto-cobro").fill("80000");
  await page.getByRole("button", { name: "Guardar cuota" }).click();
  await expect(page.getByText("Cuota guardada.")).toBeVisible({ timeout: 15000 });

  // La cobra desde la tabla: queda pagada y con su medio.
  let fila = await filaDeLaCuota(page);
  await fila.getByRole("button", { name: "Cobrar", exact: true }).click();
  await fila.getByLabel("Medio de pago").selectOption("NEQUI");
  await fila.getByRole("button", { name: /^Cobrar \S/ }).click();
  await expect(fila.getByText("Pagada", { exact: true })).toBeVisible({ timeout: 15000 });
  await expect(fila.getByText("· Nequi")).toBeVisible();

  // Ese cobro está en Pagos, con el nombre del jugador.
  await page.goto("/escuela/pagos?estado=APROBADO");
  await expect(page.getByRole("button", { name: /Lucas García/ }).first()).toBeVisible();

  // Anular pide motivo y deja la cuota cobrable otra vez.
  fila = await filaDeLaCuota(page);
  await fila.getByRole("button", { name: "Anular cobro" }).click();
  await fila.getByLabel("Motivo de la anulación").fill("Cobro de prueba");
  await fila.getByRole("button", { name: "Confirmar anulación" }).click();
  await expect(fila.getByRole("button", { name: "Cobrar", exact: true })).toBeVisible({
    timeout: 15000,
  });
  await logout(page);

  // La familia ve a dónde pagar y reporta esa cuota.
  await login(page, "jugador@demo.app", "Demo1234!");
  await page.goto("/jugador/pagos");
  await expect(page.getByText(DATOS_PAGO)).toBeVisible();
  await page.locator("label").filter({ hasText: PERIODO }).getByRole("checkbox").check();
  // Primero con un monto que no cierra: el error no puede borrar lo marcado.
  await page.locator("#fechaPago").fill(hoyISO());
  await page.getByPlaceholder("Monto").fill("1000");
  await page.getByRole("button", { name: "Reportar pago" }).click();
  await expect(page.getByText(/no coincide con lo que suman/)).toBeVisible({ timeout: 15000 });
  await expect(page.locator("label").filter({ hasText: PERIODO }).getByRole("checkbox")).toBeChecked();
  await page.getByPlaceholder("Monto").fill("80000");
  await page.getByRole("button", { name: "Reportar pago" }).click();
  await expect(page.getByText("Reportado. La escuela lo va a revisar.")).toBeVisible({
    timeout: 15000,
  });
  await logout(page);

  // La escuela lo aprueba sabiendo de quién es.
  await login(page, "escuela@demo.app", "Demo1234!");
  fila = await filaDeLaCuota(page);
  await fila.getByRole("link", { name: "Revisar en Pagos" }).click();
  await page.getByRole("button", { name: /Lucas García/ }).first().click();
  await page.getByRole("button", { name: "Aprobar", exact: true }).click();
  await expect(page.getByText("No hay pagos")).toBeVisible({ timeout: 15000 });
  fila = await filaDeLaCuota(page);
  await expect(fila.getByText("Pagada", { exact: true })).toBeVisible();
});
