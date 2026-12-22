import { test, expect } from "@playwright/test";
import { Client } from "pg";
import { login } from "./helpers";

// El Súper Admin borra el historial de salud de un jugador a pedido de la familia:
// solo con sesión de soporte que permita escribir, con motivo y confirmación.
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

test("borrar el historial de salud exige soporte con escritura y queda hecho", async ({
  page,
}) => {
  const [jugador] = await consultar<{ id: string; escuelaId: string }>(
    `UPDATE "e2e"."Jugador" SET "autorizaDatosSalud" = true, "saludDecididaPorFamiliaEn" = now(),
       "alergias" = 'Polen'
     WHERE "apellido" = 'Vega' RETURNING "id", "escuelaId"`,
  );
  await consultar(
    `INSERT INTO "e2e"."MedicionCorporal" ("id", "escuelaId", "jugadorId", "fecha", "pesoKg", "registradaPorId")
     VALUES ('e2e-borrado', $1, $2, '2026-01-10', 40, 'e2e')`,
    [jugador.escuelaId, jugador.id],
  );
  const quedan = () =>
    consultar<{ alergias: string | null; medidas: number }>(
      `SELECT "alergias", (SELECT count(*)::int FROM "e2e"."MedicionCorporal" m WHERE m."jugadorId" = j."id") AS medidas
       FROM "e2e"."Jugador" j WHERE j."id" = $1`,
      [jugador.id],
    );

  await login(page, "admin@demo.app", "Demo1234!");
  await page.goto(`/admin/escuelas/${jugador.escuelaId}?q=Vega`);
  await page.getByRole("button", { name: "Entrar en soporte" }).click();
  await page.getByRole("dialog").getByRole("textbox").fill("Pedido de la familia");
  await page.getByRole("button", { name: "Iniciar soporte" }).click();

  const abrir = async () => {
    await page.getByRole("button", { name: "Borrar salud" }).click();
    const dialogo = page.getByRole("dialog", { name: /^Borrar historial de salud/ });
    await dialogo.getByLabel(/^Motivo \(obligatorio\)/).fill("La madre lo pidió por correo");
    await dialogo.getByLabel(/Entiendo que no se puede deshacer/).check();
    await dialogo.getByRole("button", { name: "Borrar definitivamente" }).click();
    return dialogo;
  };

  // En solo lectura se rechaza y no cambia nada.
  let dialogo = await abrir();
  await expect(dialogo.getByRole("alert")).toContainText("solo lectura", { timeout: 15000 });
  await dialogo.getByRole("button", { name: "Cancelar" }).click();
  expect(await quedan()).toEqual([{ alergias: "Polen", medidas: 1 }]);

  await page.getByRole("button", { name: "Habilitar escritura" }).click();
  await page.getByPlaceholder("Motivo del cambio a escritura").fill("Borrado pedido");
  await page.getByRole("button", { name: "Habilitar", exact: true }).click();
  await expect(page.getByText("escritura habilitada")).toBeVisible({ timeout: 15000 });

  dialogo = await abrir();
  await expect(dialogo.getByText(/Historial de salud borrado/)).toBeVisible({ timeout: 15000 });
  expect(await quedan()).toEqual([{ alergias: null, medidas: 0 }]);
  await dialogo.getByRole("button", { name: "Cerrar" }).last().click();

  await page.getByRole("button", { name: "Finalizar" }).click();
  await expect(page.getByRole("button", { name: "Finalizar" })).toHaveCount(0, { timeout: 15000 });
});
