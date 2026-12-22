import { test, expect, type Browser, type Page } from "@playwright/test";
import { Client } from "pg";
import { login } from "./helpers";

// Lo que un entrenador inscribe no da acceso por sí solo: la cuenta de familia que
// crea queda con el vínculo POR CONFIRMAR y es la dirección de la escuela la que
// decide. Hasta entonces la familia no ve nada del jugador, y el entrenador no
// puede dejarse a sí mismo como acudiente con una variante de su propio correo.
// Solo en el schema `e2e`.

const DT = "elite-dt@demo.app";
const ADMIN = "elite-admin@demo.app";
const CLAVE = "Demo1234!";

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

/** El entrenador da de alta un jugador con acudiente; devuelve la contraseña temporal. */
async function inscribir(page: Page, nombre: string, emailFamilia: string): Promise<string> {
  await page.goto("/dt/plantilla");
  await page.getByRole("button", { name: "+ Nuevo jugador" }).click();
  const dialogo = page.getByRole("dialog");
  await dialogo.locator('[name="nombre"]').fill(nombre);
  await dialogo.locator('[name="apellido"]').fill("Inscrito");
  await dialogo.locator('[name="fechaNacimiento"]').fill("2014-05-20");
  await dialogo.locator('[name="posicion"]').selectOption("MED");
  await dialogo.locator('[name="categoriaId"]').selectOption({ index: 1 });
  await dialogo.getByRole("button", { name: "Siguiente" }).click();
  await dialogo.getByRole("button", { name: "Siguiente" }).click();
  await dialogo.getByLabel("Registrar al acudiente ahora").check();
  await dialogo.locator('[name="acudienteNombre"]').fill("Marta Inscrita");
  await dialogo.locator('[name="acudienteEmail"]').fill(emailFamilia);
  await dialogo.getByLabel(/autoriza el tratamiento de sus datos/).check();
  await dialogo.getByRole("button", { name: "Revisar" }).click();
  await dialogo.getByRole("button", { name: "Crear jugador" }).click();
  await expect(dialogo.getByText(/ya está en la plantilla/)).toBeVisible({ timeout: 20000 });
  // Se le dice al entrenador que la dirección decide y que la familia no verá nada.
  await expect(dialogo.getByText(/La dirección de la escuela debe confirmar/)).toBeVisible();
  const password = (await dialogo.locator("p.select-all.font-mono").innerText()).trim();
  await dialogo.getByRole("button", { name: "Listo" }).click();
  return password;
}

async function entrar(browser: Browser, email: string, clave: string) {
  const contexto = await browser.newContext();
  const page = await contexto.newPage();
  await cerrarAvisos(page);
  await login(page, email, clave);
  return { contexto, page };
}

test("el entrenador no puede inscribir con su propio correo, ni con una variante", async ({ browser }) => {
  test.slow();
  const ts = Date.now().toString().slice(-6);
  const { contexto, page } = await entrar(browser, DT, CLAVE);
  try {
    await page.goto("/dt/plantilla");
    await page.getByRole("button", { name: "+ Nuevo jugador" }).click();
    const dialogo = page.getByRole("dialog");
    await dialogo.locator('[name="nombre"]').fill(`Propio${ts}`);
    await dialogo.locator('[name="apellido"]').fill("Variante");
    await dialogo.locator('[name="fechaNacimiento"]').fill("2014-05-20");
    await dialogo.locator('[name="posicion"]').selectOption("MED");
    await dialogo.locator('[name="categoriaId"]').selectOption({ index: 1 });
    await dialogo.getByRole("button", { name: "Siguiente" }).click();
    await dialogo.getByRole("button", { name: "Siguiente" }).click();
    await dialogo.getByLabel("Registrar al acudiente ahora").check();
    await dialogo.locator('[name="acudienteNombre"]').fill("Yo Mismo");
    await dialogo.locator('[name="acudienteEmail"]').fill("ELITE-DT+familia@demo.app");
    await dialogo.getByLabel(/autoriza el tratamiento de sus datos/).check();
    await dialogo.getByRole("button", { name: "Revisar" }).click();
    await dialogo.getByRole("button", { name: "Crear jugador" }).click();
    await expect(
      dialogo.getByText("Ese correo no se puede usar para la familia. Escribe el correo del acudiente."),
    ).toBeVisible({ timeout: 15000 });
    // No se creó ni el jugador ni la cuenta.
    const jugadores = await consultar(`SELECT 1 FROM "e2e"."Jugador" WHERE "nombre" = $1`, [`Propio${ts}`]);
    expect(jugadores).toHaveLength(0);
  } finally {
    await contexto.close();
  }
});

test("lo que inscribe un entrenador queda por confirmar: la familia no ve nada hasta que la dirección confirma, y rechazar no toca otras cuentas", async ({
  browser,
}) => {
  test.slow();
  const ts = Date.now().toString().slice(-6);
  const nombreOk = `Insc${ts}`;
  const nombreNo = `Rech${ts}`;
  const emailOk = `inscrita${ts}@e2e.test`;
  const emailNo = `rechazada${ts}@e2e.test`;

  // 1) El entrenador inscribe a dos jugadores con acudiente.
  const dt = await entrar(browser, DT, CLAVE);
  let claveOk: string;
  try {
    claveOk = await inscribir(dt.page, nombreOk, emailOk);
    await inscribir(dt.page, nombreNo, emailNo);
  } finally {
    await dt.contexto.close();
  }

  // El vínculo nace por confirmar, solo como acudiente y apuntando a quien inscribió.
  const [fila] = await consultar<{
    padreUserId: string | null;
    cuentaUserId: string | null;
    vinculoPorConfirmarDesde: Date | null;
    vinculoInscritoPorId: string | null;
    dtId: string;
  }>(
    `SELECT j."padreUserId", j."cuentaUserId", j."vinculoPorConfirmarDesde", j."vinculoInscritoPorId",
            (SELECT "id" FROM "e2e"."User" WHERE "email" = $2) AS "dtId"
       FROM "e2e"."Jugador" j WHERE j."nombre" = $1`,
    [nombreOk, DT],
  );
  expect(fila.padreUserId).not.toBeNull();
  expect(fila.cuentaUserId).toBeNull();
  expect(fila.vinculoPorConfirmarDesde).not.toBeNull();
  expect(fila.vinculoInscritoPorId).toBe(fila.dtId);
  // La dirección recibió el aviso, sin datos de la familia.
  const avisos = await consultar<{ cuerpo: string }>(
    `SELECT n."cuerpo" FROM "e2e"."Notificacion" n
       JOIN "e2e"."User" u ON u."id" = n."userId"
      WHERE u."email" = $1 AND n."titulo" = 'Vínculo por confirmar' AND n."cuerpo" LIKE $2`,
    [ADMIN, `%${nombreOk}%`],
  );
  expect(avisos).toHaveLength(1);
  expect(avisos[0].cuerpo).not.toContain(emailOk);

  // 2) La familia entra con la temporal, la cambia y no ve nada del jugador.
  const fam = await entrar(browser, emailOk, claveOk);
  const nuevaClave = `Propia#${ts}-clave`;
  try {
    await expect(fam.page).toHaveURL(/\/cambiar-clave$/);
    await fam.page.locator('[name="actual"]').fill(claveOk);
    await fam.page.locator('[name="nueva"]').fill(nuevaClave);
    await fam.page.locator('[name="confirmacion"]').fill(nuevaClave);
    await fam.page.getByRole("button", { name: "Cambiar contraseña" }).click();
    await expect(fam.page).toHaveURL(/\/login\?clave=1$/, { timeout: 15000 });
    await login(fam.page, emailOk, nuevaClave);
    await fam.page.goto("/jugador");
    // Con el vínculo por confirmar no hay panel ni Política: solo la pantalla de espera.
    await expect(fam.page).toHaveURL(/\/esperando-confirmacion$/);
    await expect(fam.page.getByText("Falta que la escuela te confirme")).toBeVisible();
    await expect(fam.page.getByText(new RegExp(nombreOk))).toHaveCount(0);
    // Ni siquiera el código del jugador: no lo escribió ella.
    const [{ codigoJugador }] = await consultar<{ codigoJugador: string }>(
      `SELECT "codigoJugador" FROM "e2e"."Jugador" WHERE "nombre" = $1`,
      [nombreOk],
    );
    await expect(fam.page.getByText(codigoJugador)).toHaveCount(0);
    for (const ruta of ["/jugador/perfil", "/jugador/progreso", "/jugador/pagos"]) {
      await fam.page.goto(ruta);
      await expect(fam.page).toHaveURL(/\/esperando-confirmacion$/);
    }
  } finally {
    await fam.contexto.close();
  }

  // 3) La dirección ve quién inscribió, sin datos de salud, y solo confirma con el correo verificado.
  const adm = await entrar(browser, ADMIN, CLAVE);
  try {
    await adm.page.goto("/escuela/jugadores");
    const pendientes = adm.page.getByRole("region", { name: "Vínculos por confirmar" });
    const filaOk = pendientes.getByRole("listitem").filter({ hasText: nombreOk });
    await expect(filaOk).toContainText("Inscripción de un entrenador");
    await expect(filaOk).toContainText("Prof. Martín Herrera");
    await expect(filaOk).toContainText("Correo sin verificar");
    await expect(filaOk.getByRole("button", { name: "Confirmar", exact: true })).toBeDisabled();
    await expect(filaOk).not.toContainText(/alergia|EPS|salud/i);

    await consultar(`UPDATE "e2e"."User" SET "emailVerificado" = true, "emailVerificadoEn" = now() WHERE "email" = $1`, [emailOk]);
    await adm.page.reload();
    await filaOk.getByRole("button", { name: "Confirmar", exact: true }).click();
    await filaOk.getByRole("button", { name: "Sí, confirmar" }).click();
    await expect(pendientes.getByText(/Vínculo confirmado/)).toBeVisible({ timeout: 15000 });

    // Rechazar la otra inscripción: la cuenta no tenía otro jugador, queda desactivada, sin borrar nada.
    const filaNo = pendientes.getByRole("listitem").filter({ hasText: nombreNo });
    await filaNo.getByRole("button", { name: "Rechazar", exact: true }).click();
    await filaNo.getByRole("button", { name: "Sí, rechazar" }).click();
    await expect(pendientes.getByText(/Vínculo rechazado/)).toBeVisible({ timeout: 15000 });
  } finally {
    await adm.contexto.close();
  }

  const [rechazada] = await consultar<{ activo: boolean; desactivadaPorRechazoEn: Date | null }>(
    `SELECT "activo", "desactivadaPorRechazoEn" FROM "e2e"."User" WHERE "email" = $1`,
    [emailNo],
  );
  expect(rechazada.activo).toBe(false);
  expect(rechazada.desactivadaPorRechazoEn).not.toBeNull();
  const [jugadorRechazado] = await consultar<{ padreUserId: string | null; vinculoInscritoPorId: string | null; estado: string }>(
    `SELECT "padreUserId", "vinculoInscritoPorId", "estado" FROM "e2e"."Jugador" WHERE "nombre" = $1`,
    [nombreNo],
  );
  expect(jugadorRechazado.padreUserId).toBeNull();
  expect(jugadorRechazado.vinculoInscritoPorId).toBeNull();
  expect(jugadorRechazado.estado).not.toBe("ELIMINADO");

  // 4) Confirmada la inscripción, la familia ve a su hijo.
  const fam2 = await entrar(browser, emailOk, nuevaClave);
  try {
    // Confirmada vuelve a entrar al panel; como el alta asistida no sella la
    // Política, la acepta antes de ver nada.
    await fam2.page.goto("/jugador");
    await expect(fam2.page).toHaveURL(/\/aceptar-politica$/);
    await fam2.page.getByLabel(/He leído y acepto la Política/).check();
    await fam2.page.getByRole("button", { name: "Aceptar y continuar" }).click();
    await expect(fam2.page).toHaveURL(/\/jugador$/, { timeout: 15000 });
    await expect(fam2.page.getByRole("heading", { name: new RegExp(`Carrera de ${nombreOk}`) })).toBeVisible({
      timeout: 15000,
    });
  } finally {
    await fam2.contexto.close();
  }
});
