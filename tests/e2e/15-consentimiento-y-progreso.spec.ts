import { test, expect } from "@playwright/test";
import { createHash } from "node:crypto";
import { Client } from "pg";
import { login } from "./helpers";

// Autorizar la foto exige un correo verificado. La familia demo arranca con el
// correo sin verificar y la autorización ya dada: revoca, verifica con el código
// y vuelve a autorizar. El correo no sale en e2e (sin RESEND_API_KEY), así que
// el código se fija en el schema aislado `e2e` (nombrado en la propia consulta:
// no puede tocar `public`).
const FAMILIA = "jugador@demo.app";
const CODIGO = "123456";
const OTRO_CODIGO = "654321";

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
  const campo = page
    .getByPlaceholder("Código de 6 dígitos")
    .filter({ visible: true });
  await expect(campo).toHaveCount(1);
  await page.getByRole("button", { name: "Enviar código" }).click();
  await expect(page.getByText(/código enviado/i)).toBeVisible();
  await fijarCodigo(CODIGO);

  await campo.fill(CODIGO);
  await page.getByRole("button", { name: "Verificar" }).click();
  await expect(page.getByText(/correo verificado/i)).toBeVisible();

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

  const campo = page
    .getByPlaceholder("Código de 6 dígitos")
    .filter({ visible: true });
  await expect(campo).toHaveCount(1);
  await page.getByRole("button", { name: "Enviar código" }).click();
  await expect(page.getByText(/código enviado/i)).toBeVisible();
  await fijarCodigo(OTRO_CODIGO);
  await campo.fill(OTRO_CODIGO);
  await page.getByRole("button", { name: "Verificar" }).click();

  await expect(page.getByText(/ya puedes cambiarlo/i)).toBeVisible();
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
