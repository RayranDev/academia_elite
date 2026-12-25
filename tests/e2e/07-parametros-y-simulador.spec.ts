import { test, expect } from "@playwright/test";
import { Client } from "pg";
import { login } from "./helpers";

// Va antes del spec 08, que cambia la contraseña de `admin@demo.app`.

/** Solo en el schema aislado `e2e`, nombrado en cada consulta. */
async function ejecutar(sql: string, valores: unknown[] = []) {
  const client = new Client({
    connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  });
  await client.connect();
  try {
    return (await client.query(sql, valores)).rows;
  } finally {
    await client.end();
  }
}

test("los parámetros globales se validan y dicen si se guardaron", async ({ page }) => {
  // Una base sin las filas de la curva también tiene que poder editarla.
  await ejecutar(`DELETE FROM "e2e"."ParametroFormula" WHERE "clave" LIKE 'CURVA_%'`);
  await login(page, "admin@demo.app", "Demo1234!");
  await page.goto("/admin/parametros");

  const campo = (nombre: string) => {
    const valor = page.getByLabel(nombre, { exact: true });
    return { valor, form: page.locator("form").filter({ has: valor }) };
  };
  const guardar = async (nombre: string, valor: string, respuesta: string) => {
    const c = campo(nombre);
    await c.valor.fill(valor);
    await c.form.getByRole("button", { name: "Guardar" }).click();
    await expect(c.form.getByText(respuesta)).toBeVisible({ timeout: 15000 });
  };

  await guardar("Peso de la mentalidad en el OVR", "5", "va de 0 a 1");
  await guardar("Peso de la mentalidad en el OVR", "", "Escribe un número.");
  await guardar("OVR mínimo para Plata", "90", "deben ir en orden");
  await page.screenshot({ path: "scratch/tanda2/parametros.png", fullPage: true });
  await guardar("Puntos por entrenamiento asistido", "0.7", "Guardado.");

  await page.reload();
  await expect(campo("Puntos por entrenamiento asistido").valor).toHaveValue("0.7");
  await expect(campo("Peso de la mentalidad en el OVR").valor).toHaveValue("0.1");
  await expect(campo("OVR mínimo para Plata").valor).toHaveValue("65");
  await guardar("Puntos por entrenamiento asistido", "0.6", "Guardado.");

  // Un código repetido se rechaza sin borrar lo escrito en el formulario.
  await page.goto("/admin/fondos");
  await page.getByRole("button", { name: "Nuevo fondo" }).click();
  const fondo = page.getByRole("dialog");
  await fondo.locator('[name="codigo"]').fill("CLASICO");
  await fondo.locator('[name="nombre"]').fill("Fondo de prueba");
  await fondo.locator('[name="descripcion"]').fill("No se tiene que perder");
  await fondo.getByRole("button", { name: /^Aplicar plantilla/ }).first().click();
  await fondo.getByRole("button", { name: "Crear fondo" }).click();
  await expect(fondo.getByText("Ya existe un fondo con ese código.")).toBeVisible({ timeout: 15000 });
  await expect(fondo.locator('[name="nombre"]')).toHaveValue("Fondo de prueba");
  await expect(fondo.locator('[name="descripcion"]')).toHaveValue("No se tiene que perder");

  // Lo mismo al crear una escuela con un identificador que ya existe.
  const [{ slug }] = await ejecutar(`SELECT "slug" FROM "e2e"."Escuela" LIMIT 1`);
  await page.goto("/admin/escuelas");
  await page.getByRole("button", { name: "Nueva escuela" }).click();
  const escuela = page.getByRole("dialog");
  await escuela.locator("#ne-slug").fill(slug);
  await escuela.locator('[name="nombreEscuela"]').fill("Escuela repetida");
  await escuela.locator("#ne-admin").fill("Ana Pérez");
  await escuela.locator("#ne-email").fill("ana.perez@example.com");
  await escuela.getByRole("button", { name: /^Crear/ }).click();
  await expect(escuela.getByRole("alert").or(escuela.locator("p.text-alerta"))).toBeVisible({
    timeout: 15000,
  });
  await expect(escuela.locator("#ne-admin")).toHaveValue("Ana Pérez");
  await expect(escuela.locator("#ne-email")).toHaveValue("ana.perez@example.com");
});

test("el simulador de una escuela sin categorías lo dice y no ofrece la planilla", async ({
  page,
}) => {
  const id = `e2e-sin-categorias-${Date.now()}`;
  await ejecutar(
    `INSERT INTO "e2e"."Escuela" ("id", "nombre", "slug") VALUES ($1, 'Escuela Vacía', $1)`,
    [id],
  );
  try {
    await login(page, "admin@demo.app", "Demo1234!");
    await page.goto(`/admin/simulador?escuela=${id}`);
    await page.getByRole("button", { name: "Entrar en soporte" }).click();
    await page.getByRole("dialog").getByRole("textbox").fill("Revisar el simulador");
    await page.getByRole("button", { name: "Iniciar soporte" }).click();
    await page.waitForLoadState("networkidle");
    await page.goto(`/admin/simulador?escuela=${id}`);
    await expect(page.getByText("Esta escuela todavía no tiene categorías")).toBeVisible();
    await expect(page.getByRole("link", { name: "Descargar planilla con fórmulas" })).toHaveCount(0);
    await page.screenshot({ path: "scratch/tanda2/simulador.png" });
    const planilla = await page.request.get(`/api/plantilla-simulador?escuela=${id}`);
    expect(planilla.status()).toBe(404);

    // Quitar el valor propio de la escuela lo borra: pregunta, y cancelar lo conserva.
    await page.getByRole("button", { name: "Habilitar escritura" }).click();
    await page.getByRole("dialog").getByRole("textbox").fill("Ajustar un umbral");
    await page.getByRole("button", { name: "Habilitar", exact: true }).click();
    await expect(page.getByText(/escritura habilitada/)).toBeVisible({ timeout: 15000 });
    await page.goto(`/admin/parametros?escuela=${id}`);
    const plata = page.getByLabel("OVR mínimo para Plata", { exact: true });
    const global = await plata.inputValue();
    await plata.fill("66");
    await plata.locator("..").getByRole("button", { name: "Guardar" }).click();
    const quitar = page.getByRole("button", { name: "Quitar", exact: true });
    const pregunta = page.getByRole("alertdialog");
    await quitar.click();
    await pregunta.getByRole("button", { name: "Cancelar" }).click();
    await expect(pregunta).toHaveCount(0);
    await expect(plata).toHaveValue("66");
    await quitar.click();
    await expect(pregunta).toContainText(`pasa de 66 al valor global (${global})`);
    await pregunta.getByRole("button", { name: "Quitar" }).click();
    await expect(page.getByText("Vuelve a usar el valor global.")).toBeVisible({ timeout: 15000 });
    await expect(plata).toHaveValue(global);
  } finally {
    await ejecutar(`DELETE FROM "e2e"."ParametroEscuela" WHERE "escuelaId" = $1`, [id]);
    await ejecutar(`DELETE FROM "e2e"."SoporteSesion" WHERE "escuelaId" = $1`, [id]);
    await ejecutar(`DELETE FROM "e2e"."Escuela" WHERE "id" = $1`, [id]);
  }
});
