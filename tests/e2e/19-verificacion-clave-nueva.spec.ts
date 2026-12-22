import { test, expect } from "@playwright/test";
import { createHash } from "node:crypto";
import { Client } from "pg";
import { login } from "./helpers";

// La contraseña que fijó el personal no sobrevive a la verificación del titular.
// Escenario: la escuela da de alta al acudiente y ve la temporal; quien la vio entra,
// fija su propia clave y deja una sesión abierta; la familia entra con el código que
// llegó a su buzón y crea la suya; la del personal y su sesión ya no sirven.
// El correo no sale en e2e (sin RESEND_API_KEY): el código se fija en el schema
// aislado `e2e` (nombrado en la propia consulta: no puede tocar `public`).
const CODIGO = "482915";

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

async function fijarCodigoDeClave(email: string, codigo: string) {
  const [usuario] = await consultar<{ id: string }>(
    `SELECT "id" FROM "e2e"."User" WHERE "email" = $1`,
    [email],
  );
  const hash = createHash("sha256").update(`${usuario.id}:${codigo}`).digest("hex");
  const filas = await consultar(
    `UPDATE "e2e"."TokenAuth" SET "tokenHash" = $1
     WHERE "userId" = $2 AND "tipo" IN ('SET_PASSWORD', 'RECUPERACION') AND "usadoEn" IS NULL RETURNING "id"`,
    [hash, usuario.id],
  );
  expect(filas).toHaveLength(1);
}

test("la clave del personal deja de servir cuando la familia entra con el código de su correo", async ({
  browser,
}) => {
  test.slow();
  const ts = Date.now().toString().slice(-6);
  const nombre = `Verifica${ts}`;
  const email = `verifica${ts}@e2e.test`;
  const clavePersonal = `Personal#${ts}-clave`;
  const claveFamilia = `Familia#${ts}-propia`;

  // La escuela da de alta al acudiente y ve la contraseña temporal.
  const ctxEscuela = await browser.newContext();
  const pe = await ctxEscuela.newPage();
  const avisos = pe.getByRole("dialog", { name: "Avisos importantes" });
  await pe.addLocatorHandler(avisos, async () => {
    await avisos.getByRole("button", { name: "Aceptar" }).click();
  });
  await login(pe, "elite-admin@demo.app", "Demo1234!");
  await pe.goto("/escuela/jugadores");
  await pe.getByRole("button", { name: "+ Nuevo jugador" }).click();
  const dialogo = pe.getByRole("dialog").filter({ hasText: /Nuevo jugador|Jugador creado/ });
  await dialogo.locator('[name="nombre"]').fill(nombre);
  await dialogo.locator('[name="apellido"]').fill("Clave");
  await dialogo.locator('[name="fechaNacimiento"]').fill("2014-05-20");
  await dialogo.locator('[name="posicion"]').selectOption("MED");
  await dialogo.locator('[name="categoriaId"]').selectOption({ index: 1 });
  await dialogo.getByRole("button", { name: "Siguiente" }).click();
  await dialogo.getByRole("button", { name: "Siguiente" }).click();
  await dialogo.getByLabel("Registrar al acudiente ahora").check();
  await dialogo.locator('[name="acudienteNombre"]').fill("Marta Prueba");
  await dialogo.locator('[name="acudienteEmail"]').fill(email);
  await dialogo.getByLabel(/autoriza el tratamiento de sus datos/).check();
  await dialogo.getByRole("button", { name: "Revisar" }).click();
  await dialogo.getByRole("button", { name: "Crear jugador" }).click();
  await expect(dialogo.getByText(/ya está en la plantilla/)).toBeVisible({ timeout: 20000 });
  const temporal = (await dialogo.locator("p.select-all.font-mono").innerText()).trim();
  await ctxEscuela.close();

  // Quien vio la temporal entra, fija su propia clave y deja una sesión abierta.
  const ctxPersonal = await browser.newContext();
  const pp = await ctxPersonal.newPage();
  await login(pp, email, temporal);
  await expect(pp).toHaveURL(/\/cambiar-clave$/);
  await pp.locator('[name="actual"]').fill(temporal);
  await pp.locator('[name="nueva"]').fill(clavePersonal);
  await pp.locator('[name="confirmacion"]').fill(clavePersonal);
  await pp.getByRole("button", { name: "Cambiar contraseña" }).click();
  await expect(pp).toHaveURL(/\/login\?clave=1$/, { timeout: 15000 });
  await login(pp, email, clavePersonal);
  await expect(pp).toHaveURL(/\/aceptar-politica$/);

  // La familia entra con el código de su buzón y crea su contraseña.
  const ctxFamilia = await browser.newContext();
  const pf = await ctxFamilia.newPage();
  await pf.goto(`/recuperar?paso=codigo&email=${encodeURIComponent(email)}`);
  await pf.getByRole("button", { name: "Reenviar código" }).click();
  await expect(pf.getByText(/te enviamos un código/i)).toBeVisible();
  await fijarCodigoDeClave(email, CODIGO);
  await pf.locator('[name="codigo"]').fill(CODIGO);
  await pf.locator('[name="password"]').fill(claveFamilia);
  await pf.locator('[name="confirmacion"]').fill(claveFamilia);
  await pf.getByRole("button", { name: "Guardar contraseña" }).click();
  await expect(pf.getByText(/tu contraseña quedó guardada/i)).toBeVisible({ timeout: 15000 });
  const [cuenta] = await consultar<{ emailVerificado: boolean }>(
    `SELECT "emailVerificado" FROM "e2e"."User" WHERE "email" = $1`,
    [email],
  );
  expect(cuenta.emailVerificado).toBe(true);

  // La sesión abierta del personal murió y su contraseña ya no entra.
  await pp.goto("/aceptar-politica");
  await expect(pp).toHaveURL(/\/login/);
  await pp.locator('input[name="email"]').fill(email);
  await pp.locator('input[name="password"]').fill(clavePersonal);
  await pp.getByRole("button", { name: "Entrar" }).click();
  await expect(pp.getByText("Credenciales inválidas.")).toBeVisible({ timeout: 15000 });
  await ctxPersonal.close();

  // La familia sí entra con la suya.
  await login(pf, email, claveFamilia);
  await expect(pf).toHaveURL(/\/(aceptar-politica|jugador)/);
  await ctxFamilia.close();
});

test("verificar desde la sesión cierra las demás sesiones y la clave anterior", async ({
  browser,
}) => {
  test.slow();
  const FAMILIA = "elite-familia@demo.app";
  const claveNueva = "Propia#Elite-2026";
  const [original] = await consultar<{ passwordHash: string; id: string }>(
    `SELECT "id", "passwordHash" FROM "e2e"."User" WHERE "email" = $1`,
    [FAMILIA],
  );
  try {
    // Dos dispositivos con la misma contraseña (la familia y quien la conoce).
    const ctxA = await browser.newContext();
    const pa = await ctxA.newPage();
    await login(pa, FAMILIA, "Demo1234!");
    const ctxB = await browser.newContext();
    const pb = await ctxB.newPage();
    await login(pb, FAMILIA, "Demo1234!");

    // El personal restableció la cuenta: queda sin verificar.
    await consultar(`UPDATE "e2e"."User" SET "emailVerificado" = false WHERE "id" = $1`, [original.id]);
    await pa.goto("/jugador/cuenta");
    await pa.getByRole("button", { name: "Enviar código" }).click();
    await expect(pa.getByText(/código enviado/i)).toBeVisible();
    const codigo = "731946";
    const hash = createHash("sha256").update(`${original.id}:${codigo}`).digest("hex");
    const filas = await consultar(
      `UPDATE "e2e"."TokenAuth" SET "tokenHash" = $1
       WHERE "userId" = $2 AND "tipo" = 'VERIFICACION_EMAIL' AND "usadoEn" IS NULL RETURNING "id"`,
      [hash, original.id],
    );
    expect(filas).toHaveLength(1);

    // Sin contraseña nueva no verifica; con la misma de ahora, tampoco.
    const campo = pa.getByPlaceholder("Código de 6 dígitos").filter({ visible: true });
    const clave = pa.getByPlaceholder("Contraseña nueva (mín. 8)").filter({ visible: true });
    const repetir = pa.getByPlaceholder("Repite la contraseña").filter({ visible: true });
    await campo.fill(codigo);
    await clave.fill("Demo1234!");
    await repetir.fill("Demo1234!");
    await pa.getByRole("button", { name: "Verificar" }).click();
    await expect(pa.getByRole("alert").filter({ hasText: /contraseña/i }).first()).toBeVisible({
      timeout: 15000,
    });
    await expect(pa).toHaveURL(/\/jugador\/cuenta/);

    await clave.fill(claveNueva);
    await repetir.fill(claveNueva);
    await pa.getByRole("button", { name: "Verificar" }).click();
    await expect(pa).toHaveURL(/\/login\?verificado=1$/, { timeout: 15000 });

    // La otra sesión murió y la contraseña anterior ya no entra.
    await pb.goto("/jugador/cuenta");
    await expect(pb).toHaveURL(/\/login/);
    await pb.locator('input[name="email"]').fill(FAMILIA);
    await pb.locator('input[name="password"]').fill("Demo1234!");
    await pb.getByRole("button", { name: "Entrar" }).click();
    await expect(pb.getByText("Credenciales inválidas.")).toBeVisible({ timeout: 15000 });
    await login(pb, FAMILIA, claveNueva);
    await ctxA.close();
    await ctxB.close();
  } finally {
    await consultar(
      `UPDATE "e2e"."User" SET "passwordHash" = $1, "emailVerificado" = true WHERE "id" = $2`,
      [original.passwordHash, original.id],
    );
  }
});
