import { test, expect, type Page } from "@playwright/test";
import { Client } from "pg";
import { login } from "./helpers";

// La escuela y el entrenador se enteran cuando la familia toca lo de salud, y una
// familia bloqueada todavía puede retirar sus autorizaciones, y solo eso.

/** Deja a Lucas autorizado por su familia. Solo en el schema aislado `e2e`. */
async function autorizarSaludDeLucas() {
  const client = new Client({
    connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  });
  await client.connect();
  try {
    const res = await client.query(
      `UPDATE "e2e"."Jugador" SET "autorizaDatosSalud" = true, "consentimientoFoto" = true,
         "saludDecididaPorFamiliaEn" = now() WHERE "codigoRef" = 'JUG-LUCAS'`,
    );
    expect(res.rowCount).toBe(1);
  } finally {
    await client.end();
  }
}

async function cerrarAvisos(page: Page) {
  const avisos = page.getByRole("dialog", { name: "Avisos importantes" });
  await page.addLocatorHandler(avisos, async () => {
    await avisos.getByRole("button", { name: "Aceptar" }).click();
  });
}

async function logout(page: Page) {
  await page.goto("/api/salir");
  await page.waitForURL(/\/login/, { timeout: 15000 });
}

async function expectAviso(page: Page, email: string, titulo: string, secreto: string) {
  await login(page, email, "Demo1234!");
  await page.getByRole("button", { name: /^Notificaciones/ }).click();
  const menu = page.getByRole("dialog", { name: "Notificaciones" });
  await expect(menu.getByText(titulo).first()).toBeVisible();
  await expect(menu.getByText("Lucas García", { exact: false }).first()).toBeVisible();
  await expect(menu).not.toContainText(secreto);
  await logout(page);
}

async function bloqueoDeLucas(page: Page, accion: "Bloquear" | "Desbloquear") {
  await login(page, "escuela@demo.app", "Demo1234!");
  await page.goto("/escuela/jugadores?q=Lucas");
  await expect(page.getByText("Lucas García")).toHaveCount(1);
  await page.getByRole("button", { name: accion, exact: true }).first().click();
  if (accion === "Bloquear") {
    await page.getByRole("dialog").getByRole("combobox").selectOption("CONTACTA_DT");
    await page.getByRole("button", { name: "Bloquear acceso" }).click();
    await expect(page.getByText("Bloqueado").first()).toBeVisible({ timeout: 15000 });
  } else {
    await page.getByRole("button", { name: accion, exact: true }).last().click();
    await expect(page.getByText("Bloqueado")).toHaveCount(0, { timeout: 15000 });
  }
  await logout(page);
}

test("la familia cambia las alergias y el personal recibe el aviso sin detalles", async ({
  page,
}) => {
  test.slow();
  const alergia = `Kiwi ${Date.now().toString().slice(-6)}`;
  await autorizarSaludDeLucas();
  await cerrarAvisos(page);

  await login(page, "jugador@demo.app", "Demo1234!");
  await page.goto("/jugador/perfil");
  await page.getByText("Ficha médica y contacto de emergencia").click();
  await page.getByLabel("Alergias").fill(alergia);
  await page.getByRole("button", { name: "Guardar ficha médica" }).click();
  await expect(page.getByText("Ficha médica guardada.")).toBeVisible({ timeout: 15000 });
  await logout(page);

  for (const email of ["escuela@demo.app", "dt@demo.app"]) {
    await expectAviso(page, email, "La familia actualizó la ficha médica", alergia);
  }
});

test("bloqueada, la familia retira sus autorizaciones y no ve nada más", async ({ page }) => {
  test.slow();
  await autorizarSaludDeLucas();
  await cerrarAvisos(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await bloqueoDeLucas(page, "Bloquear");

  await page.goto("/login");
  await page.fill('input[name="email"]', "jugador@demo.app");
  await page.fill('input[name="password"]', "Demo1234!");
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL(/\/bloqueado$/, { timeout: 15000 });
  await page.getByRole("link", { name: /Retirar mis autorizaciones/ }).click();
  await expect(page).toHaveURL(/\/bloqueado\/privacidad$/);

  const lucas = page.getByRole("region", { name: "Autorizaciones de Lucas García" });
  await expect(lucas).toBeVisible();
  await expect(page.getByText(/Kiwi|Alergias|EPS/)).toHaveCount(0);
  await expect(page.locator("img")).toHaveCount(0);

  for (const tipo of ["salud", "foto"]) {
    const boton = lucas.getByRole("button", {
      name: `Retirar autorización de ${tipo} de Lucas García`,
    });
    await boton.click();
    await expect(boton).toHaveCount(0, { timeout: 15000 });
  }
  await expect(lucas.getByText("Sin autorización")).toHaveCount(2);
  await expect(lucas.getByText("Autorización retirada.")).toHaveCount(2);
  const sobra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(sobra).toBeLessThanOrEqual(0);

  // El bloqueo sigue igual en todo lo demás.
  for (const ruta of ["/jugador", "/jugador/perfil", "/jugador/informe"]) {
    await page.goto(ruta);
    await page.waitForURL(/\/bloqueado$/, { timeout: 15000 });
  }
  await logout(page);

  await page.setViewportSize({ width: 1280, height: 800 });
  await expectAviso(
    page,
    "escuela@demo.app",
    "La familia retiró la autorización de datos de salud",
    "Kiwi",
  );
  await bloqueoDeLucas(page, "Desbloquear");
});
