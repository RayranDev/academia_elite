/**
 * Plantillas de correo (funciones puras → `{ subject, html, text }`). Sin efectos
 * ni acceso a datos. Marca Academia Élite. El HTML usa estilos inline (los
 * clientes de correo no soportan hojas de estilo externas).
 */

export interface Plantilla {
  subject: string;
  html: string;
  text: string;
}

const MARCA = "Academia Élite";
const TAGLINE = "Donde nacen las estrellas";

function escapar(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function layout(titulo: string, cuerpoHtml: string): string {
  return `<!doctype html><html lang="es"><body style="margin:0;background:#070b14;font-family:Arial,Helvetica,sans-serif;">
  <div style="max-width:480px;margin:0 auto;padding:32px 24px;">
    <div style="text-align:center;margin-bottom:24px;">
      <div style="font-size:22px;font-weight:800;font-style:italic;text-transform:uppercase;color:#f1f5f9;">${MARCA}</div>
      <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#4ade80;">${TAGLINE}</div>
    </div>
    <div style="background:#0f1623;border:1px solid #1f2937;border-radius:16px;padding:24px;color:#e5e7eb;font-size:14px;line-height:1.6;">
      <h1 style="margin:0 0 12px;font-size:18px;color:#f1f5f9;">${titulo}</h1>
      ${cuerpoHtml}
    </div>
    <p style="text-align:center;font-size:11px;color:#6b7280;margin-top:24px;">
      Si no esperabas este correo, puedes ignorarlo con tranquilidad.
    </p>
  </div></body></html>`;
}

function boton(texto: string, url: string): string {
  return `<p style="text-align:center;margin:20px 0;"><a href="${url}" style="display:inline-block;background:#4ade80;color:#04140a;font-weight:700;text-decoration:none;padding:12px 22px;border-radius:10px;">${texto}</a></p>`;
}

function enlaceCrudo(url: string): string {
  return `<p style="font-size:12px;color:#9ca3af;word-break:break-all;">${url}</p>`;
}

/** Muestra un código de 6 dígitos grande y legible. */
function bloqueCodigo(codigo: string): string {
  return `<p style="text-align:center;font-size:32px;font-weight:800;letter-spacing:8px;color:#4ade80;margin:16px 0;">${escapar(codigo)}</p>`;
}

/**
 * Alta de cuenta: código para que el responsable fije su propia contraseña.
 * `url` lleva a la página de activación con el correo precargado (comodidad); la
 * seguridad la da el código, que hay que tipear (no es un enlace clickeable que
 * abra la cuenta desde un buzón ajeno).
 */
export function setPassword(nombre: string, codigo: string, url: string): Plantilla {
  return {
    subject: `${codigo} — Activa tu cuenta en Academia Élite`,
    html: layout(
      `Hola ${escapar(nombre)}, activa tu cuenta`,
      `<p>Se creó una cuenta para ti en Academia Élite. Ingresa este código para fijar tu contraseña (vence en 24 horas y es de un solo uso):</p>
       ${bloqueCodigo(codigo)}
       <p>Puedes hacerlo desde este enlace (te lleva con el correo ya cargado; el código lo ingresas tú):</p>
       ${boton("Activar mi cuenta", url)}
       ${enlaceCrudo(url)}`,
    ),
    text: `Hola ${nombre}, activa tu cuenta en Academia Élite.\nTu código para fijar la contraseña es: ${codigo}\n(Vence en 24 horas y es de un solo uso.)\nActiva aquí: ${url}`,
  };
}

/** Recuperación: código para restablecer la contraseña. */
export function recuperacion(codigo: string): Plantilla {
  return {
    subject: `${codigo} — Restablece tu contraseña — Academia Élite`,
    html: layout(
      "Restablece tu contraseña",
      `<p>Pediste restablecer tu contraseña. Ingresa este código para elegir una nueva (vence en 30 minutos y es de un solo uso):</p>
       ${bloqueCodigo(codigo)}
       <p style="color:#9ca3af;">Si no fuiste tú, ignora este correo: tu contraseña no cambia.</p>`,
    ),
    text: `Restablece tu contraseña en Academia Élite.\nTu código es: ${codigo}\n(Vence en 30 minutos y es de un solo uso. Si no fuiste tú, ignóralo.)`,
  };
}

/** Verificación de correo tras registro (código). */
export function verificacion(nombre: string, codigo: string): Plantilla {
  return {
    subject: `${codigo} — Verifica tu correo — Academia Élite`,
    html: layout(
      `Hola ${escapar(nombre)}, confirma tu correo`,
      `<p>Gracias por registrarte. Ingresa este código en la app para confirmar que este correo es tuyo y crear una contraseña nueva (vence en 48 horas):</p>
       ${bloqueCodigo(codigo)}
       <p style="color:#9ca3af;">Si no fuiste tú, ignora este correo.</p>`,
    ),
    text: `Hola ${nombre}, verifica tu correo en Academia Élite.\nTu código es: ${codigo}\nAl ingresarlo crearás una contraseña nueva. (Vence en 48 horas.)`,
  };
}

/** Código de un solo uso (login/acción sensible). */
export function otp(codigo: string): Plantilla {
  return {
    subject: `${codigo} es tu código de acceso — Academia Élite`,
    html: layout(
      "Tu código de acceso",
      `<p>Usa este código para continuar (vence en 10 minutos):</p>
       <p style="text-align:center;font-size:32px;font-weight:800;letter-spacing:8px;color:#4ade80;margin:16px 0;">${escapar(codigo)}</p>
       <p style="color:#9ca3af;">Si no lo solicitaste, ignora este correo.</p>`,
    ),
    text: `Tu código de acceso a Academia Élite es: ${codigo}\n(Vence en 10 minutos. Si no lo solicitaste, ignóralo.)`,
  };
}

/** Código para confirmar un cambio de correo (se envía al correo NUEVO). */
export function cambioEmail(codigo: string): Plantilla {
  return {
    subject: `${codigo} — Confirma tu nuevo correo en Academia Élite`,
    html: layout(
      "Confirma tu nuevo correo",
      `<p>Pediste usar este correo en tu cuenta de Academia Élite. Ingresa este código para confirmarlo (vence en 10 minutos):</p>
       <p style="text-align:center;font-size:32px;font-weight:800;letter-spacing:8px;color:#4ade80;margin:16px 0;">${escapar(codigo)}</p>
       <p style="color:#9ca3af;">Si no lo solicitaste, ignora este correo: tu cuenta sigue igual.</p>`,
    ),
    text: `Tu código para confirmar el nuevo correo en Academia Élite es: ${codigo}\n(Vence en 10 minutos. Si no lo solicitaste, ignóralo: tu cuenta sigue igual.)`,
  };
}

/** Envío de un código de invitación a una familia. */
export function codigoInvitacion(
  codigo: string,
  escuela: string,
  categoria: string,
): Plantilla {
  return {
    subject: `Tu código para registrarte en ${escuela}`,
    html: layout(
      `Te invitaron a ${escapar(escuela)}`,
      `<p>Usa este código para registrar a tu jugador en la categoría <strong>${escapar(categoria)}</strong>:</p>
       <p style="text-align:center;font-size:28px;font-weight:800;letter-spacing:6px;color:#4ade80;margin:16px 0;">${escapar(codigo)}</p>
       <p>Entra a la plataforma, elige "Registrarme con código" e ingresa ese código.</p>`,
    ),
    text: `Te invitaron a ${escuela} (categoría ${categoria}). Tu código de registro es: ${codigo}`,
  };
}

/**
 * La escuela confirmó el vínculo de una familia. Sin el nombre del menor: el
 * correo sale de la plataforma y no hace falta para avisar.
 */
export function vinculoConfirmado(nombre: string, escuela: string, url: string): Plantilla {
  return {
    subject: `${escuela} confirmó tu vínculo — Academia Élite`,
    html: layout(
      `Hola ${escapar(nombre)}, ya puedes entrar`,
      `<p><strong>${escapar(escuela)}</strong> confirmó tu vínculo. Ya puedes ver a tu jugador en tu cuenta.</p>
       ${boton("Ingresar", url)}
       ${enlaceCrudo(url)}`,
    ),
    text: `Hola ${nombre}, ${escuela} confirmó tu vínculo. Ya puedes ver a tu jugador en tu cuenta.\nIngresa aquí: ${url}`,
  };
}

/** Acuse al interesado que dejó sus datos en el formulario de contacto. */
export function confirmacionLead(nombre: string): Plantilla {
  return {
    subject: "Recibimos tu solicitud — Academia Élite",
    html: layout(
      `¡Gracias, ${escapar(nombre)}!`,
      `<p>Recibimos tus datos. Muy pronto te vamos a contactar para mostrarte la plataforma con tus categorías.</p>
       <p>Donde nacen las estrellas ⚽</p>`,
    ),
    text: `¡Gracias, ${nombre}! Recibimos tus datos y muy pronto te contactaremos. — Academia Élite`,
  };
}

/** Aviso interno al equipo de un nuevo lead. */
export function avisoLeadEquipo(datos: {
  nombreEscuela: string;
  contactoNombre: string;
  contactoEmail: string;
  telefono: string;
  ciudad?: string;
  mensaje?: string;
}): Plantilla {
  const filas = [
    `Escuela: ${datos.nombreEscuela}`,
    `Contacto: ${datos.contactoNombre}`,
    `Email: ${datos.contactoEmail}`,
    `Teléfono: ${datos.telefono}`,
    datos.ciudad ? `Ciudad: ${datos.ciudad}` : null,
    datos.mensaje ? `Mensaje: ${datos.mensaje}` : null,
  ].filter(Boolean) as string[];
  return {
    subject: `Nuevo lead: ${datos.nombreEscuela}`,
    html: layout(
      "Nuevo lead",
      filas.map((f) => `<p style="margin:4px 0;">${escapar(f)}</p>`).join(""),
    ),
    text: filas.join("\n"),
  };
}
