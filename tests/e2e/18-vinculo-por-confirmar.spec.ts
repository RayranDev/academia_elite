import { test, expect, type Page } from "@playwright/test";
import { createHash } from "node:crypto";
import { Client } from "pg";
import { login } from "./helpers";

// Los códigos no prueban quién es: quien se vincula a un jugador que ya existe no
// ve nada de él hasta que la dirección de la escuela lo confirme, y solo se puede
// confirmar con el correo verificado. El rechazado puede volver a intentarlo.

const CODIGO = "VINC0018";
const CELULAR = { width: 390, height: 844 };

/** Deja a un jugador de la demo curada sin familia y con código conocido. Solo en el schema `e2e`. */
async function prepararJugadorSinFamilia(): Promise<string> {
  const client = new Client({
    connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  });
  await client.connect();
  try {
    const res = await client.query(
      `UPDATE "e2e"."Jugador" SET "codigoJugador" = $1, "padreUserId" = NULL
       WHERE "nombre" = 'Lautaro' AND "apellido" = 'Gómez' RETURNING "id"`,
      [CODIGO],
    );
    expect(res.rowCount).toBe(1);
    return res.rows[0].id;
  } finally {
    await client.end();
  }
}

/** El correo no sale en e2e: el código de verificación se fija en el schema `e2e`. */
async function fijarCodigo(email: string, codigo: string) {
  const client = new Client({
    connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  });
  await client.connect();
  try {
    const { rows } = await client.query(`SELECT "id" FROM "e2e"."User" WHERE "email" = $1`, [
      email,
    ]);
    const hash = createHash("sha256").update(`${rows[0].id}:${codigo}`).digest("hex");
    const res = await client.query(
      `UPDATE "e2e"."TokenAuth" SET "tokenHash" = $1
       WHERE "userId" = $2 AND "tipo" = 'VERIFICACION_EMAIL' AND "usadoEn" IS NULL`,
      [hash, rows[0].id],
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

async function registrarVinculo(page: Page, email: string, clave: string) {
  await page.goto("/registro");
  await page.getByLabel("Código de escuela").fill("ESC-ELITE1");
  await page.getByLabel("Código del jugador").fill(CODIGO);
  await page.getByLabel("Tu nombre").fill("Laura Prueba");
  await page.getByLabel("Email").fill(email);
  await page.locator('input[name="password"]').fill(clave);
  await page.locator('input[name="confirmacion"]').fill(clave);
  await page.getByRole("checkbox", { name: /^Declaro que soy el padre/ }).check();
  await page.getByRole("checkbox", { name: /^Acepto las condiciones/ }).check();
  await page.getByRole("button", { name: "Vincular y crear cuenta" }).click();
}

test("la cuenta no ve nada del jugador hasta que la escuela confirma el vínculo", async ({
  page,
}) => {
  test.slow();
  const jugadorId = await prepararJugadorSinFamilia();
  const email = `vinculo${Date.now().toString().slice(-6)}@e2e.test`;
  const clave = "Propia#2026-vinculo";
  const claveNueva = "Verificada#2026-vinculo";
  await cerrarAvisos(page);
  await page.setViewportSize(CELULAR);
  await page.setExtraHTTPHeaders({ "x-forwarded-for": "10.18.0.1" });
  const esperaUrl = /\/esperando-confirmacion(\?|$)/;

  await registrarVinculo(page, email, clave);

  // El aviso aparece apenas se registra, sin un solo dato del jugador.
  await expect(
    page.getByText("Falta que la escuela confirme que eres el acudiente."),
  ).toBeVisible({ timeout: 20000 });
  await expect(page.getByText(/Lautaro/)).toHaveCount(0);
  await page.getByRole("link", { name: "Entendido, ir a mi cuenta" }).click();
  await expect(page).toHaveURL(esperaUrl);
  await expect(page.getByText(CODIGO)).toBeVisible();
  await expect(page.getByText("no puedes ver nada del jugador")).toBeVisible();
  await expect(page.getByText(/solo puede\s+confirmarte cuando esté verificado/)).toBeVisible();

  for (const ruta of [
    "/jugador",
    "/jugador/perfil",
    "/jugador/informe",
    "/jugador/progreso",
    "/jugador/calendario",
    "/jugador/mensajes",
    "/jugador/pagos",
    "/bloqueado/privacidad",
    "/aceptar-politica",
  ]) {
    await page.goto(ruta);
    await expect(page).toHaveURL(esperaUrl);
  }
  await expect(page.getByText(/Lautaro/)).toHaveCount(0);
  expect((await page.request.get(`/api/archivos/foto/${jugadorId}`)).status()).toBe(404);
  const sobra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(sobra).toBeLessThanOrEqual(0);
  await page.getByRole("link", { name: "Ver si ya me confirmaron" }).click();
  await expect(page.getByText("La escuela todavía no ha confirmado tu cuenta.")).toBeVisible();
  await logout(page);

  await page.setViewportSize({ width: 1280, height: 800 });
  // Otra escuela demo: el resto de la suite ya usa de sobra la otra dirección
  // y el tope de ingresos por correo la cortaría.
  await login(page, "elite-admin@demo.app", "Demo1234!");
  await expect(page.getByText(/vínculo de familia por confirmar/)).toBeVisible();
  await page.goto("/escuela/jugadores");
  const pendientes = page.getByRole("region", { name: "Vínculos por confirmar" });
  const confirmar = pendientes.getByRole("button", { name: "Confirmar", exact: true });
  await expect(pendientes).toContainText(email);
  await expect(pendientes).toContainText("Lautaro Gómez");
  // Sin correo verificado solo se puede rechazar.
  await expect(pendientes).toContainText("Correo sin verificar");
  await expect(confirmar).toBeDisabled();
  await pendientes.getByRole("button", { name: "Rechazar", exact: true }).click();
  await pendientes.getByRole("button", { name: "Sí, rechazar" }).click();
  await expect(pendientes.getByText(/puede volver a registrarse/)).toBeVisible({
    timeout: 15000,
  });
  await logout(page);

  // Rechazada: al ingresar se le explica qué hacer, y vuelve a intentarlo.
  await page.goto("/login");
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', clave);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText(/La escuela no confirmó la solicitud de vínculo/)).toBeVisible({
    timeout: 15000,
  });
  await registrarVinculo(page, email, clave);
  await page.getByRole("link", { name: "Entendido, ir a mi cuenta" }).click();
  await expect(page).toHaveURL(esperaUrl);
  await page.getByRole("button", { name: /^(Enviar|Reenviar) código$/ }).click();
  await expect(page.getByText(/código enviado/i)).toBeVisible();
  await fijarCodigo(email, "135790");
  await page.getByPlaceholder("Código de 6 dígitos").fill("135790");
  // Verificar crea una contraseña nueva y cierra las sesiones: se entra de nuevo con ella.
  await page.getByPlaceholder("Contraseña nueva (mín. 8)").fill(claveNueva);
  await page.getByPlaceholder("Repite la contraseña").fill(claveNueva);
  await page.getByRole("button", { name: "Verificar" }).click();
  await expect(page).toHaveURL(/\/login\?verificado=1$/, { timeout: 15000 });
  await login(page, email, claveNueva);
  await expect(page).toHaveURL(esperaUrl);
  await expect(page.getByText("Tu correo ya está verificado: solo falta la escuela.")).toBeVisible({
    timeout: 15000,
  });
  await logout(page);

  await login(page, "elite-admin@demo.app", "Demo1234!");
  await page.goto("/escuela/jugadores");
  await expect(pendientes).toContainText("Correo verificado");
  await confirmar.click();
  await pendientes.getByRole("button", { name: "Sí, confirmar" }).click();
  await expect(pendientes.getByText(/Vínculo confirmado/)).toBeVisible({ timeout: 15000 });
  await expect(pendientes).not.toContainText(email);
  await logout(page);

  await login(page, email, claveNueva);
  await expect(page).toHaveURL(/\/jugador$/);
  await expect(page.getByRole("heading", { name: /Carrera de Lautaro/ })).toBeVisible();
});
