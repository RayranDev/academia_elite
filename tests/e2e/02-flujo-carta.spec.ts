import { test, expect } from "@playwright/test";
import { login } from "./helpers";

// Flujo crítico 1: código → registro padre → aprobación → evaluación → carta.
test("escuela genera código → familia se registra → DT aprueba y evalúa → nace la carta", async ({
  browser,
}) => {
  const ts = Date.now().toString().slice(-6);
  // Marcador único estable bajo Title Case (formatearNombre): "Fam123456" no se altera.
  const apellido = `Fam${ts}`;
  const email = `padre${ts}@e2e.test`;

  // 1) Escuela genera un código para Sub-12
  const ctxEsc = await browser.newContext();
  const pe = await ctxEsc.newPage();
  await login(pe, "escuela@demo.app", "Demo1234!");
  await pe.goto("/escuela/codigos");
  await pe.getByRole("button", { name: "+ Generar código" }).click();
  await pe.locator('select[name="categoriaId"]').selectOption({ label: "Sub-12" });
  await pe.getByRole("button", { name: "Generar", exact: true }).click();
  const codigo = (await pe.getByTestId("codigo-generado").innerText()).trim();
  expect(codigo).toMatch(/^[A-Z0-9]{8}$/);
  await ctxEsc.close();

  // 2) La familia se registra con el código
  const ctxFam = await browser.newContext();
  const pf = await ctxFam.newPage();
  await pf.goto(`/registro/${codigo}`);
  await pf.fill('input[name="padreNombre"]', "Padre E2E");
  await pf.fill('input[name="padreEmail"]', email);
  await pf.fill('input[name="password"]', "Demo1234!");
  await pf.fill('input[name="confirmacion"]', "Demo1234!");
  await pf.fill('input[name="jugadorNombre"]', "HijoE2E");
  await pf.fill('input[name="jugadorApellido"]', apellido);
  await pf.fill('input[name="fechaNacimiento"]', "2013-05-10");
  await pf.locator('select[name="posicion"]').selectOption("DEL");
  // Habeas data: aceptar el tratamiento de datos es obligatorio para registrarse.
  await pf.check('input[name="declaraAcudiente"]');
  await pf.check('input[name="aceptaTerminos"]');
  await pf.getByRole("button", { name: "Crear cuenta" }).click();
  // Auto-login: tras registrar con código válido, la familia entra directo a su hub.
  await expect(pf).toHaveURL(/\/jugador/, { timeout: 10000 });
  await ctxFam.close();

  // 3) El DT aprueba la solicitud y evalúa
  const ctxDt = await browser.newContext();
  const pd = await ctxDt.newPage();
  await login(pd, "dt@demo.app", "Demo1234!");
  await pd.goto("/dt/solicitudes");
  const tarjeta = pd.locator("div.rounded-2xl").filter({ hasText: apellido });
  await expect(tarjeta).toBeVisible();
  await tarjeta.getByRole("button", { name: "Aprobar" }).click();
  // La solicitud aprobada desaparece de la lista (confirma que surtió efecto).
  await expect(
    pd.locator("div.rounded-2xl").filter({ hasText: apellido }),
  ).toHaveCount(0);

  // La grilla vive en /dt/plantilla: /dt pasó a ser el home "Hoy" (PR-2 · B1).
  await pd.goto("/dt/plantilla");
  await pd.getByRole("link", { name: new RegExp(apellido) }).first().click();
  await expect(pd).toHaveURL(/\/dt\/jugadores\//);
  await pd.getByRole("link", { name: "Evaluar ahora" }).click();

  // Las 4 físicas son medidas reales → siguen siendo inputs numéricos.
  const fisicas: Record<string, string> = {
    sprint30mSeg: "5.0",
    saltoVerticalCm: "38",
    agilidadIllinoisSeg: "16.8",
    resistenciaYoyoNivel: "13",
  };
  // Tocar el nombre de la prueba lleva a su campo, y cada nota se anuncia con su grupo.
  await pd.getByText("Sprint 30 m (seg)").click();
  await expect(pd.locator('input[name="sprint30mSeg"]')).toBeFocused();
  await expect(pd.getByRole("group", { name: "Actitud" })).toBeVisible();
  for (const [name, valor] of Object.entries(fisicas)) {
    await pd.fill(`input[name="${name}"]`, valor);
  }
  // Las 8 notas (técnicas + mentalidad) ahora son botonera 1-10 (B5): se elige
  // el botón dentro del grupo de cada nota, no se escribe un número.
  const notas = [
    "controlBalon",
    "pase",
    "tiro",
    "regate",
    "actitud",
    "concentracion",
    "trabajoEquipo",
    "resiliencia",
  ];
  for (const name of notas) {
    // Cada grupo de nota lleva data-nota; se toca el botón "8".
    await pd
      .locator(`[data-nota="${name}"]`)
      .getByRole("button", { name: "8", exact: true })
      .click();
  }
  await pd
    .getByRole("button", { name: "Guardar evaluación y generar carta" })
    .click();

  // La carta nace
  await expect(pd.getByText("¡La carta nació!")).toBeVisible();
  await ctxDt.close();
});
