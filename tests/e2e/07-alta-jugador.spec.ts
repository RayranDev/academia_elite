import { test, expect } from "@playwright/test";
import { login } from "./helpers";

// Alta completa de un jugador por pasos: identidad, emergencia, acudiente y
// confirmación. La escuela carga TODO en un solo flujo y la familia entra con la
// contraseña temporal que se muestra una única vez.
test("la escuela da de alta un jugador con ficha y acudiente; la familia entra con su cuenta", async ({
  browser,
}) => {
  const ts = Date.now().toString().slice(-6);
  const nombre = `Alta${ts}`;
  const emailFamilia = `acudiente${ts}@e2e.test`;

  const ctxEsc = await browser.newContext();
  const pe = await ctxEsc.newPage();
  await login(pe, "escuela@demo.app", "Demo1234!");
  await pe.goto("/escuela/jugadores");
  await pe.getByRole("button", { name: "+ Nuevo jugador" }).click();
  const dialogo = pe.getByRole("dialog");

  // Validación en línea: no avanza con lo obligatorio vacío y lo dice.
  await dialogo.getByRole("button", { name: "Siguiente" }).click();
  await expect(dialogo.getByText("Nombre requerido.")).toBeVisible();
  await expect(dialogo.getByText("Elige una posición.")).toBeVisible();

  // Paso 1 · datos del jugador
  await dialogo.locator('[name="nombre"]').fill(nombre);
  await dialogo.locator('[name="apellido"]').fill("Completo");
  await dialogo.locator('[name="fechaNacimiento"]').fill("2014-05-20");
  await dialogo.locator('[name="posicion"]').selectOption("MED");
  await dialogo.locator('[name="categoriaId"]').selectOption({ label: "Sub-12" });
  await dialogo.locator('[name="tipoDocumento"]').selectOption("TI");
  await dialogo.locator('[name="numeroDocumento"]').fill("1023456789");
  await dialogo.getByRole("button", { name: "Siguiente" }).click();

  // Paso 2 · emergencia: opcional y sin datos de salud; esos los autoriza y
  // carga la familia desde su cuenta.
  await expect(dialogo.getByText("Todo este paso es opcional.")).toBeVisible();
  await expect(dialogo.locator('[name="eps"]')).toHaveCount(0);
  await expect(dialogo.locator('[name="alergias"]')).toHaveCount(0);
  await expect(dialogo.getByRole("checkbox", { name: /datos de salud/ })).toHaveCount(0);
  await dialogo.locator('[name="contactoEmergenciaNombre"]').fill("Rosa Pérez");
  await dialogo.getByRole("button", { name: "Siguiente" }).click();

  // Paso 3 · acudiente: el correo es obligatorio si se carga y se valida.
  await dialogo.getByLabel("Registrar al acudiente ahora").check();
  await dialogo.locator('[name="acudienteNombre"]').fill("Rosa Pérez");
  await dialogo.locator('[name="acudienteEmail"]').fill("no-es-un-correo");
  await dialogo.getByRole("button", { name: "Revisar" }).click();
  await expect(dialogo.getByText("El correo del acudiente no es válido.")).toBeVisible();
  await expect(dialogo.getByText(/Confirma que el acudiente autoriza/)).toBeVisible();
  await dialogo.locator('[name="acudienteEmail"]').fill(emailFamilia);
  await dialogo.getByLabel(/autoriza el tratamiento de sus datos/).check();
  await dialogo.getByRole("button", { name: "Revisar" }).click();

  // Paso 4 · confirmar: el número de documento no se repite en claro.
  await expect(dialogo.getByText(nombre)).toBeVisible();
  await expect(dialogo.getByText(emailFamilia)).toBeVisible();
  await expect(dialogo.getByText("1023456789")).toHaveCount(0);
  await dialogo.getByRole("button", { name: "Crear jugador" }).click();

  // Éxito: credenciales visibles una sola vez.
  await expect(dialogo.getByText(/ya está en la plantilla/)).toBeVisible({ timeout: 20000 });
  const password = (
    await dialogo.locator("p.select-all.font-mono").innerText()
  ).trim();
  expect(password.length).toBeGreaterThanOrEqual(12);
  await dialogo.getByRole("button", { name: "Listo" }).click();
  await expect(pe.getByText(`${nombre} Completo`).first()).toBeVisible({ timeout: 15000 });
  await ctxEsc.close();

  // La familia entra con la contraseña temporal y no llega a ninguna parte hasta
  // poner una propia: ni panel, ni Política, ni API.
  const ctxFam = await browser.newContext();
  const pf = await ctxFam.newPage();
  await login(pf, emailFamilia, password);
  await expect(pf).toHaveURL(/\/cambiar-clave$/);
  for (const ruta of ["/jugador", "/jugador/perfil", "/aceptar-politica", "/bloqueado"]) {
    await pf.goto(ruta);
    await expect(pf).toHaveURL(/\/cambiar-clave$/);
  }
  expect((await pf.request.get("/api/auditoria-export")).status()).toBe(401);

  const nueva = `Propia#${ts}-clave`;
  await pf.locator('[name="actual"]').fill(password);
  await pf.locator('[name="nueva"]').fill(nueva);
  await pf.locator('[name="confirmacion"]').fill(nueva);
  await pf.getByRole("button", { name: "Cambiar contraseña" }).click();
  await expect(pf).toHaveURL(/\/login\?clave=1$/, { timeout: 15000 });

  // Como el alta asistida no sella la aceptación de la Política, el siguiente
  // ingreso cae en la pantalla de aceptación y el panel queda bloqueado.
  await login(pf, emailFamilia, nueva);
  await expect(pf).toHaveURL(/\/aceptar-politica$/);
  await expect(
    pf.getByRole("heading", { name: "Antes de continuar" }),
  ).toBeVisible();
  // La Política completa está en pantalla (primera y última sección).
  await expect(pf.getByText("1. Responsable del tratamiento")).toBeVisible();
  await expect(pf.getByText("10. Vigencia")).toBeAttached();

  // Intentar saltarse la pantalla yendo directo al panel no funciona.
  await pf.goto("/jugador");
  await expect(pf).toHaveURL(/\/aceptar-politica$/);
  await expect(pf.getByText(new RegExp(nombre, "i"))).toHaveCount(0); // sin panel

  // Sin marcar la casilla no se puede aceptar.
  const aceptar = pf.getByRole("button", { name: "Aceptar y continuar" });
  const casilla = pf.getByLabel(/He leído y acepto la Política/);
  await expect(casilla).not.toBeChecked();
  await expect(aceptar).toBeDisabled();

  // Con la casilla marcada se acepta y se llega al panel.
  await casilla.check();
  await expect(aceptar).toBeEnabled();
  await aceptar.click();
  await expect(pf).toHaveURL(/\/jugador$/, { timeout: 15000 });
  await expect(pf.getByText(new RegExp(nombre, "i")).first()).toBeVisible({ timeout: 15000 });

  // La escuela no puede autorizar los datos de salud: se le pide a la familia.
  await expect(
    pf.getByRole("complementary", { name: "Autorización de datos de salud pendiente" }),
  ).toContainText("Falta tu autorización de datos de salud");

  // Ya aceptada: la pantalla de aceptación no vuelve a aparecer.
  await pf.goto("/aceptar-politica");
  await expect(pf).toHaveURL(/\/jugador$/);
  await ctxFam.close();
});

// El DT usa el mismo flujo, pero el servidor limita lo que guarda de la ficha:
// documento y EPS son de la escuela.
test("el DT da de alta un jugador sin acudiente y el formulario no le pide documento ni EPS", async ({
  page,
}) => {
  const ts = Date.now().toString().slice(-6);
  const nombre = `Dt${ts}`;
  await login(page, "dt@demo.app", "Demo1234!");
  await page.goto("/dt/plantilla");
  await page.getByRole("button", { name: "+ Nuevo jugador" }).click();

  // Cerrar a medio llenar pregunta: Esc vuelve al formulario tal como estaba.
  const enCurso = page.getByRole("dialog");
  const pregunta = page.getByRole("alertdialog", { name: "¿Descartar los datos cargados?" });
  await enCurso.locator('input[name="nombre"]').fill("A medio llenar");
  await page.keyboard.press("Escape");
  await expect(pregunta).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(pregunta).toHaveCount(0);
  await expect(enCurso.locator('input[name="nombre"]')).toHaveValue("A medio llenar");
  await page.keyboard.press("Escape");
  await pregunta.getByRole("button", { name: "Descartar" }).click();
  await expect(enCurso).toHaveCount(0);

  await page.getByRole("button", { name: "+ Nuevo jugador" }).click();
  const dialogo = page.getByRole("dialog");

  await dialogo.locator('[name="nombre"]').fill(nombre);
  await dialogo.locator('[name="apellido"]').fill("Sin Acudiente");
  await dialogo.locator('[name="fechaNacimiento"]').fill("2014-08-01");
  await dialogo.locator('[name="posicion"]').selectOption("DEL");
  await dialogo.locator('[name="categoriaId"]').selectOption({ index: 1 });
  await expect(dialogo.locator('[name="numeroDocumento"]')).toHaveCount(0);
  await dialogo.getByRole("button", { name: "Siguiente" }).click();
  await expect(dialogo.locator('[name="eps"]')).toHaveCount(0);
  await dialogo.getByRole("button", { name: "Siguiente" }).click();
  // Acudiente sin cargar: opcional.
  await dialogo.getByRole("button", { name: "Revisar" }).click();
  await expect(dialogo.getByText(/Sin acudiente: la familia/)).toBeVisible();
  await dialogo.getByRole("button", { name: "Crear jugador" }).click();
  await expect(dialogo.getByText(/ya está en la plantilla/)).toBeVisible({ timeout: 20000 });
  await expect(dialogo.getByText(/Código del jugador/)).toBeVisible();
  await dialogo.getByRole("button", { name: "Listo" }).click();
  await expect(page.getByText(`${nombre} Sin Acudiente`).first()).toBeVisible({ timeout: 15000 });
});

// Quien dio de alta al primer hijo vio la contraseña temporal. Al sumarle un
// hermano a esa cuenta sin correo verificado, esa contraseña y su sesión caen.
test("al vincular un hermano a una cuenta sin verificar, la contraseña anterior deja de servir", async ({
  browser,
}) => {
  test.slow();
  const ts = Date.now().toString().slice(-6);
  const emailFamilia = `hermanos${ts}@e2e.test`;

  const ctxEsc = await browser.newContext();
  const pe = await ctxEsc.newPage();
  const avisos = pe.getByRole("dialog", { name: "Avisos importantes" });
  await pe.addLocatorHandler(avisos, async () => {
    await avisos.getByRole("button", { name: "Aceptar" }).click();
  });
  // Otra escuela demo: el tope de ingresos por correo de la otra ya está cerca.
  await login(pe, "elite-admin@demo.app", "Demo1234!");
  await pe.goto("/escuela/jugadores");
  await pe.getByRole("button", { name: "+ Nuevo jugador" }).click();
  const dialogo = pe.getByRole("dialog").filter({ hasText: /Nuevo jugador|Jugador creado/ });

  const darDeAlta = async (nombre: string) => {
    await dialogo.locator('[name="nombre"]').fill(nombre);
    await dialogo.locator('[name="apellido"]').fill("Hermano");
    await dialogo.locator('[name="fechaNacimiento"]').fill("2014-05-20");
    await dialogo.locator('[name="posicion"]').selectOption("MED");
    await dialogo.locator('[name="categoriaId"]').selectOption({ index: 1 });
    await dialogo.getByRole("button", { name: "Siguiente" }).click();
    await dialogo.getByRole("button", { name: "Siguiente" }).click();
    await dialogo.getByLabel("Registrar al acudiente ahora").check();
    await dialogo.locator('[name="acudienteNombre"]').fill("Marta Prueba");
    await dialogo.locator('[name="acudienteEmail"]').fill(emailFamilia);
    await dialogo.getByLabel(/autoriza el tratamiento de sus datos/).check();
    await dialogo.getByRole("button", { name: "Revisar" }).click();
    await dialogo.getByRole("button", { name: "Crear jugador" }).click();
    await expect(dialogo.getByText(/ya está en la plantilla/)).toBeVisible({ timeout: 20000 });
    return (await dialogo.locator("p.select-all.font-mono").innerText()).trim();
  };

  const primera = await darDeAlta(`Mayor${ts}`);

  // Quien tiene esa temporal ya tiene una sesión abierta.
  const ctxFam = await browser.newContext();
  const pf = await ctxFam.newPage();
  await login(pf, emailFamilia, primera);
  await expect(pf).toHaveURL(/\/cambiar-clave$/);

  await dialogo.getByRole("button", { name: "Crear otro jugador" }).click();
  const segunda = await darDeAlta(`Menor${ts}`);
  await expect(dialogo.getByText(/la contraseña anterior se anuló/)).toBeVisible();
  expect(segunda).not.toBe(primera);
  await ctxEsc.close();

  await pf.goto("/cambiar-clave");
  await expect(pf).toHaveURL(/\/login/);
  await pf.locator('input[name="email"]').fill(emailFamilia);
  await pf.locator('input[name="password"]').fill(primera);
  await pf.getByRole("button", { name: "Entrar" }).click();
  await expect(pf.getByText("Credenciales inválidas.")).toBeVisible({ timeout: 15000 });
  await login(pf, emailFamilia, segunda);
  await expect(pf).toHaveURL(/\/cambiar-clave$/);
  await ctxFam.close();
});
