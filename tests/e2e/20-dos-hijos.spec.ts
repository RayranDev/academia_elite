import { test, expect, type Page } from "@playwright/test";
import { Client } from "pg";
import { login } from "./helpers";

// Familia con más de un hijo: pide sumar a otro jugador con su código, la escuela lo
// confirma y recién entonces aparece en el selector del panel. La elección se
// recuerda, nunca se confía en ella y un rechazo no desactiva una cuenta que ya
// tenía hijos. Cuenta y jugadores de la escuela curada, solo en el schema `e2e`.

const FAMILIA = "elite-familia@demo.app";
const ADMIN = "elite-admin@demo.app";
const CODIGO_DANTE = "DOSHIJ01";
const CODIGO_IGNACIO = "DOSHIJ02";
const CODIGO_GAEL = "DOSHIJ03";
const CODIGO_LAUTARO = "DOSHIJ04";
const CODIGO_OTRA_ESCUELA = "LUCAS25";
const CELULAR = { width: 390, height: 844 };

async function consultar<T = Record<string, unknown>>(sql: string, params: unknown[] = []) {
  const client = new Client({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL });
  await client.connect();
  try {
    return (await client.query(sql, params)).rows as T[];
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

async function pedirOtroHijo(page: Page, codigo: string) {
  await page.goto("/jugador/cuenta");
  await page.getByLabel("Código del jugador").fill(codigo);
  await page.getByRole("checkbox", { name: /^Declaro que soy el padre/ }).check();
  await page.getByRole("button", { name: "Pedir vínculo" }).click();
}

test("una familia suma otro hijo, la escuela confirma y el panel sigue al hijo elegido", async ({
  browser,
}) => {
  test.slow();
  // Códigos conocidos y un jugador que ya tiene acudiente (el entrenador, de relleno).
  await consultar(`UPDATE "e2e"."Jugador" SET "codigoJugador" = $1 WHERE "nombre" = 'Dante' AND "apellido" = 'Aguirre'`, [CODIGO_DANTE]);
  await consultar(`UPDATE "e2e"."Jugador" SET "codigoJugador" = $1 WHERE "nombre" = 'Ignacio' AND "apellido" = 'Torres'`, [CODIGO_IGNACIO]);
  const [ajeno] = await consultar<{ id: string }>(`SELECT "id" FROM "e2e"."User" WHERE "email" = 'elite-dt@demo.app'`);
  await consultar(
    `UPDATE "e2e"."Jugador" SET "codigoJugador" = $1, "padreUserId" = $2 WHERE "nombre" = 'Gael' AND "apellido" = 'Ortiz'`,
    [CODIGO_GAEL, ajeno.id],
  );
  const [lucas] = await consultar<{ id: string }>(`SELECT "id" FROM "e2e"."Jugador" WHERE "codigoRef" = 'JUG-LUCAS'`);
  const [ignacio] = await consultar<{ id: string }>(`SELECT "id" FROM "e2e"."Jugador" WHERE "codigoJugador" = $1`, [CODIGO_IGNACIO]);

  const ctxFamilia = await browser.newContext({ viewport: CELULAR });
  const ctxEscuela = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const familia = await ctxFamilia.newPage();
  const escuela = await ctxEscuela.newPage();
  try {
    await cerrarAvisos(familia);
    await cerrarAvisos(escuela);
    await login(familia, FAMILIA, "Demo1234!");

    // Con un solo hijo no hay selector: nada cambia para esas cuentas.
    await familia.goto("/jugador");
    await expect(familia.getByRole("heading", { name: /Carrera de Bautista/ })).toBeVisible();
    await expect(familia.getByRole("group", { name: "Elegir jugador" })).toHaveCount(0);

    // Un código desconocido, uno de otra escuela y uno que ya tiene acudiente
    // reciben la misma respuesta: el código es un secreto enumerable.
    const neutral = /No pudimos enviar la solicitud\. Revisa el código del jugador con la escuela/;
    const respuestas: string[] = [];
    for (const codigo of ["ZZZZ9999", CODIGO_OTRA_ESCUELA, CODIGO_GAEL]) {
      await pedirOtroHijo(familia, codigo);
      const aviso = familia.getByText(neutral);
      await expect(aviso).toBeVisible({ timeout: 15000 });
      respuestas.push((await aviso.textContent()) ?? "");
    }
    expect(new Set(respuestas).size).toBe(1);

    // El pedido de verdad: queda esperando y no se ve nada de ese jugador.
    await pedirOtroHijo(familia, CODIGO_DANTE);
    await expect(familia.getByText(/Solicitud enviada/)).toBeVisible({ timeout: 15000 });
    await expect(familia.getByText("Esperando a la escuela.")).toBeVisible({ timeout: 15000 });
    await expect(familia.getByText(CODIGO_DANTE)).toBeVisible();
    await familia.goto("/jugador");
    await expect(familia.getByText(/todavía no confirma tu vínculo/)).toBeVisible();
    await expect(familia.getByText(/Dante/)).toHaveCount(0);
    await expect(familia.getByRole("group", { name: "Elegir jugador" })).toHaveCount(0);

    // La dirección lo ve como una cuenta que ya existía, con la declaración firmada.
    await login(escuela, ADMIN, "Demo1234!");
    await escuela.goto("/escuela/jugadores");
    const pendientes = escuela.getByRole("region", { name: "Vínculos por confirmar" });
    await expect(pendientes).toContainText("Dante Aguirre");
    await expect(pendientes).toContainText("Cuenta existente");
    await expect(pendientes).toContainText("ya es acudiente de Bautista Ramírez");
    await expect(pendientes).toContainText("Correo verificado");
    const [filaDante] = await consultar<{ declaracionAcudienteVersion: string | null; declaracionAcudienteEn: Date | null }>(
      `SELECT "declaracionAcudienteVersion", "declaracionAcudienteEn" FROM "e2e"."Jugador" WHERE "codigoJugador" = $1`,
      [CODIGO_DANTE],
    );
    expect(filaDante.declaracionAcudienteVersion).toBe("1.0");
    expect(filaDante.declaracionAcudienteEn).not.toBeNull();
    const auditoria = await consultar(
      `SELECT 1 FROM "e2e"."AuditLog" WHERE "accion" = 'SOLICITAR_VINCULO' AND "motivo" = 'cuenta existente suma otro hijo'`,
    );
    expect(auditoria).toHaveLength(1);

    await pendientes.getByRole("button", { name: "Confirmar", exact: true }).click();
    await pendientes.getByRole("button", { name: "Sí, confirmar" }).click();
    await expect(pendientes.getByText(/Vínculo confirmado/)).toBeVisible({ timeout: 15000 });

    // Ahora son dos: aparece el selector, dice a quién se mira y no se desborda.
    await familia.goto("/jugador");
    const selector = familia.getByRole("group", { name: "Elegir jugador" });
    await expect(selector).toBeVisible();
    await expect(selector.getByRole("button", { name: /Bautista/ })).toHaveAttribute("aria-pressed", "true");
    await expect(familia.getByRole("heading", { name: /Carrera de Bautista/ })).toBeVisible();
    const sobra = await familia.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(sobra).toBeLessThanOrEqual(0);

    await selector.getByRole("button", { name: /Dante/ }).click();
    await expect(familia.getByRole("heading", { name: /Carrera de Dante/ })).toBeVisible({ timeout: 15000 });
    await expect(selector.getByRole("button", { name: /Dante/ })).toHaveAttribute("aria-pressed", "true");

    // La elección se recuerda y todo el panel la sigue.
    await familia.goto("/jugador/calendario");
    await expect(familia.getByText("Viendo a Dante")).toBeVisible();
    // El informe tiene sus propias fichas y dice a quién muestra (sin selector doble).
    await familia.goto("/jugador/informe");
    await expect(familia.getByText("Viendo a Dante")).toBeVisible();
    await expect(familia.getByRole("group", { name: "Elegir jugador" })).toHaveCount(0);
    await familia.goto("/jugador/perfil");
    await expect(familia.getByText("Viendo a Dante Aguirre")).toBeVisible();
    await expect(familia.getByText(/Dante Aguirre · Sub-12/)).toBeVisible();
    await familia.reload();
    await expect(familia.getByText(/Dante Aguirre · Sub-12/)).toBeVisible();
    // Lo de la cuenta (pagos, mensajes) no lleva selector: no depende del hijo.
    await familia.goto("/jugador/pagos");
    await expect(familia.getByRole("group", { name: "Elegir jugador" })).toHaveCount(0);

    // Nunca se confía en la cookie: un jugador de otra escuela, o uno que todavía no
    // está confirmado, cae al primero sin error ni pista.
    await pedirOtroHijo(familia, CODIGO_IGNACIO);
    await expect(familia.getByText(/Solicitud enviada/)).toBeVisible({ timeout: 15000 });
    const origen = new URL(familia.url()).origin;
    for (const forjado of [lucas.id, ignacio.id, "no-existe"]) {
      await ctxFamilia.addCookies([{ name: "jugador_activo", value: forjado, url: `${origen}/jugador` }]);
      await familia.goto("/jugador");
      await expect(familia.getByRole("heading", { name: /Carrera de Bautista/ })).toBeVisible();
      await expect(familia.getByText(/Lucas|Ignacio/)).toHaveCount(0);
    }

    // Un rechazo no desactiva una cuenta que ya tenía hijos.
    await escuela.goto("/escuela/jugadores");
    await expect(pendientes).toContainText("Ignacio Torres");
    await pendientes.getByRole("button", { name: "Rechazar", exact: true }).click();
    await pendientes.getByRole("button", { name: "Sí, rechazar" }).click();
    await expect(pendientes.getByText("Vínculo rechazado.")).toBeVisible({ timeout: 15000 });
    await expect(pendientes.getByText(/quedó desactivada/)).toHaveCount(0);
    const [cuenta] = await consultar<{ activo: boolean; desactivadaPorRechazoEn: Date | null }>(
      `SELECT "activo", "desactivadaPorRechazoEn" FROM "e2e"."User" WHERE "email" = $1`,
      [FAMILIA],
    );
    expect(cuenta.activo).toBe(true);
    expect(cuenta.desactivadaPorRechazoEn).toBeNull();
    const [rechazado] = await consultar<{ padreUserId: string | null; declaracionAcudienteEn: Date | null }>(
      `SELECT "padreUserId", "declaracionAcudienteEn" FROM "e2e"."Jugador" WHERE "id" = $1`,
      [ignacio.id],
    );
    expect(rechazado.padreUserId).toBeNull();
    expect(rechazado.declaracionAcudienteEn).toBeNull();
    await familia.goto("/jugador");
    await expect(familia.getByRole("group", { name: "Elegir jugador" })).toBeVisible();

    // La familia retira un pedido suyo que la escuela todavía no confirmó: libera el
    // cupo, borra la declaración y deja rastro. (El pedido se siembra para no gastar
    // intentos del límite de la cuenta.)
    await consultar(
      `UPDATE "e2e"."Jugador" SET "codigoJugador" = $1, "padreUserId" = (SELECT "id" FROM "e2e"."User" WHERE "email" = $2), "vinculoPorConfirmarDesde" = now(), "declaracionAcudienteEn" = now(), "declaracionAcudienteVersion" = '1.0' WHERE "nombre" = 'Lautaro' AND "apellido" = 'Gómez'`,
      [CODIGO_LAUTARO, FAMILIA],
    );
    await familia.goto("/jugador/cuenta");
    await expect(familia.getByText(CODIGO_LAUTARO)).toBeVisible();
    await familia.getByRole("button", { name: "Cancelar solicitud" }).click();
    // La pantalla ya se actualizó (el pedido salió de la lista) y, aun así, la familia
    // sigue viendo la confirmación: el mensaje no vive en la fila que desaparece.
    await expect(familia.getByRole("button", { name: "Cancelar solicitud" })).toHaveCount(0, { timeout: 15000 });
    await expect(familia.getByText(/Cancelaste tu solicitud/)).toBeVisible();
    await familia.waitForTimeout(1500);
    await expect(familia.getByText(/Cancelaste tu solicitud/)).toBeVisible();
    const [cancelado] = await consultar<{ padreUserId: string | null; vinculoPorConfirmarDesde: Date | null; declaracionAcudienteEn: Date | null }>(
      `SELECT "padreUserId", "vinculoPorConfirmarDesde", "declaracionAcudienteEn" FROM "e2e"."Jugador" WHERE "codigoJugador" = $1`,
      [CODIGO_LAUTARO],
    );
    expect(cancelado).toEqual({ padreUserId: null, vinculoPorConfirmarDesde: null, declaracionAcudienteEn: null });
    const rastro = await consultar(`SELECT 1 FROM "e2e"."AuditLog" WHERE "accion" = 'CANCELAR_VINCULO'`);
    expect(rastro).toHaveLength(1);
  } finally {
    await ctxFamilia.close();
    await ctxEscuela.close();
    // Deja la escuela como estaba para el resto de las pruebas.
    await consultar(`UPDATE "e2e"."Jugador" SET "padreUserId" = NULL, "vinculoPorConfirmarDesde" = NULL, "declaracionAcudienteEn" = NULL, "declaracionAcudienteVersion" = NULL WHERE "codigoJugador" IN ($1, $2, $3, $4)`, [CODIGO_DANTE, CODIGO_IGNACIO, CODIGO_GAEL, CODIGO_LAUTARO]);
  }
});
