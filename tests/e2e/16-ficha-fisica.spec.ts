import { test, expect, type Page } from "@playwright/test";
import { Client } from "pg";
import { login } from "./helpers";

// Estatura, peso, lesiones y pie hábil: el DT registra desde el celular, la
// familia y la escuela lo ven, y sin autorización de salud no hay nada. La
// familia autoriza, carga sus datos y su decisión prevalece sobre la escuela.

/** Solo en el schema aislado `e2e`, nombrado en la consulta: no toca `public`. */
async function fijarCorreoVerificado(verificado: boolean) {
  const client = new Client({
    connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  });
  await client.connect();
  try {
    const res = await client.query(
      `UPDATE "e2e"."User" SET "emailVerificado" = $1 WHERE "email" = $2`,
      [verificado, "jugador@demo.app"],
    );
    expect(res.rowCount).toBe(1);
  } finally {
    await client.end();
  }
}

const CELULAR = { width: 390, height: 844 };

async function logout(page: Page) {
  await page.goto("/api/salir");
  await page.waitForURL(/\/login/, { timeout: 15000 });
}

async function sinDesbordeHorizontal(page: Page) {
  const sobra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(sobra).toBeLessThanOrEqual(0);
}

/** Según qué pruebas corrieron antes, los avisos importantes tapan la pantalla. */
async function cerrarAvisos(page: Page) {
  const avisos = page.getByRole("dialog", { name: "Avisos importantes" });
  await page.addLocatorHandler(avisos, async () => {
    await avisos.getByRole("button", { name: "Aceptar" }).click();
  });
}

test("el DT registra medidas y lesiones desde el celular; la familia y la escuela las ven", async ({
  page,
}) => {
  test.slow();
  const lesion = `Golpe en la práctica ${Date.now().toString().slice(-6)}`;
  await page.setViewportSize(CELULAR);
  await cerrarAvisos(page);

  await login(page, "dt@demo.app", "Demo1234!");
  await page.goto("/dt/plantilla");
  await page.getByRole("link", { name: /García/ }).first().click();
  await expect(page).toHaveURL(/\/dt\/jugadores\//);

  const medidas = page.getByRole("region", { name: "Estatura y peso" });
  const lesiones = page.getByRole("region", { name: "Lesiones" });
  await expect(medidas.getByText("Historial de mediciones")).toBeVisible();

  // Pie hábil: el DT no tiene "Editar jugador", lo cambia en la ficha.
  await page.getByRole("combobox", { name: /^Pie hábil/ }).selectOption("IZQUIERDO");
  await page.getByRole("button", { name: "Guardar pie" }).click();
  await expect(page.getByText("Pie hábil guardado.")).toBeVisible({ timeout: 15000 });
  await expect(page.getByText("Pie hábil: Izquierdo")).toBeVisible();

  await medidas.getByText("Registrar medición").click();
  await medidas.getByLabel("Estatura (cm)").fill("146");
  await medidas.getByLabel("Peso (kg)").fill("36,8");
  await medidas.getByRole("button", { name: "Guardar medición" }).click();
  await expect(medidas.getByText("Medición guardada.")).toBeVisible({ timeout: 15000 });
  // Último valor y cambio desde el primero del historial de demo.
  await expect(medidas.getByText("+6 cm")).toBeVisible();
  await expect(medidas.getByText("+3,3 kg")).toBeVisible();

  // Una sola medición por día, con un mensaje que dice qué hacer.
  await medidas.getByLabel("Estatura (cm)").fill("147");
  await medidas.getByRole("button", { name: "Guardar medición" }).click();
  await expect(medidas.getByRole("alert")).toContainText("Ya hay una medición de ese día");

  await lesiones.getByText("Registrar lesión").click();
  await lesiones.getByLabel("Zona del cuerpo").selectOption("RODILLA");
  await lesiones.getByLabel("Qué pasó (breve)").fill(lesion);
  await lesiones.getByRole("button", { name: "Guardar lesión" }).click();
  await expect(lesiones.getByText("Lesión guardada.")).toBeVisible({ timeout: 15000 });
  await expect(lesiones.getByRole("listitem").filter({ hasText: lesion })).toContainText("Activa");
  await sinDesbordeHorizontal(page);
  await logout(page);

  // La familia lo ve; lo que cargó la escuela no lo puede borrar.
  await login(page, "jugador@demo.app", "Demo1234!");
  await page.goto("/jugador/perfil");
  await expect(page.getByRole("heading", { name: /Salud y físico/ })).toBeVisible();
  await expect(page.getByText("Pie hábil: Izquierdo")).toBeVisible();
  await expect(page.getByText("+6 cm")).toBeVisible();
  await expect(page.getByText(lesion)).toBeVisible();
  await expect(page.getByText("Cargada por la escuela").first()).toBeVisible();
  await expect(page.getByRole("button", { name: /^Eliminar/ })).toHaveCount(0);
  await sinDesbordeHorizontal(page);
  await logout(page);

  // La escuela: registra el regreso y corrige lo cargado por error.
  await login(page, "escuela@demo.app", "Demo1234!");
  await page.goto("/escuela/jugadores?q=Lucas");
  await expect(page.getByText("Pie hábil: Izquierdo")).toBeVisible();
  await page.getByRole("button", { name: "Físico" }).click();
  const modal = page.getByRole("dialog");
  const enModal = modal.getByRole("listitem").filter({ hasText: lesion });
  await expect(enModal).toContainText("Activa");
  await enModal.getByRole("button", { name: "Registrar regreso" }).click();
  await expect(modal.getByText("Regreso registrado.")).toBeVisible({ timeout: 15000 });
  await expect(enModal).toContainText("regresó el");

  const confirmacion = page.getByRole("alertdialog");
  const eliminar = enModal.getByRole("button", { name: /^Eliminar lesión/ });
  // Esc cierra la pregunta y nada más: la ficha sigue abierta y la lesión también.
  await eliminar.click();
  await expect(confirmacion.getByRole("button", { name: "Cancelar" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(confirmacion).toHaveCount(0);
  await expect(enModal).toBeVisible();
  await expect(eliminar).toBeFocused();
  await eliminar.click();
  await confirmacion.getByRole("button", { name: "Eliminar" }).click();
  await expect(modal.getByText("Lesión eliminada.")).toBeVisible({ timeout: 15000 });
  await expect(modal.getByText(lesion)).toHaveCount(0);
  await sinDesbordeHorizontal(page);
});

test("sin autorización de salud no se registra nada, y el pie hábil se edita igual", async ({
  page,
}) => {
  await login(page, "escuela@demo.app", "Demo1234!");
  await page.goto("/escuela/jugadores?q=Mateo");
  await page.getByRole("button", { name: "Físico" }).first().click();
  const modal = page.getByRole("dialog");
  await expect(modal.getByText(/La familia no ha autorizado/)).toBeVisible({ timeout: 15000 });
  await expect(modal.getByText("Registrar medición")).toHaveCount(0);
  await modal.getByRole("button", { name: "Cerrar" }).click();

  await page.getByRole("button", { name: "Editar" }).first().click();
  await modal.getByLabel(/^Pie hábil/).selectOption("AMBOS");
  await modal.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByText("Pie hábil: Ambos").first()).toBeVisible({ timeout: 15000 });
});

test("solo la familia autoriza y carga sus datos, y la escuela no puede revertir su decisión", async ({
  page,
}) => {
  test.slow();
  const marca = Date.now().toString().slice(-6);
  const alergia = `Maní ${marca}`;
  const lesion = `Torcedura en casa ${marca}`;
  await page.setViewportSize(CELULAR);
  await cerrarAvisos(page);
  const autorizacion = page.getByRole("region", { name: /^Autorización de datos de salud/ });
  const retirar = autorizacion.getByRole("button", { name: "Retirar autorización de salud" });
  const autorizar = autorizacion.getByRole("button", { name: "Autorizar datos de salud" });
  const modal = page.getByRole("dialog", { name: /^Ficha/ });
  // La escuela no tiene con qué autorizar: ni casilla ni botón.
  const casillaDeSalud = modal.getByRole("checkbox", { name: /datos de salud/ });
  const abrirFichaEscuela = async () => {
    await page.goto("/escuela/jugadores?q=Lucas");
    await page.getByRole("button", { name: "Ficha", exact: true }).click();
  };

  // Retirar siempre se puede, aun sin correo verificado. Autorizar, no.
  await fijarCorreoVerificado(false);
  await login(page, "jugador@demo.app", "Demo1234!");
  await page.goto("/jugador/perfil");
  await retirar.click();
  await expect(autorizacion.getByText(/Autorización retirada/)).toBeVisible({ timeout: 15000 });
  await expect(page.getByText("Registrar medición")).toHaveCount(0);
  await expect(page.getByText("Ficha médica y contacto de emergencia")).toHaveCount(0);
  await expect(autorizacion.getByRole("link", { name: "Verificar mi correo" })).toBeVisible();
  await expect(autorizar).toHaveCount(0);
  await sinDesbordeHorizontal(page);
  await logout(page);

  // La escuela no la puede reactivar ni ve los datos.
  await login(page, "escuela@demo.app", "Demo1234!");
  await abrirFichaEscuela();
  await expect(modal.getByText(/La familia retiró la autorización/)).toBeVisible({
    timeout: 15000,
  });
  await expect(casillaDeSalud).toHaveCount(0);
  await expect(modal.getByLabel("Alergias")).toHaveCount(0);
  await logout(page);

  // Con el correo verificado, la familia autoriza y carga lo suyo.
  await fijarCorreoVerificado(true);
  await login(page, "jugador@demo.app", "Demo1234!");
  await page.goto("/jugador/perfil");
  await autorizar.click();
  await expect(autorizacion.getByText(/Autorización guardada/)).toBeVisible({ timeout: 15000 });

  await page.getByText("Ficha médica y contacto de emergencia").click();
  await page.getByLabel("Alergias").fill(alergia);
  await page.getByLabel("Contacto de emergencia", { exact: true }).fill("Rosa Pérez");
  await page.getByLabel("Teléfono del contacto").fill("3001234567");
  await page.getByRole("button", { name: "Guardar ficha médica" }).click();
  await expect(page.getByText("Ficha médica guardada.")).toBeVisible({ timeout: 15000 });

  const medidas = page.getByRole("region", { name: "Estatura y peso" });
  await medidas.getByText("Registrar medición").click();
  // Un día que no usan ni el seed ni la prueba anterior.
  await medidas.getByLabel("Fecha de la medición").fill("2024-05-17");
  await medidas.getByLabel("Estatura (cm)").fill("138");
  await medidas.getByRole("button", { name: "Guardar medición" }).click();
  await expect(medidas.getByText("Medición guardada.")).toBeVisible({ timeout: 15000 });
  const propia = medidas.getByRole("listitem").filter({ hasText: "138 cm" });
  await expect(propia).toContainText("Cargada por la familia");

  const lesiones = page.getByRole("region", { name: "Lesiones" });
  await lesiones.getByText("Registrar lesión").click();
  await lesiones.getByLabel("Zona del cuerpo").selectOption("TOBILLO");
  await lesiones.getByLabel("Qué pasó (breve)").fill(lesion);
  await lesiones.getByRole("button", { name: "Guardar lesión" }).click();
  await expect(lesiones.getByText("Lesión guardada.")).toBeVisible({ timeout: 15000 });
  const suya = lesiones.getByRole("listitem").filter({ hasText: lesion });
  await expect(suya).toContainText("Cargada por la familia");
  await sinDesbordeHorizontal(page);

  // Corrige lo suyo.
  await propia.getByRole("button", { name: /^Eliminar medición/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Eliminar" }).click();
  await expect(medidas.getByText("Medición eliminada.")).toBeVisible({ timeout: 15000 });
  await expect(propia).toHaveCount(0);
  await logout(page);

  // La escuela ve lo que cargó la familia y no puede quitar la autorización.
  await login(page, "escuela@demo.app", "Demo1234!");
  await abrirFichaEscuela();
  await expect(modal.getByText(/La familia autorizó/)).toBeVisible({ timeout: 15000 });
  await expect(casillaDeSalud).toHaveCount(0);
  await expect(modal.getByLabel("Alergias")).toHaveValue(alergia);
  await sinDesbordeHorizontal(page);
  await modal.getByLabel("EPS").fill("Sura");
  await modal.getByRole("button", { name: "Guardar ficha" }).click();
  await expect(modal).toHaveCount(0, { timeout: 15000 });
  await abrirFichaEscuela();
  await expect(modal.getByText(/La familia autorizó/)).toBeVisible({ timeout: 15000 });
  await expect(modal.getByLabel("EPS")).toHaveValue("Sura");
  await expect(modal.getByLabel("Alergias")).toHaveValue(alergia);
  await modal.getByRole("button", { name: "Cerrar" }).last().click();

  await page.getByRole("button", { name: "Físico" }).click();
  await expect(
    page.getByRole("dialog").getByRole("listitem").filter({ hasText: lesion }),
  ).toContainText("Cargada por la familia");
});
