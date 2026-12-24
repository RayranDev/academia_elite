import { test, expect } from "@playwright/test";
import { Client } from "pg";
import { eventoFuturo, login } from "./helpers";

async function consultar(sql: string, params: unknown[]) {
  const client = new Client({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query(sql, params);
  } finally {
    await client.end();
  }
}

/**
 * El entrenador cambia la convocatoria de un partido ya creado, sin cancelarlo:
 * quien entra recibe el aviso y puede responder, quien sigue conserva su respuesta y
 * quien sale también se entera.
 */
test("DT suma y quita convocados, y la familia se entera de cada cambio", async ({ browser }) => {
  test.slow();
  const titulo = `E2E Convocatoria ${Date.now().toString().slice(-6)}`;
  const f = eventoFuturo(72, 1);

  const ctxDt = await browser.newContext();
  const ctxFam = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const pd = await ctxDt.newPage();
  const pf = await ctxFam.newPage();
  // La bienvenida del primer ingreso tapa todo lo demás y no es lo que se prueba acá.
  await pf.addInitScript(() => sessionStorage.setItem("onboarding-jugador-sesion", "1"));
  // Los avisos de prioridad alta se abren solos al entrar: se aceptan y se sigue.
  const avisos = pf.getByRole("dialog", { name: "Avisos importantes" });
  await pf.addLocatorHandler(avisos, async () => {
    await avisos.getByRole("button", { name: "Aceptar" }).click();
  });
  try {
    await login(pd, "dt@demo.app", "Demo1234!");

    // 1) Partido sin Lucas: solo el primero del plantel que no es él.
    await pd.goto("/dt/calendario");
    await pd.getByRole("button", { name: "+ Nuevo evento" }).click();
    await pd.locator('select[name="tipo"]').selectOption("PARTIDO");
    await pd.locator('select[name="categoriaId"]').selectOption({ label: "Sub-10" });
    await pd.fill('input[name="titulo"]', titulo);
    await pd.getByLabel("Fecha").fill(f.fecha);
    await pd.getByLabel("Hora de inicio").selectOption(f.hora);
    await pd.getByLabel("Minuto de inicio").selectOption(f.minuto);
    await pd.getByLabel("Duración en horas").selectOption(f.duracionHoras);
    await pd.getByLabel("Duración en minutos").selectOption(f.duracionMinutos);
    const plantel = pd.locator('label:has(input[name="convocados"])');
    const otro = (await plantel.filter({ hasNotText: "Lucas García" }).first().innerText()).trim();
    await pd.getByRole("checkbox", { name: otro }).check();
    await pd.getByRole("button", { name: "Crear evento" }).click();
    await expect(pd.getByRole("dialog")).toHaveCount(0);
    await pd.goto("/dt/eventos");
    await pd.getByRole("link", { name: new RegExp(titulo) }).first().click();
    await expect(pd.getByText("Convocatoria · 0/1 confirmados")).toBeVisible();

    const dialogo = pd.getByRole("dialog", { name: "Editar convocatoria" });
    const guardar = dialogo.getByRole("button", { name: "Guardar y avisar" });

    // 2) Entra Lucas. Sin cambios, o vaciándola, no se puede guardar.
    await pd.getByRole("button", { name: "Editar convocatoria" }).click();
    await expect(guardar).toBeDisabled();
    await dialogo.getByRole("checkbox", { name: otro }).uncheck();
    await expect(dialogo.getByText("Deja al menos un convocado")).toBeVisible();
    await expect(guardar).toBeDisabled();
    await dialogo.getByRole("checkbox", { name: otro }).check();
    await dialogo.getByRole("checkbox", { name: "Lucas García" }).check();
    await expect(dialogo.getByText("Entran: Lucas García")).toBeVisible();
    await dialogo.screenshot({ path: "scratch/convocatoria/dialogo.png" });
    await guardar.click();
    await expect(
      pd.getByText("Convocatoria actualizada: entró 1 jugador. Avisamos a su familia."),
    ).toBeVisible();
    await expect(pd.getByText("Convocatoria · 0/2 confirmados")).toBeVisible();
    await pd.screenshot({ path: "scratch/convocatoria/detalle-dt.png", fullPage: true });

    // 3) La familia recibe el aviso, que abre el partido, y confirma.
    await login(pf, "jugador@demo.app", "Demo1234!");
    await pf.getByRole("button", { name: /Notificaciones/ }).click();
    await pf.getByText(`Lucas está en la convocatoria de "${titulo}"`).click();
    await expect(pf).toHaveURL(/\/jugador\/eventos\//);
    await pf.getByRole("button", { name: "Confirmar asistencia" }).click();
    await expect(pf.getByText("Listo, confirmaste la asistencia.")).toBeVisible();

    // 4) Sale el otro: Lucas sigue confirmado.
    await pd.reload();
    await expect(pd.getByText("Convocatoria · 1/2 confirmados")).toBeVisible();
    await pd.getByRole("button", { name: "Editar convocatoria" }).click();
    await dialogo.getByRole("checkbox", { name: otro }).uncheck();
    await guardar.click();
    await expect(pd.getByText("Convocatoria · 1/1 confirmados")).toBeVisible();

    // 5) Vuelve el otro y sale Lucas: su familia recibe el aviso y ya no puede responder.
    await pd.getByRole("button", { name: "Editar convocatoria" }).click();
    await dialogo.getByRole("checkbox", { name: otro }).check();
    await dialogo.getByRole("checkbox", { name: "Lucas García" }).uncheck();
    await expect(dialogo.getByText("Salen: Lucas García")).toBeVisible();
    await guardar.click();
    await expect(pd.getByText("Convocatoria · 0/1 confirmados")).toBeVisible();

    // Sin recargar: con señal, el refresco automático trae el cambio a la pantalla abierta.
    await pf.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect(
      pf.getByText("Tu hijo/a no está en la convocatoria de este evento."),
    ).toBeVisible();
    await pf.screenshot({ path: "scratch/convocatoria/familia.png", fullPage: true });
    await pf.getByRole("button", { name: /Notificaciones/ }).click();
    await expect(pf.getByText(`Esta vez Lucas no estará en la convocatoria de "${titulo}"`)).toBeVisible();
    // El panel entra completo en la pantalla del celular.
    const panel = (await pf.getByRole("dialog", { name: "Notificaciones" }).boundingBox())!;
    expect(panel.x).toBeGreaterThanOrEqual(0);
    expect(panel.x + panel.width).toBeLessThanOrEqual(390);
    await pf.screenshot({ path: "scratch/convocatoria/aviso.png" });
    await pf.keyboard.press("Escape");
    await expect(pf.getByRole("dialog", { name: "Notificaciones" })).toHaveCount(0);

    // 6) Sin señal, marcar como leída no falla en silencio, y el refresco automático
    // (cada minuto y al volver a la pestaña) no reemplaza la página por un error.
    await pf.getByRole("button", { name: /Notificaciones/ }).click();
    await ctxFam.setOffline(true);
    await pf.getByRole("button", { name: "Marcar todas" }).click();
    await expect(pf.getByText("No se pudieron marcar como leídas.")).toBeVisible();
    await pf.getByText(`Esta vez Lucas no estará en la convocatoria de "${titulo}"`).click();
    await expect(pf.getByText("No se pudo marcar como leída.")).toBeVisible();
    await pf.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await pf.waitForTimeout(1500);
    await expect(pf.getByRole("heading", { name: titulo })).toBeVisible();
    await ctxFam.setOffline(false);

    // 7) Con la sesión abierta la convocatoria se cierra, y la pantalla dice por qué.
    await consultar(
      `UPDATE "e2e"."Evento" SET "sesionIniciadaAt" = now() WHERE "titulo" = $1`,
      [titulo],
    );
    await pd.reload();
    await expect(
      pd.getByText("La convocatoria solo se puede cambiar antes de que empiece el evento."),
    ).toBeVisible();
    await expect(pd.getByRole("button", { name: "Editar convocatoria" })).toHaveCount(0);
  } finally {
    await ctxDt.close();
    await ctxFam.close();
  }
});
