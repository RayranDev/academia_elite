import { test, expect } from "@playwright/test";
import { Client } from "pg";
import { login } from "./helpers";

// La sesión de soporte nace en solo lectura y se corta sola a los 60 minutos.
// Va antes del spec 08, que cambia la contraseña de `admin@demo.app`.

/** Solo en el schema aislado `e2e`, nombrado en cada consulta. */
async function consultar<T extends Record<string, unknown>>(sql: string) {
  const client = new Client({
    connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  });
  await client.connect();
  try {
    return (await client.query<T>(sql)).rows;
  } finally {
    await client.end();
  }
}

test("la sesión de soporte vence, lo avisa y deja de dar acceso", async ({ page }) => {
  const [escuela] = await consultar<{ id: string }>(
    `SELECT "escuelaId" AS id FROM "e2e"."Jugador" WHERE "apellido" = 'Vega'`,
  );
  await page.clock.install();
  await login(page, "admin@demo.app", "Demo1234!");
  await page.goto(`/admin/escuelas/${escuela.id}`);
  await page.getByRole("button", { name: "Entrar en soporte" }).click();
  const dialogo = page.getByRole("dialog");
  await expect(dialogo.getByRole("checkbox")).toHaveCount(0);
  await dialogo.getByRole("textbox").fill("Revisar un listado");
  await page.getByRole("button", { name: "Iniciar soporte" }).click();
  await expect(page.getByText(/solo lectura · Revisar un listado · se cierra a las \d\d:\d\d/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Descargar jugadores" })).toBeVisible();

  // Pasa una hora: en la base (lo que manda) y en el reloj del navegador.
  await consultar(
    `UPDATE "e2e"."SoporteSesion" SET "iniciadaEn" = "iniciadaEn" - interval '61 minutes'
     WHERE "finalizadaEn" IS NULL`,
  );
  await page.clock.fastForward("01:00:30");
  await expect(page.getByText(/se cerró a los 60 minutos/)).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole("link", { name: "Descargar jugadores" })).toHaveCount(0);
  const descarga = await page.request.get(`/api/jugadores-export?escuelaId=${escuela.id}`);
  expect(descarga.ok()).toBe(false);

  await page.getByRole("button", { name: "Entendido" }).click();
  await expect(page.getByText(/se cerró a los 60 minutos/)).toHaveCount(0);
});
