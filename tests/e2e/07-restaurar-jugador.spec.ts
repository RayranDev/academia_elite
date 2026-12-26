import { test, expect } from "@playwright/test";
import { Client } from "pg";
import { login } from "./helpers";

// Restaurar un jugador eliminado siempre dice qué pasó, salga bien o mal.
// Va antes del spec 08, que cambia la contraseña de `admin@demo.app`.

/** Solo en el schema aislado `e2e`, nombrado en cada consulta. */
async function consultar<T extends Record<string, unknown>>(sql: string, valores: unknown[] = []) {
  const client = new Client({
    connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  });
  await client.connect();
  try {
    return (await client.query<T>(sql, valores)).rows;
  } finally {
    await client.end();
  }
}

test("restaurar a un jugador muestra el error y también el resultado", async ({ page }) => {
  const [jugador] = await consultar<{ id: string; escuelaId: string; estado: string }>(
    `SELECT "id", "escuelaId", "estado" FROM "e2e"."Jugador" WHERE "apellido" = 'Vega'`,
  );
  await consultar(`UPDATE "e2e"."Jugador" SET "estado" = 'ELIMINADO' WHERE "id" = $1`, [jugador.id]);

  try {
    await login(page, "admin@demo.app", "Demo1234!");
    await page.goto(`/admin/escuelas/${jugador.escuelaId}?q=Vega&estado=ELIMINADO`);
    await page.getByRole("button", { name: "Entrar en soporte" }).click();
    await page.getByRole("dialog").getByRole("textbox").fill("Pedido de la escuela");
    await page.getByRole("button", { name: "Iniciar soporte" }).click();

    // En solo lectura se rechaza, y el motivo queda junto al botón.
    const fila = page.getByRole("listitem").filter({ hasText: "Vega" });
    await fila.getByRole("button", { name: "Restaurar" }).click();
    await expect(fila.getByRole("alert")).toContainText("solo lectura", { timeout: 15000 });

    await page.getByRole("button", { name: "Habilitar escritura" }).click();
    await page.getByPlaceholder("Motivo del cambio a escritura").fill("Restaurar pedido");
    await page.getByRole("button", { name: "Habilitar", exact: true }).click();
    await expect(page.getByText("escritura habilitada")).toBeVisible({ timeout: 15000 });

    // La fila sale de la lista de eliminados; el aviso queda.
    await fila.getByRole("button", { name: "Restaurar" }).click();
    await expect(page.getByText(/Vega volvió a la lista como inactivo/)).toBeVisible({
      timeout: 15000,
    });
    await expect(fila).toHaveCount(0, { timeout: 15000 });

    await page.getByRole("button", { name: "Finalizar" }).click();
    await expect(page.getByRole("button", { name: "Finalizar" })).toHaveCount(0, { timeout: 15000 });
  } finally {
    await consultar(`UPDATE "e2e"."Jugador" SET "estado" = $2 WHERE "id" = $1`, [
      jugador.id,
      jugador.estado,
    ]);
  }
});
