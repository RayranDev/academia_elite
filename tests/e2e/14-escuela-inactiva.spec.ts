import { test, expect } from "@playwright/test";
import { Client } from "pg";
import { login } from "./helpers";

// Desactivar una escuela corta el acceso de su gente: las sesiones abiertas dejan
// de valer en la siguiente petición y el login explica el motivo. Reactivarla lo
// devuelve todo. El estado se cambia directo en el schema aislado `e2e` (nombrado
// en la propia consulta: no puede tocar `public`) y se restaura al final. Usa la
// escuela curada, que ningún otro spec toca, para no compartir su tope de login.
async function cambiarEscuela(activa: boolean) {
  const client = new Client({
    connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  });
  await client.connect();
  try {
    const res = await client.query(
      `UPDATE "e2e"."Escuela" SET "activa" = $1
       WHERE "id" = (SELECT "escuelaId" FROM "e2e"."User" WHERE "email" = $2)`,
      [activa, "elite-admin@demo.app"],
    );
    expect(res.rowCount).toBe(1);
  } finally {
    await client.end();
  }
}

test("una escuela inactiva pierde el acceso y lo recupera al reactivarse", async ({
  page,
}) => {
  await login(page, "elite-admin@demo.app", "Demo1234!");
  const antes = await page.request.get("/api/plantilla-jugadores");
  expect(antes.status()).toBe(200);

  try {
    await cambiarEscuela(false);

    // La sesión ya abierta: la API la trata como anónima y las páginas la cierran
    // pasando por /api/salir, sin bucle de redirecciones.
    const despues = await page.request.get("/api/plantilla-jugadores");
    expect(despues.status()).toBe(401);
    await page.goto("/escuela");
    await expect(page).toHaveURL(/\/login\?expirada=1/);

    // Con la clave correcta se explica el motivo; con una incorrecta, no.
    await page.fill('input[name="email"]', "elite-admin@demo.app");
    await page.fill('input[name="password"]', "Demo1234!");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.getByText(/tu escuela está inactiva/i)).toBeVisible();

    await page.fill('input[name="email"]', "elite-admin@demo.app");
    await page.fill('input[name="password"]', "incorrecta-1");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.getByText("Credenciales inválidas.")).toBeVisible();

  } finally {
    await cambiarEscuela(true);
  }

  await login(page, "elite-admin@demo.app", "Demo1234!");
});
