import { test, expect } from "@playwright/test";
import { Client } from "pg";
import { login } from "./helpers";

// La ficha del jugador para el DT: explica por qué la familia ve otro OVR y deja de
// existir cuando el jugador fue eliminado. Solo en el schema `e2e`.

async function consultar<T = Record<string, unknown>>(sql: string, params: unknown[] = []) {
  const client = new Client({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL });
  await client.connect();
  try {
    return (await client.query(sql, params)).rows as T[];
  } finally {
    await client.end();
  }
}

test("la ficha explica el OVR de la familia y no abre a un jugador eliminado", async ({ page }) => {
  const [jugador] = await consultar<{ id: string; estado: string; menBonus: number }>(
    `SELECT j."id", j."estado", j."menBonus" FROM "e2e"."Jugador" j
     WHERE j."estado" = 'ACTIVO' AND j."categoriaId" IN (
       SELECT ec."categoriaId" FROM "e2e"."EntrenadorCategoria" ec
       JOIN "e2e"."Entrenador" e ON e."id" = ec."entrenadorId"
       JOIN "e2e"."User" u ON u."id" = e."userId"
       WHERE u."email" = 'elite-dt@demo.app')
     AND EXISTS (SELECT 1 FROM "e2e"."StatsCalculados" s WHERE s."jugadorId" = j."id")
     ORDER BY j."id" LIMIT 1`,
  );
  await login(page, "elite-dt@demo.app", "Demo1234!");
  const ficha = `/dt/jugadores/${jugador.id}`;
  try {
    await consultar(`UPDATE "e2e"."Jugador" SET "menBonus" = 5 WHERE "id" = $1`, [jugador.id]);
    await page.goto(ficha);
    await expect(page.getByText(/La familia ve OVR \d+ y MEN \d+.*\+5 de MEN por asistir/)).toBeVisible();

    await consultar(`UPDATE "e2e"."Jugador" SET "menBonus" = 0 WHERE "id" = $1`, [jugador.id]);
    await page.goto(ficha);
    await expect(page.getByRole("link", { name: "Evaluar ahora" })).toBeVisible();
    await expect(page.getByText(/La familia ve OVR/)).toHaveCount(0);

    await consultar(`UPDATE "e2e"."Jugador" SET "estado" = 'ELIMINADO' WHERE "id" = $1`, [jugador.id]);
    for (const ruta of [ficha, `${ficha}/evaluar`]) {
      await page.goto(ruta);
      await expect(page.getByRole("link", { name: "Evaluar ahora" })).toHaveCount(0);
      await expect(page.getByText(/404|no encontr|no existe/i).first()).toBeVisible();
    }
  } finally {
    await consultar(`UPDATE "e2e"."Jugador" SET "estado" = $2, "menBonus" = $3 WHERE "id" = $1`, [
      jugador.id,
      jugador.estado,
      jugador.menBonus,
    ]);
  }
});
