import { test, expect } from "@playwright/test";
import { Client } from "pg";
import { login } from "./helpers";

// Reactivar una cuenta desde la plataforma la deja sin contraseña y lo avisa. Va antes
// del spec 08, que cambia la contraseña de `admin@demo.app`. Se trabaja sobre el
// schema aislado `e2e` (nombrado en cada consulta: no puede tocar `public`).
async function consultar<T>(sql: string, valores: unknown[]): Promise<T[]> {
  const client = new Client({
    connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  });
  await client.connect();
  try {
    const res = await client.query(sql, valores);
    return res.rows as T[];
  } finally {
    await client.end();
  }
}

test("la plataforma reactiva una cuenta: queda sin contraseña y lo avisa", async ({ browser }) => {
  test.slow();
  const FAMILIA = "elite-familia@demo.app";
  const [original] = await consultar<{ passwordHash: string; id: string }>(
    `SELECT "id", "passwordHash" FROM "e2e"."User" WHERE "email" = $1`,
    [FAMILIA],
  );
  try {
    await consultar(`UPDATE "e2e"."User" SET "activo" = false WHERE "id" = $1`, [original.id]);
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await login(page, "admin@demo.app", "Demo1234!");
    await page.goto(`/admin/usuarios?q=${encodeURIComponent(FAMILIA)}`);
    await page.getByRole("button", { name: "Editar" }).first().click();
    const dialogo = page.getByRole("dialog");
    await dialogo.getByLabel("Cuenta activa").check();
    await dialogo.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(dialogo.getByText(/quedó activa, pero sin contraseña/)).toBeVisible({
      timeout: 15000,
    });
    await dialogo.getByRole("button", { name: "Entendido" }).click();
    const [despues] = await consultar<{ passwordHash: string; activo: boolean }>(
      `SELECT "passwordHash", "activo" FROM "e2e"."User" WHERE "id" = $1`,
      [original.id],
    );
    expect(despues.activo).toBe(true);
    expect(despues.passwordHash).not.toBe(original.passwordHash);

    // La contraseña de antes ya no entra.
    const ctxFam = await browser.newContext();
    const pf = await ctxFam.newPage();
    await pf.goto("/login");
    await pf.locator('input[name="email"]').fill(FAMILIA);
    await pf.locator('input[name="password"]').fill("Demo1234!");
    await pf.getByRole("button", { name: "Entrar" }).click();
    await expect(pf.getByText("Credenciales inválidas.")).toBeVisible({ timeout: 15000 });
    await ctx.close();
    await ctxFam.close();
  } finally {
    await consultar(
      `UPDATE "e2e"."User" SET "passwordHash" = $1, "activo" = true WHERE "id" = $2`,
      [original.passwordHash, original.id],
    );
  }
});
