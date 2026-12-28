import { expect, test } from "@playwright/test";
import { login } from "./helpers";

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

test("la escuela importa la plantilla y ve el resultado o el motivo del rechazo", async ({
  page,
}) => {
  // La segunda escuela demo: a esta altura la primera agotó el tope de ingresos.
  await login(page, "elite-admin@demo.app", "Demo1234!");
  await page.goto("/escuela/jugadores");
  const plantilla = await page.request.get("/api/plantilla-jugadores");
  expect(plantilla.status()).toBe(200);

  await page.getByRole("button", { name: "Importar Excel" }).click();
  const dialogo = page.getByRole("dialog");
  const archivo = dialogo.locator('input[type="file"]');

  await archivo.setInputFiles({
    name: "roto.xlsx",
    mimeType: XLSX,
    buffer: Buffer.from("esto no es un Excel"),
  });
  await dialogo.getByRole("button", { name: "Importar", exact: true }).click();
  await expect(dialogo.getByRole("alert")).toBeVisible();

  await archivo.setInputFiles({
    name: "plantilla.xlsx",
    mimeType: XLSX,
    buffer: await plantilla.body(),
  });
  await dialogo.getByRole("button", { name: "Importar", exact: true }).click();
  await expect(dialogo.getByRole("status")).toHaveText(
    "1 creados · 0 omitidos · 0 con error",
  );
  await expect(dialogo.getByRole("alert")).toHaveCount(0);
});
