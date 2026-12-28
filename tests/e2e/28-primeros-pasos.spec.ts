import { test, expect, type Page } from "@playwright/test";
import { Client } from "pg";
import { login } from "./helpers";

// La escuela nueva sabe qué sigue, la familia se entera de que hay carta y el súper
// admin ve cuántas escuelas llegan. Datos de prueba solo en el schema `e2e`.

const CLAVE = "Demo1234!";
const ADMIN_NUEVO = "primeros-pasos@e2e.test";
// Cuenta propia: el spec 08 cambia la contraseña de la del seed.
const SUPER_ADMIN = "primeros-pasos-plataforma@e2e.test";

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
  const bienvenida = page.getByRole("dialog", { name: /la bienvenida/i });
  await page.addLocatorHandler(bienvenida, async () => {
    await bienvenida.getByRole("button", { name: "Lo hago después" }).click();
  });
}

test("una escuela recién creada ve el próximo paso y la guía avanza sola", async ({ browser }) => {
  await consultar(
    `INSERT INTO "e2e"."Escuela" ("id", "nombre", "slug") VALUES ('esc-pasos', 'Escuela Nueva', 'escuela-nueva-pasos')`,
  );
  // Misma clave y misma política aceptada que la dirección de la demo.
  await consultar(
    `INSERT INTO "e2e"."User" ("id", "email", "passwordHash", "nombre", "rol", "escuelaId", "emailVerificado", "terminosAceptadosEn", "terminosVersion", "updatedAt")
     SELECT 'usr-pasos', $1, "passwordHash", 'Dirección Nueva', 'ESCUELA_ADMIN', 'esc-pasos', true, "terminosAceptadosEn", "terminosVersion", now()
     FROM "e2e"."User" WHERE "email" = 'escuela@demo.app'`,
    [ADMIN_NUEVO],
  );
  await consultar(
    `INSERT INTO "e2e"."User" ("id", "email", "passwordHash", "nombre", "rol", "updatedAt")
     SELECT 'usr-pasos-plataforma', $1, "passwordHash", 'Plataforma', 'SUPER_ADMIN', now()
     FROM "e2e"."User" WHERE "email" = 'escuela@demo.app'`,
    [SUPER_ADMIN],
  );

  const escuela = await (await browser.newContext()).newPage();
  await login(escuela, ADMIN_NUEVO, CLAVE);
  const guia = escuela.getByRole("region", { name: "Pon en marcha tu escuela" });
  await expect(guia).toContainText("0 de 6 pasos listos");
  // Sin jugadores no hay tablero en cero que tape la guía.
  for (const titulo of ["Por atender", "Plantel", /^Cobranza/]) {
    await expect(escuela.getByRole("region", { name: titulo })).toHaveCount(0);
  }

  await guia.getByRole("link", { name: "Crear categoría" }).click();
  await escuela.getByLabel("Nombre").first().fill("Sub-10");
  await escuela.getByRole("button", { name: "Crear categoría" }).click();
  await expect(escuela.getByText("Sub-10").first()).toBeVisible();

  await escuela.goto("/escuela");
  await expect(guia).toContainText("1 de 6 pasos listos");
  await expect(guia.locator('[aria-current="step"]')).toContainText("Suma a un entrenador");
  await expect(guia.getByRole("link", { name: "Sumar entrenador" })).toBeVisible();

  // El súper admin ve que falta un entrenador, sin el nombre de la escuela.
  await consultar(
    `INSERT INTO "e2e"."Lead" ("id", "nombreEscuela", "contactoNombre", "contactoEmail", "ciudad", "estado")
     VALUES ('lead-pasos', 'Club Interesado', 'Contacto', 'lead-pasos@e2e.test', 'Cali', 'NUEVO')`,
  );
  const admin = await (await browser.newContext()).newPage();
  await login(admin, SUPER_ADMIN, CLAVE);
  await expect(admin.getByRole("heading", { name: "Primeros pasos de las escuelas nuevas" })).toBeVisible();
  await expect(admin.getByRole("listitem").filter({ hasText: "Sumar un entrenador" })).toContainText("1");
  await expect(admin.getByText("Escuela Nueva")).toHaveCount(0);

  // Lo que espera una acción va primero y lleva a la lista ya filtrada.
  await admin.getByRole("region", { name: "Por atender" }).getByRole("link", { name: "Contactar", exact: true }).click();
  await expect(admin).toHaveURL(/\/admin\/leads\?estado=NUEVO$/);
  await expect(admin.getByText("Club Interesado")).toBeVisible();
});

test("la evaluación avisa a la familia y el aviso abre la carta de ese hijo", async ({ browser }) => {
  test.setTimeout(90_000);
  const [bautista] = await consultar<{ id: string; escuelaId: string; padreUserId: string }>(
    `SELECT j."id", j."escuelaId", j."padreUserId" FROM "e2e"."Jugador" j JOIN "e2e"."User" u ON u."id" = j."padreUserId"
     WHERE u."email" = 'elite-familia@demo.app' AND j."nombre" = 'Bautista'`,
  );
  // Un segundo hijo confirmado, para comprobar que el aviso abre el que corresponde.
  const [hermano] = await consultar<{ id: string }>(
    `UPDATE "e2e"."Jugador" SET "padreUserId" = $1, "vinculoPorConfirmarDesde" = NULL
     WHERE "nombre" = 'Ignacio' AND "apellido" = 'Torres' RETURNING "id"`,
    [bautista.padreUserId],
  );
  await consultar(`UPDATE "e2e"."Escuela" SET "primeraCartaVistaEn" = NULL WHERE "id" = $1`, [bautista.escuelaId]);

  try {
    const dt = await (await browser.newContext()).newPage();
    await cerrarAvisos(dt);
    await login(dt, "elite-dt@demo.app", CLAVE);
    await dt.goto(`/dt/jugadores/${bautista.id}/evaluar`);
    for (const [campo, valor] of [
      ["sprint30mSeg", "5.0"],
      ["saltoVerticalCm", "38"],
      ["agilidadIllinoisSeg", "16.8"],
      ["resistenciaYoyoNivel", "13"],
    ]) {
      await dt.fill(`input[name="${campo}"]`, valor);
    }
    for (const nota of await dt.locator("[data-nota]").all()) {
      await nota.getByRole("button", { name: "8", exact: true }).click();
    }
    await dt.getByRole("button", { name: "Guardar evaluación y actualizar carta" }).click();
    await expect(dt.getByText("¡Carta actualizada!")).toBeVisible();

    const familia = await (await browser.newContext()).newPage();
    await cerrarAvisos(familia);
    await login(familia, "elite-familia@demo.app", CLAVE);
    const elegir = familia.getByRole("group", { name: "Elegir jugador" });
    await elegir.getByRole("button", { name: /Ignacio/ }).click();
    await expect(familia.getByRole("heading", { name: /Carrera de Ignacio/ })).toBeVisible();

    await familia.getByRole("button", { name: /^Notificaciones/ }).click();
    await familia.getByRole("button", { name: /La carta de Bautista se actualizó/ }).click();
    await expect(familia.getByRole("heading", { name: /Carrera de Bautista/ })).toBeVisible();
    await expect(familia).toHaveURL(/\/jugador$/);
    await expect(elegir.getByRole("button", { name: /Bautista/ })).toHaveAttribute("aria-pressed", "true");

    await expect
      .poll(async () => {
        const [e] = await consultar<{ vista: Date | null }>(
          `SELECT "primeraCartaVistaEn" AS vista FROM "e2e"."Escuela" WHERE "id" = $1`,
          [bautista.escuelaId],
        );
        return e.vista !== null;
      })
      .toBe(true);

    // Un hijo ajeno en la dirección no abre nada: queda el que ya se miraba.
    await familia.goto("/jugador?hijo=no-existe");
    await expect(familia.getByRole("heading", { name: /Carrera de Bautista/ })).toBeVisible();
  } finally {
    await consultar(`UPDATE "e2e"."Jugador" SET "padreUserId" = NULL WHERE "id" = $1`, [hermano.id]);
  }
});

test("quien nunca fue evaluado no figura como vencido", async ({ browser }) => {
  // «Hoy» muestra los primeros cinco por apellido y otros specs dejan jugadores sin
  // evaluar: con este apellido siempre entra.
  const [jugador] = await consultar<{ id: string; apellido: string }>(
    `INSERT INTO "e2e"."Jugador" ("id", "escuelaId", "categoriaId", "nombre", "apellido", "fechaNacimiento", "posicion", "estado")
     SELECT 'jug-estreno', j."escuelaId", j."categoriaId", 'Estreno', 'Aasinevaluar', now() - interval '12 years', 'DEL', 'ACTIVO'
     FROM "e2e"."Jugador" j JOIN "e2e"."User" u ON u."id" = j."padreUserId"
     WHERE u."email" = 'elite-familia@demo.app' LIMIT 1 RETURNING "id", "apellido"`,
  );
  try {
    const dt = await (await browser.newContext()).newPage();
    await cerrarAvisos(dt);
    await login(dt, "elite-dt@demo.app", CLAVE);
    const estreno = dt.getByRole("region", { name: "Primera evaluación" });
    await expect(estreno).toContainText(jugador.apellido);

    await dt.goto("/dt/plantilla?filtro=SIN_EVALUAR");
    await expect(dt.getByRole("button", { name: "Sin evaluar" })).toHaveAttribute("aria-pressed", "true");
    const carta = dt.getByRole("link", { name: new RegExp(jugador.apellido) });
    await expect(carta).toHaveAttribute("href", `/dt/jugadores/${jugador.id}/evaluar`);
    await dt.getByRole("button", { name: "Vencidas" }).click();
    await expect(carta).toHaveCount(0);

    // La dirección llega a los mismos jugadores: el inicio abre la lista ya filtrada.
    const direccion = await (await browser.newContext()).newPage();
    await cerrarAvisos(direccion);
    await login(direccion, "elite-admin@demo.app", CLAVE);
    await direccion
      .getByRole("listitem")
      .filter({ hasText: /jugador(es)? sin carta/ })
      .getByRole("link", { name: "Ver quiénes" })
      .click();
    const filtro = direccion.getByLabel("Filtrar por evaluación");
    await expect(filtro).toHaveValue("SIN_EVALUAR");
    await expect(direccion.getByText(new RegExp(jugador.apellido))).toBeVisible();
    await filtro.selectOption("VENCIDA");
    await expect(direccion).toHaveURL(/evaluacion=VENCIDA/);
    await expect(direccion.getByText(new RegExp(jugador.apellido))).toHaveCount(0);
  } finally {
    await consultar(`DELETE FROM "e2e"."Jugador" WHERE "id" = $1`, [jugador.id]);
  }
});
