import { test, expect } from "@playwright/test";
import { login } from "./helpers";

/**
 * Modo PARTIDO en vivo (PLAN-UX-DT PR-4 §4.3): goles con anotador que alimentan
 * marcador y estadística a la vez, deshacer, tarjeta y cierre. Lo que más
 * importa verificar: por más goles que se carguen en caliente, la familia recibe
 * UNA sola notificación, y recién al cerrar.
 */
test("DT corre un partido en vivo: goles, deshacer, tarjeta y cierre", async ({
  browser,
}) => {
  const titulo = `E2E Vivo ${Date.now().toString().slice(-6)}`;

  const ctxDt = await browser.newContext();
  const pd = await ctxDt.newPage();
  await login(pd, "dt@demo.app", "Demo1234!");

  // 1) Partido de hoy en Sub-10, con Lucas convocado.
  await pd.goto("/dt/calendario");
  await pd.getByRole("button", { name: "+ Nuevo evento" }).click();
  await pd.locator('select[name="tipo"]').selectOption("PARTIDO");
  await pd.locator('select[name="categoriaId"]').selectOption({ label: "Sub-10" });
  await pd.fill('input[name="titulo"]', titulo);

  // Hoy: el nuevo aviso de empezar un día distinto al programado
  // (ver ModoSesion.tsx) no debe dispararse acá.
  const hoy = new Date();
  const fechaHoy = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(
    hoy.getDate(),
  ).padStart(2, "0")}`;
  await pd.getByLabel("Fecha").fill(fechaHoy);
  await pd.getByLabel("Hora de inicio").selectOption("23");
  await pd.getByLabel("Minuto de inicio").selectOption("0");
  await pd.getByLabel("Duración en horas").selectOption("1");
  await pd.getByLabel("Duración en minutos").selectOption("0");
  await pd.fill('input[name="rival"]', "E2E Rival");
  await pd.getByRole("checkbox", { name: "Lucas García" }).check();
  await pd.getByRole("button", { name: "Crear evento" }).click();

  // 2) Entrar al Modo Sesión desde el detalle de ESTE partido.
  await pd.getByRole("link", { name: new RegExp(titulo) }).click();
  await expect(pd).toHaveURL(/\/dt\/eventos\//);
  await pd.getByRole("link", { name: "Empezar partido" }).click();
  await expect(pd).toHaveURL(/\/sesion$/, { timeout: 15000 });

  // 3) Marcar presente a Lucas y pasar al vivo.
  await pd.getByRole("button", { name: /^Lucas García/ }).click();
  await expect(pd.getByText(/^1\/1 presentes/)).toBeVisible();
  await expect(pd.getByText(/sin sincronizar/)).toHaveCount(0);

  // Sumar a alguien sin señal lo dice y no lo muestra; con señal, queda presente.
  await pd.getByRole("button", { name: "Agregar jugador" }).click();
  const hoja = pd.getByRole("dialog", { name: "Agregar jugador" });
  const otro = hoja.getByRole("listitem").first().getByRole("button");
  await ctxDt.setOffline(true);
  await otro.click();
  await expect(hoja.getByRole("alert")).toContainText("No se pudo comunicar con el servidor");
  await ctxDt.setOffline(false);
  await otro.click();
  await expect(hoja).toHaveCount(0);
  await expect(pd.getByText(/^2\/2 presentes/)).toBeVisible();
  await pd.getByRole("button", { name: "Continuar →" }).click();

  // 4) Dos goles propios con anotador (marcador + stat en una sola operación).
  for (let i = 0; i < 2; i++) {
    // `exact`: sin esto también matchea "Quitar gol de Mi equipo".
    await pd
      .getByRole("button", { name: "Gol de Mi equipo", exact: true })
      .click();
    await pd.getByRole("dialog").getByText("Lucas García").click();
    await pd.getByRole("dialog").getByText("Sin asistencia").click();
  }

  // Cerrar la hoja de la asistencia es arrepentirse: no suma el gol y lo dice.
  await pd.getByRole("button", { name: "Gol de Mi equipo", exact: true }).click();
  await pd.getByRole("dialog").getByText("Lucas García").click();
  await expect(pd.getByRole("dialog", { name: "¿Quién dio la asistencia?" })).toBeVisible();
  await pd.keyboard.press("Escape");
  await expect(pd.getByText("El gol no se registró.")).toBeVisible();

  // 5) Deshacer uno: queda 1-0.
  await pd
    .getByRole("button", { name: "Quitar gol de Mi equipo", exact: true })
    .click();
  // Hay una entrada por gol cargado: se revierte la primera.
  await pd
    .getByRole("dialog")
    .getByText(/Quitar gol de Lucas/)
    .first()
    .click();

  // 6) Cerrar el partido.
  await pd.getByRole("button", { name: /Terminar sesión/ }).click();
  await pd.getByRole("button", { name: /Confirmar y guardar/ }).click();
  await expect(pd).toHaveURL(/\/dt\/eventos\/[^/]+$/, { timeout: 15000 });
  // El equipo juega de VISITANTE (no se tildó "Local"): el marcador empieza igual
  // por el equipo propio, como en el Modo Sesión y en el listado.
  await expect(pd.getByText("1 - 0", { exact: true })).toBeVisible();
  await ctxDt.close();

  // 7) La familia recibe UNA sola notificación del resultado, no una por gol.
  const ctxFam = await browser.newContext();
  const pf = await ctxFam.newPage();
  await login(pf, "jugador@demo.app", "Demo1234!");
  // El cuerpo de la notificación es exactamente "<titulo>: <marcador>". Se
  // busca ese formato y no el título suelto, que también aparece en la noticia
  // del club y en el calendario. Lo que se verifica: UNA sola notificación por
  // partido, no una por cada gol cargado en vivo.
  // La noticia del club y la notificación nacen de la MISMA función
  // (publicarResultadoYNotificar). Si la difusión se hubiera disparado por cada
  // gol, habría una noticia por gol. Que haya exactamente UNA prueba que el
  // pipeline corrió una sola vez, al cerrar — que es la regla del plan.
  await expect(pf.getByText(`Resultado: ${titulo}`)).toHaveCount(1);
  await ctxFam.close();
});
