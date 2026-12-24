import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";
import { Client } from "pg";
import { login } from "./helpers";

// Con varios avisos importantes sin leer, la ventana era más alta que la pantalla y
// «Aceptar» quedaba fuera. Y si no se podía marcar un aviso, se cerraba sin decir nada. Solo en el schema `e2e`.

const DT = "elite-dt@demo.app";
const CANTIDAD = 8;

test.use({ viewport: { width: 375, height: 640 } });

async function ejecutar(sql: string, params: unknown[]) {
  const client = new Client({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL });
  await client.connect();
  try {
    return await client.query(sql, params);
  } finally {
    await client.end();
  }
}

test("con muchos avisos importantes, «Aceptar» se ve y cierra la ventana en un celular", async ({ page }) => {
  const ids = Array.from({ length: CANTIDAD }, () => randomUUID());
  const { rowCount } = await ejecutar(
    `INSERT INTO e2e."Notificacion" (id, "userId", tipo, titulo, cuerpo, prioridad)
     SELECT aviso, u.id, 'SISTEMA', 'Aviso de prueba', 'Texto de un aviso que ocupa más de una línea en la pantalla de un celular.', 'alta'
     FROM e2e."User" u, unnest($1::text[]) AS aviso WHERE u.email = $2`,
    [ids, DT],
  );
  expect(rowCount).toBe(CANTIDAD);

  try {
    await login(page, DT, "Demo1234!");
    const avisos = page.getByRole("dialog", { name: "Avisos importantes" });
    await expect(avisos.getByRole("listitem").filter({ hasText: "Aviso de prueba" })).toHaveCount(CANTIDAD);

    const titulo = avisos.getByRole("heading", { name: "Avisos importantes" });
    const aceptar = avisos.getByRole("button", { name: "Aceptar" });
    await expect(titulo).toBeInViewport({ ratio: 1 });
    await expect(aceptar).toBeInViewport({ ratio: 1 });

    // El último aviso también se alcanza, desplazando la lista.
    const ultimo = avisos.getByRole("listitem").last();
    await ultimo.scrollIntoViewIfNeeded();
    await expect(ultimo).toBeInViewport({ ratio: 1 });
    await expect(aceptar).toBeInViewport({ ratio: 1 });

    // Sin señal, tocar un aviso no cierra la ventana en silencio: lo dice y sigue ahí.
    await page.context().setOffline(true);
    await ultimo.getByRole("button").click();
    await expect(avisos.getByRole("alert")).toHaveText(/No se pudo abrir el aviso/);
    await expect(aceptar).toBeInViewport({ ratio: 1 });
    await page.context().setOffline(false);

    await aceptar.click();
    await expect(avisos).toBeHidden();
  } finally {
    await ejecutar(`DELETE FROM e2e."Notificacion" WHERE id = ANY($1::text[])`, [ids]);
  }
});
