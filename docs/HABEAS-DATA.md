# Política de Tratamiento de Datos Personales y Habeas Data

**Plataforma:** Academia Élite — Fútbol Career Mode
**Última actualización:** 2026-12-21 · **Versión:** 1.3 (borrador)

> ⚠️ **AVISO LEGAL.** Este documento es un **borrador técnico** preparado por el
> equipo de desarrollo conforme a la **Ley 1581 de 2012**, el **Decreto 1377 de
> 2013** y demás normas concordantes de Colombia. **Debe ser revisado y aprobado
> por un abogado** y por el Oficial de Protección de Datos antes de publicarse.
> Los campos entre corchetes `[ ]` deben completarse con los datos reales del
> Responsable.

---

## 1. Identificación del Responsable del Tratamiento

- **Razón social:** [RAZÓN SOCIAL DE LA EMPRESA]
- **NIT:** [NIT]
- **Domicilio:** [DIRECCIÓN], [CIUDAD], Colombia
- **Correo para protección de datos:** [protecciondedatos@dominio.com]
- **Teléfono:** [TELÉFONO]
- **Sitio web:** academia-elite.app
- **Encargado(s) del Tratamiento:** proveedores de hosting/infraestructura y
  servicios técnicos que tratan datos por cuenta del Responsable (ver §12).

## 2. Marco legal

- **Constitución Política**, art. 15 (derecho al habeas data e intimidad).
- **Ley 1581 de 2012** (régimen general de protección de datos personales).
- **Decreto 1377 de 2013** (reglamentación parcial).
- **Ley 1266 de 2008** (datos financieros/crediticios — si aplica).
- Normas de la **Superintendencia de Industria y Comercio (SIC)**, autoridad de
  control.

## 3. Definiciones (art. 3 Ley 1581)

Titular, Tratamiento, Responsable, Encargado, Autorización, Dato personal, **Dato
sensible**, **Dato de niños, niñas y adolescentes (NNA)**, Aviso de privacidad,
Transferencia y Transmisión, conforme a la ley.

## 4. Datos personales que se tratan

| Categoría | Datos | Titular |
|---|---|---|
| Identificación de la familia/tutor | nombre, correo, teléfono | adulto responsable |
| Identificación fiscal del acudiente (**opcional**) | tipo y número de documento (CC/CE/NIT/PAS), dirección | adulto responsable |
| Identificación del menor (jugador) | nombre, apellido, fecha de nacimiento, género (opcional), posición, pie hábil (opcional), categoría, dorsal | NNA (menor) |
| **Datos sensibles del menor — imagen** | **fotografía/imagen** del menor | NNA (menor) |
| **Datos sensibles del menor — salud** | EPS, RH, alergias, condiciones médicas, vencimiento del apto médico, historial de estatura y peso (por fecha), historial de lesiones (zona, descripción breve y fechas) | NNA (menor) |
| Identificación oficial del menor | tipo y número de documento (RC/TI/CC/CE) | NNA (menor) |
| Contacto de emergencia | nombre, teléfono y parentesco de un contacto distinto al tutor registrado; autorización de traslado en caso de lesión | adulto designado por el tutor |
| Datos deportivos | medidas físicas, técnicas y de mentalidad; stats calculados; evaluaciones; progreso | NNA (menor) |
| Cuenta y seguridad | email, contraseña (hash bcrypt), rol, registros de auditoría; cookie de sesión y una cookie técnica firmada de 30 días (`ae_prueba_clave`, sin datos legibles) que se guarda al registrarse para vincularse a un jugador existente y al recuperar la contraseña de una cuenta rechazada | usuarios |
| Contacto comercial (leads) | nombre, escuela, email, teléfono, ciudad, mensaje | prospecto |

> La **fotografía** y los **datos de salud** de un menor son datos **sensibles**
> (arts. 5 y 6 Ley 1581: la salud es sensible por naturaleza; la imagen lo es
> porque permite identificar al menor) y reciben protección reforzada (§7).

> **Identificación fiscal del acudiente** — finalidad, acceso y base legal: el
> documento y la dirección del ADQUIRIENTE (quien paga, no el menor —
> Colombia factura a quien paga) se capturan con una única finalidad futura:
> poder emitir factura electrónica si la escuela se formaliza ante la DIAN,
> sin tener que perseguir después a cientos de familias pidiéndoles la
> cédula. Hoy la plataforma **no factura electrónicamente**; el dato solo se
> guarda. No es dato sensible (art. 5 Ley 1581): a diferencia de la foto o la
> salud del menor, no exige consentimiento granular propio — queda cubierto
> por la autorización general del registro (§6). Es **opcional**: quedar en
> blanco no bloquea ninguna función. Hoy **solo lo ve el propio titular** en su
> autoservicio ("Mi cuenta"): ninguna pantalla administrativa lo muestra, y el
> listado de usuarios del Súper Admin ni siquiera lo lee de la base. Si alguna
> vez una vista de administración necesita mostrarlo, esta entrada se actualiza
> en el mismo cambio.

## 5. Finalidades del Tratamiento

1. Prestar el servicio de gestión deportiva gamificada (cartas, evaluaciones,
   progreso, calendario, logros).
2. Vincular a la familia/tutor con el perfil del menor y darle acceso a sus
   estadísticas.
3. Gestionar la operación de las escuelas (categorías, DTs, eventos).
4. Seguridad, prevención de fraude y auditoría de acciones sensibles.
5. Contacto comercial con prospectos que dejan sus datos voluntariamente.
6. Cumplimiento de obligaciones legales.

**No** se realizan rankings públicos, perfilamiento con fines distintos a los
deportivos internos, ni venta de datos.

## 6. Autorización del Titular

- El Tratamiento requiere **autorización previa, expresa e informada** del Titular
  (art. 9 Ley 1581), recogida y **conservada como prueba** (registro con fecha).
- En el **registro** (familia/tutor) se solicita la aceptación de esta Política y
  del Aviso de Privacidad antes de crear la cuenta.
- La **fotografía del menor** exige una **autorización específica y separada**
  (consentimiento granular), que puede **revocarse en cualquier momento**. Para
  otorgarla, la cuenta del acudiente debe tener el **correo verificado** con un código
  enviado a ese buzón, además de la contraseña. Al verificar, la cuenta de familia
  **crea una contraseña nueva en el mismo paso** y se cierran todas sus sesiones:
  la contraseña que alguien haya puesto antes (por ejemplo, quien restableció la
  cuenta) deja de servir.
- Los **datos de salud del menor** (EPS, RH, alergias, condiciones médicas)
  exigen, por la misma razón, una **autorización específica y separada** de la
  aceptación general de la Política. Es **opcional**: la escuela puede operar
  sin esta ficha, y la familia decide cargarla o no. Sin la autorización, esos
  campos no se muestran a nadie aunque estén guardados.
  - **La da solo la familia**, desde su cuenta («Perfil», por cada hijo). Ni la
    escuela, ni el DT, ni el alta pueden otorgarla. Otorgarla, y ver o editar los
    datos desde la cuenta de familia, exige el **correo verificado** (igual que la
    foto); retirarla se puede siempre. Se audita (`OTORGAR_AUTORIZACION_SALUD`,
    `REVOCAR_AUTORIZACION_SALUD`). Vale cuando `autorizaDatosSalud` está activa y
    `Jugador.saludDecididaPorFamiliaEn` tiene fecha; se impone en los servicios.
- La **estatura, el peso y las lesiones** quedan bajo esa misma autorización: sin
  ella no se registran, no se consultan ni se muestran.
  - **Lo declarado antes por la escuela ya no vale** (se dio cuando la ficha no
    incluía estatura, peso ni lesiones, y la escuela ya no puede autorizar). Los
    datos guardados se conservan ocultos y la familia ve un aviso para decidir.
- El **contacto de emergencia** no depende de esta autorización.

- **Alta asistida (escuela o DT).** Cuando la escuela o el DT dan de alta al
  jugador con su acudiente (formulario por pasos: jugador · emergencia ·
  acudiente · confirmar), la familia **no acepta la Política en línea** como en
  el auto-registro. Por eso quien da de alta tiene que **declarar, con una
  casilla obligatoria**, que el acudiente conoce la Política y autoriza el
  tratamiento de sus datos y los del menor; esa declaración queda en `AuditLog`
  (`autorizacionAcudiente=declarada por quien da de alta`). La cuenta creada
  **no** sella `terminosAceptadosEn` al crearse: no se registra como aceptada
  por el titular una aceptación que el titular no dio. **La aceptación llega en
  el primer ingreso**: mientras `terminosAceptadosEn` sea `null`, el panel de la
  familia (`/jugador`) queda bloqueado y se le muestra `/aceptar-politica`, con
  la Política completa, una casilla («He leído y acepto la Política de
  Tratamiento de Datos Personales (versión X) y autorizo el tratamiento de los
  datos de los niños, niñas y adolescentes a mi cargo conforme a ella») y el
  botón «Aceptar y continuar»; quien no acepta puede salir (cierra sesión) pero
  no ve el panel. Al aceptar se sellan `User.terminosAceptadosEn` (fecha) y
  `User.terminosVersion` (la `TERMINOS_VERSION` vigente, es decir, a qué texto
  consintió) y se audita `POLITICA_ACEPTADA` con la versión. El sellado es
  idempotente: si ya aceptó no se reescribe la prueba original. Alcance actual:
  solo el rol JUGADOR (familia); las cuentas de DT y escuela no pasan por esta
  pantalla. El alta no recoge datos de salud: los autoriza y carga la familia
  desde su cuenta. El paso de emergencia (contacto y traslado) es **opcional** y
  lleva, en el propio formulario, su finalidad y quién ve qué.

### Declaración de acudiente y vínculo confirmado por la escuela

> **Borrador.** El texto de la declaración y las condiciones de las cuentas de
> familia deben ser revisados por un abogado antes del lanzamiento público.

- En los dos registros de familia (código de invitación y vinculación a un jugador
  existente) hay dos casillas obligatorias, validadas en el servidor: la
  **declaración** de ser padre, madre o representante legal (con la advertencia de
  que declarar algo falso tiene consecuencias, que la escuela puede rechazar la
  solicitud y que la cuenta puede ser desactivada) y la **aceptación** de las
  condiciones y la Política. Se guardan con fecha y versión (`User.declaracionAcudienteEn`,
  `declaracionAcudienteVersion`, `terminosAceptadosEn`, `terminosVersion`).
- Quien se vincula a un jugador **que ya existía** no ve ningún dato de él hasta que
  la dirección de la escuela confirme que es su acudiente. La cuenta solo ve la
  espera y su propia gestión (contraseña, verificación de correo, cerrar sesión).
  La confirmación o el rechazo quedan en `AuditLog`.
- La escuela solo puede **confirmar** una cuenta con el **correo verificado** (lo que
  la solicitud muestra lo escribe quien reclama) y solo puede **rechazar** lo que
  está pendiente: no tiene cómo quitar un vínculo ya confirmado. Una cuenta
  desactivada únicamente por un rechazo puede volver a intentarlo desde el mismo
  registro con su contraseña, que quien controla el correo puede recuperar
  (`User.desactivadaPorRechazoEn`). Para ese reintento el navegador guarda una cookie
  funcional firmada, sin datos legibles, durante 30 días; se guarda en todo registro
  que se vincula a un jugador existente y al recuperar la contraseña de una cuenta
  rechazada.
- Cuando la escuela suma un hijo a una cuenta existente cuyo correo no está verificado,
  la contraseña anterior se anula, se quitan las solicitudes de vínculo que la cuenta
  tuviera sin confirmar y la escuela entrega una temporal nueva a la familia.
- Las cuentas creadas por la escuela (alta asistida) y las existentes quedan
  confirmadas; las del alta aceptan la Política en su primer ingreso pero no firman
  la declaración de acudiente (la escuela es quien las registra).

## 7. Tratamiento de datos de niños, niñas y adolescentes (NNA)

Conforme al art. 7 de la Ley 1581 y el Decreto 1377:

- El Tratamiento de datos de NNA solo procede cuando responde a su **interés
  superior** y respeta sus derechos fundamentales.
- La autorización la otorga el **representante legal** (padre/madre/tutor); el
  menor puede ser oído según su madurez.
- **Medidas reforzadas en la plataforma:**
  - Las **fotos de menores nunca son públicas**: se sirven por un endpoint
    autenticado, solo al responsable o al personal con consentimiento vigente; sin
    permiso responde 404.
  - La foto se procesa de forma segura: validación por *magic bytes*, **eliminación
    de metadatos EXIF** (incluida geolocalización), recompresión y nombre aleatorio.
  - **Revocar el consentimiento oculta la foto al instante** (la carta vuelve al
    avatar).
  - No existe canal de mensajería directo adulto↔menor.
  - No hay exposición pública de métricas de menores, y ni los niños ni sus familias
    ven comparaciones con otros niños. La escuela tiene un ranking de uso interno.
  - Los **datos de salud del menor** exigen su propio consentimiento, dado solo
    por la familia y registrado con fecha (`autorizaDatosSalud`,
    `autorizacionDatosSaludEn`, `saludDecididaPorFamiliaEn`).
  - **Acceso restringido por rol, no solo por sesión.** El DT (entrenador en
    cancha) solo ve el contacto de emergencia, las alergias y la vigencia del
    apto médico — lo que necesita si un chico se lesiona en un partido de
    visitante. El documento de identidad y la EPS quedan reservados a
    `ESCUELA_ADMIN`. Es una restricción **adicional** al aislamiento
    multi-tenant: no toda persona con acceso legítimo al tenant accede a toda la
    ficha.
  - **La lectura de la ficha completa queda en `AuditLog`**, no solo su
    escritura: por su sensibilidad, se audita quién abrió la ficha (documento,
    EPS, condiciones médicas) de un menor y cuándo. Aplica a la vista dedicada
    de `ESCUELA_ADMIN`/`SUPER_ADMIN` — es una acción deliberada de consultar el
    expediente, no una visita rutinaria.
  - La vista **acotada** que ve el DT (alergias, apto médico, contacto de
    emergencia) es contexto incidental dentro de la ficha del jugador que ya
    usa para evaluar y convocar: se abre decenas de veces por sesión, así que
    auditar cada vista ahogaría el registro. Mismo criterio ya aplicado a la
    mora de cobranza que ve el DT: se deriva un valor acotado bajo su propia
    autorización, sin generar una entrada de auditoría por cada consulta.
  - Revocar la autorización oculta los campos de salud al instante, igual que
    la foto. La ficha médica y los historiales de estatura, peso y lesiones se
    conservan ocultos y el personal no puede vaciarlos ni modificarlos.
  - **Retirar no depende del pago.** Una familia con la cuenta bloqueada puede
    retirar las autorizaciones de foto y de salud desde una pantalla que no muestra
    ningún otro dato.
  - **Aviso a la escuela.** Cuando la familia cambia la ficha médica o retira la
    autorización de salud, la dirección y los entrenadores de la categoría reciben
    un aviso en la app, sin datos de salud en el texto.
  - **Supresión del historial de salud.** A pedido de la familia, el `SUPER_ADMIN`
    borra de forma definitiva la ficha médica, las mediciones y las lesiones de un
    jugador (sesión de soporte con escritura, motivo, confirmación y auditoría sin
    contenidos). No se borran el contacto de emergencia, el pie hábil, las
    observaciones libres del entrenador ni las copias de respaldo ya hechas.
  - **Lo que carga la familia.** Con la autorización vigente, edita de sus propios
    hijos la EPS, el RH, las alergias, las condiciones, el vencimiento del apto
    médico y el contacto de emergencia. El documento de identidad y el permiso de
    traslado siguen siendo de la escuela.
  - **Estatura, peso y lesiones.** Los registran `ESCUELA_ADMIN` y el DT (solo
    jugadores de sus categorías); el `SUPER_ADMIN`, únicamente en una sesión de
    soporte con escritura habilitada y motivo. La familia consulta y registra
    los de sus propios jugadores; cada registro indica si lo cargó la familia o
    la escuela, y la familia solo corrige o elimina los suyos (la escuela,
    cualquiera). Cada escritura y cada eliminación de un registro erróneo
    queda en `AuditLog` sin los valores; la lectura de la escuela o del soporte
    también se audita. No van en informes ni en planillas descargables y no se
    calcula índice de masa corporal ni ninguna interpretación médica.
  - **El alcance sobre la ficha también rige al ESCRIBIR en el alta.** El alta
    no recoge datos de salud; la escuela puede cargar documento y contacto de
    emergencia, y el DT solo el contacto y el traslado. El `AuditLog` del alta
    dice **qué** se cargó (ficha sí/no, familia creada o vinculada), nunca los
    valores.

## 8. Derechos del Titular (Habeas Data)

El Titular (o su representante legal, para NNA) puede:

- **Conocer, actualizar y rectificar** sus datos.
- Solicitar **prueba de la autorización** otorgada.
- Ser **informado** sobre el uso dado a sus datos.
- Presentar **quejas** ante la SIC por infracciones.
- **Revocar** la autorización y/o solicitar la **supresión** del dato cuando no
  exista deber legal o contractual de conservarlo.
- Acceder **gratuitamente** a sus datos.

## 9. Procedimiento para ejercer los derechos (consultas y reclamos)

- **Canal:** [protecciondedatos@dominio.com] (o el formulario habilitado).
- **Consultas:** se atienden en **máximo 10 días hábiles** (prorrogables 5 días
  hábiles más, art. 14).
- **Reclamos:** se tramitan en **máximo 15 días hábiles** (prorrogables 8 días
  hábiles, art. 15). Si está incompleto, se solicita completar en 5 días.
- El reclamo debe incluir: identificación del Titular, descripción de los hechos,
  dirección de contacto y documentos de soporte.

## 10. Medidas de seguridad (principio de seguridad, art. 4)

La plataforma aplica, entre otras:

- **Autenticación** con contraseñas en *hash* bcrypt (factor 12) y sesiones JWT.
- **Control de acceso por roles** y **aislamiento multi-tenant** (cada escuela
  solo ve lo suyo; el cruce de tenant responde 404).
- **Validación de toda entrada** (Zod) y defensa contra inyección de HTML/scripts;
  protección contra inyección de fórmulas en exportaciones.
- **Cabeceras de seguridad** (CSP, HSTS, X-Frame-Options, etc.).
- **Registro de auditoría** de acciones sensibles.
- **Protección reforzada de fotos de menores** (§7).
- Contraseñas temporales cripto-seguras, mostradas una sola vez, nunca
  almacenadas ni registradas en claro, y de **cambio obligatorio** en el primer
  ingreso.
- Detalle técnico en [`SEGURIDAD.md`](SEGURIDAD.md).

> **Pendiente para producción:** cifrado en
> reposo del almacenamiento de fotos, copias de seguridad cifradas y registro de
> incidentes (ver §13).

## 11. Conservación de los datos

Los datos se conservan mientras exista la relación con la escuela/familia y el
tiempo adicional exigido por obligaciones legales o para la defensa de
reclamaciones. Cumplido el fin, se **suprimen o anonimizan**. (Definir períodos
concretos con asesoría legal.)

## 12. Encargados y transferencias/transmisiones

- Los proveedores de **infraestructura/hosting** y servicios técnicos actúan como
  **Encargados** y tratan los datos **solo** por instrucción del Responsable, bajo
  contrato de transmisión con cláusulas de seguridad y confidencialidad.
- Si hubiera **transferencia internacional**, se garantizará un nivel adecuado de
  protección o se obtendrá autorización del Titular, conforme a la ley.
- Hoy los avatares se generan **en el propio servidor** (sin API externa) para no
  exponer datos de menores.

## 13. Atención de incidentes de seguridad

Ante un incidente que afecte datos personales, el Responsable lo gestionará y, de
ser procedente, lo **reportará a la SIC** y a los Titulares afectados conforme a
la regulación vigente.

## 14. Aviso de Privacidad (resumen)

Cuando no sea posible poner a disposición esta Política completa, se entregará un
**Aviso de Privacidad** con: identidad del Responsable, finalidades, derechos del
Titular y canal de atención.

## 15. Vigencia

Esta Política rige desde su publicación. Las bases de datos se mantendrán vigentes
mientras dure la finalidad. Cualquier cambio sustancial se comunicará por los
canales habituales.

---

## Anexo A — Checklist de cumplimiento (estado en la plataforma)

| Requisito | Estado | Dónde |
|---|---|---|
| Declaración de acudiente y confirmación del vínculo por la escuela | ✅ **Implementado** (2026-12-21). **Pendiente:** revisión legal del texto | `AceptarTerminos`, `lib/vinculo`, `vinculo.service.ts` |
| Autorización en el registro (aceptar política) | ✅ Implementado — se conserva **fecha y versión** de la política aceptada (`User.terminosAceptadosEn`, `terminosVersion`), como exige el art. 6 | `AceptarTerminos`, `registro.service`, `lib/legal` |
| Autorización en el primer ingreso (cuentas del alta asistida) | ✅ Implementado — pantalla `/aceptar-politica` que bloquea el panel `/jugador` hasta aceptar; sella **fecha y versión** (`User.terminosAceptadosEn`, `terminosVersion`) y audita `POLITICA_ACEPTADA`. Solo rol JUGADOR; pendiente de revisión del texto por el abogado | `AceptarPoliticaForm`, `TextoPolitica`, `politica.service`, `app/jugador/layout` |
| Consentimiento específico para foto de menor | ✅ Implementado (otorgar/revocar) | `FotoConsentimiento` |
| Foto no pública + EXIF strip + acceso controlado | ✅ Implementado | `foto.service`, `process.ts` |
| Revocación oculta la foto al instante | ✅ Implementado | `actualizarConsentimiento` |
| Canal para derechos (consulta/reclamo) | ⛔ **Pendiente** (publicar correo y formulario) | — |
| Registro de auditoría | ✅ Implementado | `AuditLog` |
| Aislamiento multi-tenant | ✅ Implementado | guards/servicios |
| Validación anti-XSS / anti-inyección | ✅ Implementado | `validators/sanitizar`, `xlsx.protegerCelda` |
| Cifrado en reposo de fotos | ✅ Cubierto por el cifrado en reposo de Supabase Storage (bucket **privado**); no hay cifrado adicional a nivel de aplicación | Supabase Storage |
| RLS en BD gestionada | ✅ Implementado — habilitado en **todas** las tablas del esquema `public`; las migraciones que crean tablas reaplican el bloque | `enable_rls`, `enable_rls_observacion` |
| Política publicada y enlazada en la web | ✅ Implementado — `/legal` con versión visible, enlazada desde el footer y desde el registro | `Footer`, `AceptarTerminos`, `/legal` |
| Alta asistida con ficha y acudiente (escuela/DT) | ✅ **Implementado** (2026-09-30) — contacto de emergencia opcional con finalidad visible, sin datos de salud, alcance por rol aplicado en el servidor, una transacción, auditoría sin valores. **Pendiente:** que la familia acepte la Política en su primer ingreso (ver `PENDIENTES.md`) | `alta-jugador.service.ts`, `lib/jugadores/alta.ts` |
| Datos sensibles de salud (EPS, RH, alergias) | ✅ **Implementado** (2026-08-01) — consentimiento específico, dado solo por la familia, que gatea guardado Y lectura; acceso restringido por rol (DT: solo emergencia/alergias/apto médico; ESCUELA_ADMIN: todo); lectura de la ficha completa auditada | `Jugador` (ficha), `gestion-jugadores.service.ts`, `AuditLog` |
| Estatura, peso y lesiones (datos de salud) | ✅ **Implementado** (2026-12-21) — misma autorización de salud, que la familia otorga y retira desde su perfil; alcance por rol, origen de cada registro, correcciones y lecturas de escuela/soporte auditadas; las autorizaciones previas se piden de nuevo | `MedicionCorporal`, `LesionJugador`, `ficha-fisica.service.ts` |
| Supresión del historial de salud y revocación con cuenta bloqueada | ✅ **Implementado** (2026-12-21) — borrado solo por `SUPER_ADMIN` a pedido; retiro de foto y salud aun bloqueado. **Pendiente:** publicar el canal para pedirlo y definir la retención de respaldos | `salud-borrado.service.ts`, `privacidad.service.ts` |

## Anexo B — Texto sugerido de autorización (registro)

> «Autorizo de manera previa, expresa e informada a **[RAZÓN SOCIAL]** para tratar
> mis datos personales y, en mi calidad de representante legal, los de mi hijo(a)
> menor de edad, con las finalidades descritas en la Política de Tratamiento de
> Datos disponible en academia-elite.app. Declaro que se me informó sobre mis
> derechos como Titular (conocer, actualizar, rectificar, revocar y suprimir) y el
> canal para ejercerlos. La autorización para el uso de **fotografías** del menor
> es **opcional** y la puedo otorgar o revocar en cualquier momento desde la
> plataforma.»
