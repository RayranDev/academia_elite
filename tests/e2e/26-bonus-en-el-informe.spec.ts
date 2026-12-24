import { test, expect } from "@playwright/test";
import { login } from "./helpers";

// La siembra deja a Lucas con el logro "Asistencia perfecta" (+1 en FIS) sin usar.
// La evaluación siguiente lo gasta: el DT y la familia ven qué sumó y dónde.
test("la evaluación y el informe dicen qué puntos vienen de los logros", async ({ browser }) => {
  test.slow();
  const dt = await (await browser.newContext()).newPage();
  await login(dt, "dt@demo.app", "Demo1234!");
  await dt.goto("/dt/plantilla");
  await dt.getByRole("link", { name: /Lucas García/ }).first().click();
  await expect(dt).toHaveURL(/\/dt\/jugadores\//);
  await dt.goto(`${dt.url()}/evaluar`);

  const fisicas = {
    sprint30mSeg: "5.6",
    saltoVerticalCm: "30",
    agilidadIllinoisSeg: "18.5",
    resistenciaYoyoNivel: "9",
  };
  for (const [name, valor] of Object.entries(fisicas)) {
    await dt.fill(`input[name="${name}"]`, valor);
  }
  const notas = dt.locator("[data-nota]");
  await expect(notas).toHaveCount(8);
  for (const nota of await notas.all()) {
    await nota.getByRole("button", { name: "7", exact: true }).click();
  }
  await dt.getByRole("button", { name: "Guardar evaluación y actualizar carta" }).click();
  await expect(dt.getByText("Incluye +1 en FIS por logros.")).toBeVisible();
  await dt.context().close();

  const familia = await (await browser.newContext()).newPage();
  await login(familia, "jugador@demo.app", "Demo1234!");
  await familia.goto("/jugador/informe");
  // Solo la carta nueva: la anterior nació sin bonus.
  await expect(familia.getByText("Incluye +1 en FIS por logros")).toHaveCount(1);
  // La siembra usó otra tabla de pruebas físicas: se avisa y no se festeja la suba.
  await expect(familia.getByText(/cambió la tabla de las pruebas físicas/)).toBeVisible();
  await expect(familia.getByText("Donde más creció:")).toHaveCount(0);
  await expect(familia.getByText(/^Antes: \d+$/)).toBeVisible();
  await familia.context().close();
});
