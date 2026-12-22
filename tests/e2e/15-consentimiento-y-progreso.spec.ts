import { test, expect, type Page } from "@playwright/test";
import { createHash } from "node:crypto";
import { Client } from "pg";
import { login } from "./helpers";

// Autorizar la foto exige un correo verificado. La familia demo arranca con la
// autorización ya dada; se le anula la verificación: revoca, verifica con el
// código y vuelve a autorizar. Verificar crea una contraseña nueva y cierra las
// sesiones, así que se vuelve a entrar con ella y, al terminar, se devuelve la
// contraseña demo (las demás pruebas la usan). El correo no sale en e2e (sin
// RESEND_API_KEY), así que el código se fija en el schema aislado `e2e` (nombrado
// en la propia consulta: no puede tocar `public`).
const FAMILIA = "jugador@demo.app";
const CODIGO = "123456";
const OTRO_CODIGO = "654321";
const CLAVE_PROPIA = "Propia#Familia-77";

let claveOriginal = "";

test.beforeEach(async () => {
  const client = new Client({
    connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  });
  await client.connect();
  try {
    const { rows } = await client.query(
      `SELECT "passwordHash" FROM "e2e"."User" WHERE "email" = $1`,
      [FAMILIA],
    );
    claveOriginal = rows[0].passwordHash;
  } finally {
    await client.end();
  }
});

test.afterEach(async () => {
  const client = new Client({
    connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  });
  await client.connect();
  try {
    await client.query(
      `UPDATE "e2e"."User" SET "passwordHash" = $1 WHERE "email" = $2`,
      [claveOriginal, FAMILIA],
    );
  } finally {
    await client.end();
  }
});

async function verificarConClaveNueva(page: Page, codigo: string) {
  const campo = page.getByPlaceholder("Código de 6 dígitos").filter({ visible: true });
  await expect(campo).toHaveCount(1);
  await expect(
    page.getByText(/creas una contraseña nueva, para que solo tú puedas entrar/i).filter({ visible: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Enviar código" }).click();
  await expect(page.getByText(/código enviado/i)).toBeVisible();
  await fijarCodigo(codigo);
  await campo.fill(codigo);
  await page.getByPlaceholder("Contraseña nueva (mín. 8)").filter({ visible: true }).fill(CLAVE_PROPIA);
  await page.getByPlaceholder("Repite la contraseña").filter({ visible: true }).fill(CLAVE_PROPIA);
  await page.getByRole("button", { name: "Verificar" }).click();
  // La contraseña nueva cierra todas las sesiones, también esta: se explica en el login.
  await expect(page).toHaveURL(/\/login\?verificado=1$/, { timeout: 15000 });
  await expect(page.getByText(/creaste una contraseña nueva/i)).toBeVisible();
  await login(page, FAMILIA, CLAVE_PROPIA);
}

async function anularVerificacion() {
  const client = new Client({
    connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  });
  await client.connect();
  try {
    const res = await client.query(
      `UPDATE "e2e"."User" SET "emailVerificado" = false WHERE "email" = $1`,
      [FAMILIA],
    );
    expect(res.rowCount).toBe(1);
  } finally {
    await client.end();
  }
}

// El hash es único en la tabla: cada prueba usa su propio código.
async function fijarCodigo(codigo: string) {
  const client = new Client({
    connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  });
  await client.connect();
  try {
    const { rows } = await client.query(
      `SELECT "id" FROM "e2e"."User" WHERE "email" = $1`,
      [FAMILIA],
    );
    const hash = createHash("sha256")
      .update(`${rows[0].id}:${codigo}`)
      .digest("hex");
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

test("sin correo verificado no se puede autorizar la foto; con el código, sí", async ({
  page,
}) => {
  await anularVerificacion();
  await login(page, FAMILIA, "Demo1234!");
  await page.goto("/jugador/perfil");

  // Revocar siempre está disponible.
  await page.getByRole("button", { name: /revocar consentimiento/i }).click();
  await expect(page.getByText(/autorización retirada/i)).toBeVisible();

  // Sin verificar: se explica por qué y no hay botón para autorizar.
  await expect(
    page.getByText(/para autorizar la foto primero debes verificar/i),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /dar consentimiento/i }),
  ).toHaveCount(0);

  // Un solo formulario de verificación a la vista (el aviso del panel se oculta).
  await verificarConClaveNueva(page, CODIGO);
  await page.goto("/jugador/perfil");
  await page.getByRole("button", { name: /dar consentimiento/i }).click();
  await expect(page.getByText(/autorización guardada/i)).toBeVisible();
  await expect(page.getByText("Consentimiento activo")).toBeVisible();
});

test("sin correo verificado la familia no puede cambiarlo; se verifica ahí mismo", async ({
  page,
}) => {
  await anularVerificacion();
  await login(page, FAMILIA, "Demo1234!");
  await page.goto("/jugador/cuenta");

  await expect(
    page.getByText(/para cambiar tu correo primero debes verificar/i),
  ).toBeVisible();
  await expect(page.getByText(/pide a tu escuela que solicite/i)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Cambiar correo" }),
  ).toHaveCount(0);

  await verificarConClaveNueva(page, OTRO_CODIGO);
  await page.goto("/jugador/cuenta");

  await expect(
    page.getByRole("button", { name: "Cambiar correo" }),
  ).toBeVisible();
});

test("la escuela ve quienes más progresan, con su periodo", async ({ page }) => {
  await login(page, "escuela@demo.app", "Demo1234!");
  await page.goto("/escuela/ranking");

  const seccion = page.getByRole("region", { name: /quienes más progresan/i });
  await expect(seccion).toBeVisible();
  await expect(seccion.getByText(/^periodo:/i)).toBeVisible();
  await expect(seccion.getByRole("table")).toBeVisible();
});
