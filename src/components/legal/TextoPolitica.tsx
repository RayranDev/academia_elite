import { TERMINOS_VERSION } from "@/lib/legal";
import { cn } from "@/lib/cn";

/**
 * Texto de la Política de Tratamiento de Datos y Habeas Data. ÚNICA fuente del
 * contenido legal: lo usan la página pública `/legal` y la pantalla de
 * aceptación del primer ingreso de la familia (`/aceptar-politica`). Si el texto
 * cambia sustancialmente, subir `TERMINOS_VERSION` (`src/lib/legal.ts`).
 */

/**
 * Dato legal del Responsable que debe completarse con la información real de la
 * empresa antes de salir a producción (razón social, NIT, correo, etc.).
 */
function Dato({ children }: { children: string }) {
  return (
    <span className="rounded bg-surface-2 px-1 font-mono text-[0.9em] text-muted">
      {children}
    </span>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-bold text-foreground">{titulo}</h2>
      <div className="space-y-2 text-sm leading-relaxed text-muted">{children}</div>
    </section>
  );
}

/** Versión vigente y marco normativo, bajo el título de la Política. */
export function NotaVersionPolitica({ className }: { className?: string }) {
  return (
    <p className={cn("text-xs text-muted", className)}>
      Versión {TERMINOS_VERSION}. Elaborada conforme a la Ley 1581 de 2012, el
      Decreto 1377 de 2013 y demás normas de protección de datos de Colombia.
    </p>
  );
}

/** Las 10 secciones de la Política. */
export function TextoPolitica() {
  return (
    <div className="space-y-8">
      <Seccion titulo="1. Responsable del tratamiento">
        <p>
          El responsable del tratamiento de tus datos es{" "}
          <Dato>[Razón social]</Dato>, NIT <Dato>[NIT]</Dato>, con domicilio en{" "}
          <Dato>[Dirección, Ciudad]</Dato>, Colombia. Para cualquier asunto
          relacionado con tus datos puedes escribir a{" "}
          <Dato>[correo de protección de datos]</Dato>.
        </p>
      </Seccion>

      <Seccion titulo="2. Qué datos tratamos">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <b>De la familia o tutor:</b> nombre, correo y teléfono.
          </li>
          <li>
            <b>Del menor (jugador):</b> nombre, apellido, fecha de nacimiento,
            género (opcional), posición, pie hábil (opcional), categoría y dorsal.
          </li>
          <li>
            <b>Dato sensible del menor:</b> su fotografía o imagen (protección
            reforzada, ver punto 4).
          </li>
          <li>
            <b>Datos de salud del menor (sensibles y opcionales):</b> EPS, tipo de
            sangre, alergias, condiciones médicas, vencimiento del apto médico,
            historial de estatura y peso con su fecha, e historial de lesiones
            (zona del cuerpo, descripción breve y fechas).
          </li>
          <li>
            <b>Datos deportivos del menor:</b> medidas físicas, técnicas y de
            mentalidad; estadísticas calculadas, evaluaciones y progreso.
          </li>
          <li>
            <b>Cuenta y seguridad:</b> email, contraseña (guardada cifrada con
            hash), rol y registros de auditoría.
          </li>
          <li>
            <b>Cookies técnicas:</b> la de sesión, que mantiene tu ingreso y se
            borra al cerrar sesión, y una cookie firmada de 30 días (
            <span className="font-mono">ae_prueba_clave</span>) que se guarda
            en este navegador cuando te registras para vincularte a un jugador
            que ya existe y cuando recuperas la contraseña de una cuenta cuyo
            vínculo la escuela rechazó. Sirve para que puedas reintentar el
            vínculo sin bloqueos y no contiene datos legibles. No usamos
            cookies de publicidad ni de seguimiento.
          </li>
        </ul>
      </Seccion>

      <Seccion titulo="3. Para qué usamos tus datos">
        <p>Tratamos los datos únicamente para:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Prestar el servicio de gestión deportiva (cartas, evaluaciones, progreso, calendario, logros).</li>
          <li>Vincular a la familia con el perfil del menor y darle acceso a sus estadísticas.</li>
          <li>Gestionar la operación de las escuelas (categorías, entrenadores, eventos).</li>
          <li>Seguridad, prevención de fraude y auditoría de acciones sensibles.</li>
          <li>Cumplir obligaciones legales.</li>
        </ul>
        <p>
          <b>No</b> hacemos rankings públicos entre niños, ni perfilamiento con
          fines distintos a los deportivos internos, ni vendemos datos.
        </p>
      </Seccion>

      <Seccion titulo="4. Datos de niñas, niños y adolescentes">
        <p>
          El tratamiento de datos de menores solo procede atendiendo a su interés
          superior y con autorización de su representante legal. La plataforma
          aplica medidas reforzadas:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Las <b>fotos de menores nunca son públicas</b>: se sirven por un canal
            autenticado, solo al responsable o al personal con consentimiento
            vigente; sin permiso, no se muestran.
          </li>
          <li>
            La foto se procesa de forma segura: se validan sus bytes, se{" "}
            <b>eliminan los metadatos</b> (incluida la ubicación) y se guarda con
            nombre aleatorio.
          </li>
          <li>
            La autorización de la <b>fotografía</b> es específica, separada y{" "}
            <b>revocable en cualquier momento</b>: al revocarla, la foto se oculta
            al instante y la carta vuelve al avatar.
          </li>
          <li>
            Los <b>datos de salud</b> requieren una autorización específica y
            voluntaria: sin ella no se registran ni se muestran. La familia la
            otorga y la retira desde su perfil (para otorgarla, ver o editar esos
            datos desde la cuenta de familia debe tener el correo verificado). La
            escuela y su personal no pueden otorgar esa autorización.
          </li>
          <li>
            Con esa autorización, los datos de salud los pueden registrar la
            familia y el personal de la escuela; cada registro de estatura, peso
            y lesiones indica si lo cargó la familia o la escuela. La dirección
            de la escuela ve todo; los entrenadores de la categoría del menor,
            solo alergias, apto médico, estatura, peso y lesiones. El equipo de
            la plataforma solo accede en una sesión de soporte para esa escuela,
            con motivo y registro. No aparecen en informes ni planillas
            descargables y no se hace con ellos ninguna interpretación médica.
            Si la autorización se retira, se ocultan.
          </li>
          <li>No existe canal de mensajería directa entre adultos y menores.</li>
        </ul>
        <p>
          <b>Condiciones de las cuentas de familia.</b> Solo puede crearlas el
          padre, la madre o el representante legal del menor:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Al registrarse lo declara. Declarar algo falso puede tener
            consecuencias legales.
          </li>
          <li>
            Quien se vincula a un jugador que la escuela ya tenía registrado no ve
            nada de él hasta que la dirección de la escuela confirme el vínculo.
          </li>
          <li>
            La escuela puede pedir pruebas y rechazar una solicitud de vínculo que
            aún no ha confirmado. Para confirmarla, el correo de la cuenta debe
            estar verificado. Una cuenta con datos falsos puede ser desactivada.
          </li>
          <li>Cada persona usa su propia cuenta y cuida su contraseña.</li>
        </ul>
      </Seccion>

      <Seccion titulo="5. Tus derechos (Habeas Data)">
        <p>Como titular (o representante legal del menor) puedes:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Conocer, actualizar y rectificar tus datos.</li>
          <li>Solicitar prueba de la autorización otorgada.</li>
          <li>Ser informado sobre el uso dado a tus datos.</li>
          <li>Revocar la autorización y/o solicitar la supresión del dato cuando no exista un deber legal de conservarlo.</li>
          <li>Presentar quejas ante la Superintendencia de Industria y Comercio (SIC).</li>
          <li>Acceder gratuitamente a tus datos.</li>
        </ul>
      </Seccion>

      <Seccion titulo="6. Cómo ejercer tus derechos">
        <p>
          Escribe a <Dato>[correo de protección de datos]</Dato> indicando tu
          identificación, la descripción del pedido y una dirección de contacto.
          Las consultas se atienden en un máximo de 10 días hábiles y los reclamos
          en un máximo de 15 días hábiles, en los términos de la Ley 1581 de 2012.
        </p>
      </Seccion>

      <Seccion titulo="7. Seguridad de la información">
        <p>
          Aplicamos, entre otras medidas: autenticación con contraseñas cifradas,
          control de acceso por roles, aislamiento entre escuelas, validación de
          toda la información que se ingresa, cabeceras de seguridad, registro de
          auditoría de acciones sensibles y protección reforzada de las fotos de
          menores.
        </p>
      </Seccion>

      <Seccion titulo="8. Conservación y encargados">
        <p>
          Conservamos los datos mientras exista la relación con la escuela o
          familia y el tiempo que exija la ley; cumplido el fin, se suprimen o
          anonimizan. Los proveedores de infraestructura (hosting) tratan los datos
          solo por nuestra instrucción y bajo obligaciones de seguridad y
          confidencialidad. Los avatares se generan en nuestro propio servidor, sin
          servicios externos.
        </p>
      </Seccion>

      <Seccion titulo="9. Autorización">
        <p className="rounded-lg border border-subtle bg-surface-2 px-4 py-3 text-foreground">
          «Declaro que soy el padre, la madre o el representante legal del menor.
          Autorizo de manera previa, expresa e informada a{" "}
          <Dato>[Razón social]</Dato> para tratar mis datos personales y, en mi
          calidad de representante legal, los de mi hijo(a) menor de edad, con las
          finalidades descritas en esta Política. Declaro que se me informó sobre
          mis derechos como titular (conocer, actualizar, rectificar, revocar y
          suprimir) y el canal para ejercerlos. La autorización para el uso de{" "}
          <b>fotografías</b> del menor es opcional y puedo otorgarla o revocarla en
          cualquier momento desde la plataforma. La autorización para tratar los{" "}
          <b>datos de salud</b> del menor también es opcional y se otorga y retira
          por separado.»
        </p>
      </Seccion>

      <Seccion titulo="10. Vigencia">
        <p>
          Esta Política rige desde su publicación. Cualquier cambio sustancial se
          comunicará por los canales habituales.
        </p>
      </Seccion>
    </div>
  );
}
