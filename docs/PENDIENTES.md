# Pendientes — qué falta hacer

> **Qué es este archivo.** Lo que **todavía no está construido**. Nada de lo ya
> hecho vive acá: eso va a **[TRAZABILIDAD.md](TRAZABILIDAD.md)**, el registro
> único de historial. Para el contexto del proyecto (visión, stack, arquitectura)
> ver **[ESTADO-DEL-PROYECTO.md](ESTADO-DEL-PROYECTO.md)**.
>
> **Organización: por paquetes, no por categoría suelta.** Cada paquete agrupa
> tareas relacionadas y trae el detalle técnico para ejecutarlo sin tener que
> re-investigar el código desde cero — archivos, funciones a tocar o crear, y
> la decisión de diseño si todavía falta cerrarla. Se trabajan en el orden en
> que aparecen (de arriba hacia abajo es la prioridad sugerida), pero nada
> obliga a respetar ese orden si hay una razón puntual para saltarlo.
>
> Cuando un paquete se termina, se borra de acá y se resume en TRAZABILIDAD.
> Si un paquete queda parcialmente hecho, se recorta a lo que falta — no se
> deja una tarea marcada "lista" a medio hacer.
>
> Última actualización: 2026-10-19 (auditoría QA externa verificada y corregida,
> protección contra tráfico abusivo, `robots.txt` y políticas de QA y manuales —
> ver TRAZABILIDAD.md #57-58). **Gateado: vigencia y bloqueo automático. Lo que
> depende de una persona (paneles externos, datos legales, decisiones) está en los
> paquetes de abajo marcados con 👤.**

---

## Detalles de calidad vistos en la revisión previa al commit (2026-12-22)

- Cambiar `window.confirm` / `confirm` por un diálogo propio en los 8 sitios: `ListaAnuncios`, `FondosAdmin`,
  `ArancelesPanel`, `ConceptosPanel`, `EgresosPanel`, `StaffPanel`, `AltaJugadorDialog` y `FichaFisica`.
- Decidir y documentar en AGENTS.md el nombre de archivo de los hooks (hoy `useEnvioAccion`,
  `useAsistenciaOptimista` en camelCase, frente a la regla de `kebab-case`).
- Terminar de unificar los títulos de página en `font-display italic`. Siguen con `font-black italic`:
  `escuela` (inicio, anuncios, aranceles, categorías, códigos, conceptos, descuentos, DT, egresos,
  reportes, staff), `jugador` (calendario, logros, mensajes, pagos), `dt` (progreso, solicitudes,
  evaluar), `admin` (inicio, auditoría, ficha del lead), `registro` y la pantalla de error.
- Decidir dónde viven los tipos de los DTO: hoy unos 80 componentes hacen `import type` desde `src/services/`. O se
  mueven a `src/types/`, o se escribe la excepción en AGENTS.md §4 (solo tipos, sin código en ejecución).

---

## 👤 Dominio y posicionamiento (2026-12-18)

- Anotar cada mes los números de Search Console en la tabla de [SEO.md](SEO.md)
  (la primera lectura útil es a mediados de enero de 2027).
- El dominio quedó verificado en Resend (2026-12-21) y el correo de confirmación
  llega a un buzón real. Falta cargar `EMAIL_EQUIPO` en Vercel: sin esa variable
  no se envía el aviso interno de un contacto nuevo.

---

## 🗂️ Paquetes (orden sugerido)

| Paquete | Tamaño | Qué resuelve |
|---|---|---|
| [Política en el primer ingreso: lo que queda](#paquete--política-en-el-primer-ingreso-lo-que-queda) | Chico | Pantalla hecha; falta el abogado, decidir alcance (DT/escuela) y re-aceptación por versión |
| [Vigencia y bloqueo automático](#paquete--vigencia-y-bloqueo-automático) | Medio | **Gateado** — no arrancar todavía |
| 👤 [Hallazgos de la auditoría QA](#paquete--hallazgos-de-la-auditoría-qa-2026-10-18) | Chico | Datos legales, `.env.example` y los hallazgos menores ya verificados |
| 👤 [Protección contra tráfico malicioso](#paquete--protección-contra-tráfico-malicioso-lo-que-no-se-hace-desde-el-código) | Config | Spend Management, Firewall, Supabase, Upstash: paneles externos |
| 👤 [Dependencias y vulnerabilidades](#paquete--dependencias-y-vulnerabilidades-) | Chico | Activar alertas de GitHub, subir imgly y revisar Node/Vercel |
| [Auditoría de seguridad y rendimiento](#paquete--auditoría-de-seguridad-y-rendimiento-2026-11-16) | Medio | Lo que quedó tras cerrar los cuatro hallazgos graves (TRAZABILIDAD #64) |
| 👤 [Entorno de pruebas separado de producción](#paquete--entorno-de-pruebas-separado-de-producción-) | Chico | Aislado por schema `qa` y con guardia de borrado; falta un proyecto Supabase aparte |
| [Calidad: QA a ciegas y manuales por módulo](#paquete--calidad-qa-a-ciegas-y-manuales-por-módulo) | Grande | Ejecutar las políticas `politicas/POLITICA-QA.md` y `politicas/POLITICA-MANUALES.md` por primera vez |

---

## Paquete — Política en el primer ingreso: lo que queda

La pantalla **ya existe** (TRAZABILIDAD #60): una cuenta JUGADOR con
`terminosAceptadosEn = null` es enviada a `/aceptar-politica` y no ve el panel
hasta aceptar; se sellan fecha y versión y queda en `AuditLog`. Falta:

- **Revisión del abogado** del texto y de la pantalla (HABEAS-DATA.md). El texto
  es el de `/legal` y conserva `[Razón social]` y `[NIT]` hasta constituir la
  empresa (ver el checklist de lanzamiento).
- **Alcance:** solo rol JUGADOR. Si DT y escuelas deben aceptarla en línea, extender
  la compuerta a sus layouts.
- **Cambio de versión:** subir `TERMINOS_VERSION` no vuelve a pedir aceptación (la
  compuerta solo mira `null`). Si un cambio material de la Política exige
  re-aceptación, hay que decidirlo con el abogado y comparar la versión.
- **Server Actions directas:** la compuerta es de navegación (layout); no bloquea
  una acción invocada sin renderizar el layout. Es un registro de consentimiento,
  no un control de acceso (esa barrera sigue en los servicios). Si se quisiera
  bloquear también ahí, iría en `requireAuthContext`.

---

## Consentimiento de foto — por decidir (2026-12-21)

- **Alcance de la verificación:** prueba el control del buzón, no la identidad de
  quien autoriza. Revisar si el consentimiento necesita una prueba más fuerte.
- **Producción:** al publicar, comprobar que el código de verificación le llega a una
  cuenta de familia; sin él no puede autorizar fotos nuevas ni cambiar su correo.
- **Manuales:** faltan las fichas de `jugador/perfil` (verificar antes de autorizar) y
  de `escuela/ranking` («Quienes más progresan»).
- **Ranking y DT:** «Progreso del mes» (`/dt/perfil`) ordena a los jugadores por bonus
  de MEN. Los niños y las familias no lo ven.

---

## Datos de salud y base local — por cerrar (2026-12-21)

- **Al publicar:** Vercel aplica cinco migraciones aditivas (`20261221120000`, `140000`,
  `150000`, `160000`, `170000`). Respaldar antes (`npx tsx scripts/backup-db.ts`). Las autorizaciones
  de salud que no dio la familia dejan de valer en cuanto entra el código nuevo.
- **Antes de volver a una versión anterior a esta:** confirmar o rechazar todos los vínculos
  pendientes (esa versión no contempla la confirmación) y comprobar que la cuenta dé cero:

  ```sql
  SELECT count(*) FROM "Jugador" WHERE "vinculoPorConfirmarDesde" IS NOT NULL;
  ```

- **Después de publicar 👤:** comprobar los vínculos de familia creados mientras se
  desplegaba, que no pasan por la lista por confirmar. Consulta de solo lectura, con la hora
  en que empezó el despliegue (UTC):

  ```sql
  SELECT u."createdAt", u.email, j.nombre, j.apellido, j."escuelaId"
  FROM "User" u JOIN "Jugador" j ON j."padreUserId" = u.id
  WHERE u.rol = 'JUGADOR' AND u."declaracionAcudienteEn" IS NULL
    AND u."createdAt" >= 'AAAA-MM-DD HH:MM' AND j."createdAt" < u."createdAt";
  ```

- **Contraseñas temporales ya entregadas:** se dejan como están; la obligación de cambiarla
  rige para las que se generen desde ahora.
- **Revisión legal 👤 (antes de salir al público):** la declaración de acudiente, las
  condiciones de las cuentas de familia y la política 1.3 son un **borrador** que debe
  revisar un abogado. Subir la versión no obliga a las familias a volver a aceptarla.
- **Vínculos, sin resolver:**
  - No hay pantalla para quitar un vínculo ya confirmado; hoy la plataforma solo puede
    desactivar la cuenta.
  - Una cuenta rechazada puede volver a intentarlo desde el registro, solo en la misma
    escuela: con su contraseña o recuperándola por correo (sigue desactivada hasta que
    reintenta). Si se equivocó de escuela, lo resuelve la plataforma.
  - El reintento tiene un tope por hora. Si una familia lo alcanza, puede esperar o
    recuperar su contraseña por correo.
  - Si la plataforma reactiva una cuenta rechazada, esta queda sin contraseña y deja de
    reintentar sola; se le entrega una temporal con «Resetear contraseña».
  - Al renovar la contraseña de una cuenta sin verificar se quitan sus solicitudes
    pendientes. Si alguna era legítima, el jugador queda sin acudiente y esa familia solo
    puede volver a pedirlo con otro correo.
  - Revisar a diario los vínculos por confirmar (Jugadores) y, en la plataforma, los
    rechazos y las altas de familia recientes.
  - La escuela no recibe aviso cuando el solicitante verifica su correo: lo ve en la lista.
  - Las cuentas del alta asistida no firman la declaración de acudiente.
  - Inscripciones de un entrenador: la dirección es la que decide, así que debe revisar cada
    fila «Inscripción de un entrenador» antes de confirmar. Hay que ver si la acepta o no la
    declaración de acudiente cuando la familia entra por primera vez (hoy solo acepta la
    Política al ver el panel, ya confirmada). No se detecta que un entrenador use el correo
    de otra persona que controla él mismo: solo sus propias variantes.
  - Familias con varios hijos: no hay pantalla para que la familia retire a un hijo de su
    cuenta ni para que la escuela mueva a un jugador entre acudientes; una solicitud de
    sumar otro hijo que la escuela deja sin resolver sigue pendiente (no caduca) y cuenta
    para el tope de 3. Los hilos de mensajes y las tarjetas de salud muestran a todos
    los hijos aunque haya uno elegido. El selector recuerda un solo hijo por navegador
    (no por dispositivo ni por cuenta).
  - Producción debe tener Upstash configurado (`UPSTASH_REDIS_REST_URL` y
    `UPSTASH_REDIS_REST_TOKEN`): sin él los límites de intentos (login, códigos, sumar un
    hijo) caen a memoria de cada proceso y dejan de ser un tope real. Verificarlo antes de
    abrir al público.
  - Los intentos de sumar un hijo no dejan auditoría cuando fallan (solo el pedido que
    se registra); si hace falta detectar sondeos, agregar un rastro del tope alcanzado.
  - El registro con código de invitación crea un jugador nuevo aunque la escuela ya lo
    tenga cargado (duplicado; el DT lo ve al aprobar).
  - La confirmación se avisa solo dentro de la app, no por correo.
  - Los avisos que viajan con una transacción se escriben directo en la tabla: cuando
    existan canales de correo o WhatsApp no saldrán por ellos.
- **Supresión:** la pide la familia por un canal externo que aún no está publicado; no
  alcanza las observaciones libres del entrenador ni los respaldos. Definir retención.
- **Origen en la ficha médica:** los historiales dicen quién cargó cada registro; la ficha
  médica (incluido el apto, que alimenta el aviso de vencidos) solo lo deja en `AuditLog`.
- **Mensaje de la foto:** el aviso de autorización de la foto puede verse un instante antes
  de que la tarjeta se actualice (en salud ya espera a que termine el guardado).
- **Manuales:** faltan «Físico» y «Borrar salud» (escuela y soporte), «Físico y lesiones»
  (DT), «Salud y físico», aviso de autorización y privacidad con cuenta bloqueada
  (familia), «Crea tu contraseña», el campo «Pie hábil», «Vínculos por confirmar»
  (escuela), la pantalla de espera y las casillas del registro (familia).
- **Carga masiva:** la importación por Excel no incluye pie hábil, estatura ni peso.
- **`AGENTS.md` §3:** sumar `dev:local` y `db:local:iniciar|detener`, y actualizar la nota
  de `qa:entorno` (ya no es un schema de la base de `.env`).

---

## Paquete — Vigencia y bloqueo automático

Medio. **Gateado — no se construye todavía.** Cron que bloquea vencidos y
desbloquea al día, apoyado sobre el estado de cuenta derivado de `Membresia`
(A.4, ya en producción). No arranca hasta que una escuela real haya cerrado
un ciclo de cobro completo y el bloqueo manual resulte repetitivo — antes de
eso, automatizarlo es resolver un problema que todavía no existe. Diseño de
riesgos ya cerrado, para cuando se destrabe: `TIPOS_BLOQUEO` suma
`"VIGENCIA_VENCIDA"` en `src/lib/bloqueo.ts`; `bloqueado: false` en el WHERE
del cron de bloqueo (no pisa un bloqueo manual ya puesto); `bloqueoTipo:
"VIGENCIA_VENCIDA"` en el WHERE del desbloqueo automático (no levanta un
bloqueo puesto por otro motivo); `registrarAuditoriaSistema` con actorId
`"SISTEMA"` para el cron, que no tiene `AuthContext` de un usuario real.

(El fix previo que este paquete listaba —`statsLatest` sin filtrar
`evaluacion.anulada`— ya está resuelto: ver TRAZABILIDAD.md #48.)

---

## Paquete — Dependencias y vulnerabilidades 👤

El 14-oct-2026 salió un parche crítico de Next.js y el proyecto seguía en 16.2.9 (TRAZABILIDAD #63).
Ya se actualizó Next, next-auth, sharp y Prisma. Queda:

- **Activar las alertas de GitHub** (tuyo): hoy están **desactivadas** en el repositorio. Settings → Code
  security → *Dependabot alerts* y *Dependabot security updates*. Con `.github/dependabot.yml` ya llega un PR
  semanal de actualizaciones, pero las alertas de seguridad dependen de ese interruptor.
- **`@imgly/background-removal` se queda en 1.4.5** (solo corre en el navegador de quien sube su foto; trae
  `lodash` y `zod` viejos, no explotable contra el servidor). Se probó 1.7.0 en un navegador real y **rompe** el
  recorte ("Resource /models/isnet_fp16 not found"): renombró los modelos y el paquete de modelos
  `@imgly/background-removal-data` no pasa de 1.4.5. Dependabot los ignora. Se retoma si imgly publica modelos
  compatibles.
- **TypeScript 7** (PR #11 cerrado): typecheck, tests y e2e pasan, pero `typescript-eslint` aún no lo soporta y
  el lint sale con error. Dependabot ignora el salto mayor hasta que haya soporte.
- **vitest 5.0.5** ya está aplicado (typecheck, lint y 719 tests en verde); se quitó su ignore de Dependabot.
- **framer-motion 14** ya está fusionado (probado: 50 pantallas de los 4 roles y la portada, sin errores).
- **Riesgo aceptado:** `exceljs` (→ `uuid` 8): el defecto exige pasar un búfer propio a `uuid.v3/v5/v6`, cosa
  que no hacemos; npm sugiere "arreglarlo" bajando a una versión de 2019, que no es una opción.
  `lodash` (vía imgly y las herramientas de Prisma): sin parche aplicable hoy.
- **Node.js:** no pude confirmar un parche de octubre; hubo lanzamientos de seguridad en junio y julio de 2026
  (22.23.x, 24.18.x). Tu Node local ya está en 24.22.1. En Vercel, revisar Settings → General → Node.js
  Version y mantenerla en una versión con soporte (Node 20 ya no recibe parches desde el 30-abr-2026).
- **Python:** no corre en producción; solo lo usan herramientas locales de documentación. No afecta al
  despliegue. Mantener el Python local al día por higiene.
- El CI ahora falla ante vulnerabilidades **críticas** en producción (`npm audit --omit=dev`) y corre cada
  lunes; las altas y moderadas se revisan a mano contra este listado.

---

## Paquete — Auditoría de seguridad y rendimiento (2026-11-16)

Auditoría de solo lectura de todo el proyecto. Los cuatro hallazgos graves de seguridad (límite de login,
Modo Sesión, revocación de sesiones, solicitudes) ya están cerrados: ver TRAZABILIDAD #64. Queda:

**Seguridad**

- **Confirmar en producción el cierre de sesión revocada.** Se probó en local con un navegador real sobre
  HTTPS (proxy con certificado propio, nombres `__Secure-`/`__Host-`): la sesión revocada termina en el login
  sin bucle, y con el borrado anterior el bucle se reproduce. Los e2e corren sobre HTTP y no lo cubren, así
  que tras el deploy conviene repetirlo una vez: cambiar la contraseña con dos sesiones abiertas.
- **`/api/salir` redirige con URL absoluta** armada desde `req.url`. En Vercel el host es el real; detrás de
  un proxy inverso que mapee a otro puerto interno (VPS) redirigiría al host interno. Pasarlo a una
  redirección relativa antes de migrar.
- **Segundo factor para el SUPER_ADMIN.** El tope de intentos por correo (20 cada 15 minutos) permite que un
  tercero que conozca el correo mantenga la cuenta bloqueada mientras siga insistiendo. Es el costo aceptado
  de no permitir intentos ilimitados rotando IPs; la salida de fondo es MFA y una alerta ante bloqueos
  sostenidos de cuentas privilegiadas.
- **Contraseña temporal de la familia visible para el DT/escuela** (decisión de producto):
  el cambio obligatorio en el primer ingreso no prueba que lo haya hecho el acudiente.
  Cierre posible: no mostrarla y usar solo el correo de "definir contraseña".
- **Por decidir 👤:** la cuenta de acudiente que crea el alta hecha por el entrenador.
- **Verificar el correo pide una contraseña nueva solo a las cuentas de familia.** Las ya
  verificadas conservan la suya, y los demás roles (entrenador, escuela) no la reciben en
  ese paso; falta decidir si se extiende.
- **`rol` y `escuelaId` salen del token, no de la base:** un usuario cambiado de rol o escuela conserva los
  datos viejos hasta volver a iniciar sesión. Hoy ningún flujo cambia el rol de un usuario existente.
- **`src/lib/auth/session.ts` todavía arma dos consultas Prisma** (`entrenador` y `jugador` por usuario en
  `getAuthContext`): son búsquedas de identidad seguras, pero saltan la capa de repositorios (AGENTS §4) y
  quedan fuera del test guardián de aislamiento. Moverlas a un repositorio.
- **Sesiones de soporte sin vencimiento** y con escritura habilitada si el formulario llega sin la casilla de
  solo lectura. Agregar caducidad (p. ej. 60 minutos) y solo lectura por defecto.
- **`allowedOrigins` de las Server Actions** acepta dominios de ngrok también en producción
  (`next.config.ts`): limitarlo a desarrollo.
- **Huecos de auditoría:** inicio de sesión (correcto y fallido), alta de DT, CRUD de staff, códigos de
  invitación, escudo, marca y landing; `editarUsuarioAdmin` no guarda el antes/después.
- **Contadores de intentos de códigos no atómicos** (OTP, recuperación, verificación): leer, comparar e
  incrementar por separado deja pasar intentos en paralelo. Pasarlo a un `UPDATE … WHERE intentos < 5`.
- **Subidas de archivos:** `sharp` sin `limitInputPixels` y `exceljs` cargando el libro completo antes del
  tope de filas.
- **Configuración que falla abierta:** sin `RESEND_API_KEY` los códigos se imprimen en el log; sin Upstash el
  límite cae a memoria por instancia (casi inútil en serverless). Exigir ambas al arrancar en producción.
- **Enumeración de cuentas:** el registro dice si el correo ya existe y el login responde más rápido cuando
  la cuenta no existe (no corre bcrypt).
- **Historial de git:** pasar un escáner de secretos (gitleaks o trufflehog); la auditoría solo revisó los
  archivos versionados.
- **`.gitignore`:** cubrir `/.next-*/` (hoy solo `/.next/`).

**Rendimiento** (nada corregido todavía)

- **Consultas de sesión repetidas en cada carga** (usuario y jugador leídos 4–5 veces en el panel del
  jugador; categorías del DT 5 veces en `/dt`). Memoizar por petición con `cache()`.
- **Sin `loading.tsx` ni `Suspense` en ningún segmento:** cada navegación muestra la pantalla anterior hasta
  que llega todo.
- **Fotos de jugadores:** una petición autenticada con descarga completa por foto, `no-store` y sin carga
  diferida. Requiere decidir si se permite caché privada de unos minutos en el dispositivo (una foto
  retirada tardaría ese tiempo en desaparecer de quien ya la vio) o solo `ETag` con revalidación.
- **Librerías pesadas en la carga inicial:** gráficos (~100 KB), animaciones (~53 KB) y avatares (~36 KB);
  `/jugador` pesa ~257 KB comprimido. Cargar el gráfico con `next/dynamic` y una carta sin animación para
  los listados.
- **Índices faltantes** (`StatsCalculados` por jugador, `AuditLog` por fecha, `Membresia` por período y
  estado). Verificar con `EXPLAIN` antes de migrar.
- **`sharp` cargado por todos los layouts** a través de `escuela.service.ts`.
- **Importaciones masivas:** una escritura por fila, en serie y sin `maxDuration`.
- **Cron `men-diario`:** lee los parámetros de la curva con una consulta por escuela, todas a la vez.
  Con muchas escuelas conviene traerlos en una sola.
- **Listados que cargan la plantilla completa** para calcular un conteo, un promedio o un top 20.
- **Región de Vercel frente a la de Supabase:** sin confirmar; si no coinciden, cada consulta repetida
  cuesta mucho más.

---

## Paquete — Entorno de pruebas separado de producción 👤

**Confirmado:** la base del `.env` local es la **misma** que usa producción (se subió el mismo `.env` a
Vercel: un solo proyecto Supabase, schema `public`). Hoy son **solo datos de prueba**: producción no
salió al público y no hay datos reales de menores, así que el riesgo actual es bajo. **Separar las bases
es requisito antes del lanzamiento público**, cuando esos datos pasen a ser reales. Resuelto en parte
(TRAZABILIDAD #62):

- **Hecho:** `npm run qa:entorno`, `test:e2e` y `dev:local` usan un PostgreSQL **local**
  (`.pg-local/`), con fotos en disco, sin correo ni Upstash; se niegan a correr contra otro
  host. Ya no tocan la base de `.env`.
- **Hecho:** `db:reset` y los seeds se **niegan** a correr contra `public` (guardia fail-closed,
  `scripts/guardia-borrado.mjs`); se desbloquean solo con `PERMITIR_BORRADO_DE_BASE=1` en ese comando.
- **Riesgo que persiste (tuyo, antes de salir al público):** `npm run dev`, `db:seed` y
  `prisma migrate deploy` siguen usando la base de `.env`, que es la de producción. La
  solución de fondo es un **proyecto Supabase aparte** para desarrollo (el plan gratis
  admite varios) o trabajar solo con `dev:local`, y dejar las credenciales de producción
  únicamente en Vercel.
- **Nunca** dejar `PERMITIR_BORRADO_DE_BASE=1` definido en `.env`: anularía la guardia para siempre.
- La guardia solo mira `?schema=` en la URL: no cubre un `prisma migrate reset` lanzado a mano sin pasar por
  `npm run db:reset`.

---

## Paquete — Hallazgos de la auditoría QA (2026-10-18)

Verificados contra el código; el detalle completo está en
`docs/auditoria/REPORTE-QA.md`.

- **Datos legales reales en `/legal`** (Alta, bloqueado por el dueño). La página
  de producción muestra `[Razón social]` y `[NIT]` (`src/app/legal/page.tsx`
  líneas 59 y 176). Hay que cargar los datos de la entidad responsable del
  tratamiento: no se pueden inventar.
- **`.env.example` desactualizado** (Media). Sigue describiendo SQLite
  (`DATABASE_URL="file:./dev.db"`) y no menciona `DIRECT_URL`, que sí usan los
  seeds y Playwright, ni las variables de Supabase, Upstash, Resend y
  `CRON_SECRET` que lee el código. Reescribirlo contra los `process.env.*` reales.
- **Hallazgos de Gemini ya verificados** (detalle y evidencia en
  `docs/auditoria/VERIFICACION-2026-10-19.md`). Reales y pendientes:
  - **`TabBarMovil`: el menú "Más" no cierra con Escape** (QA-008, Bajo; el
    "focus trap" que pedía el reporte no aplica a un menú no modal).
  - **`crearEvaluacionAction` sin rate limit ni clave de idempotencia**
    (QA-007, Bajo: el botón ya se deshabilita al enviar).
  - **`ESTADO-DEL-PROYECTO.md` desactualizado** (DOC-003): conteos de tests,
    specs, modelos y migraciones, y lista como inexistentes descuentos y staff.
  - **`MANUAL-DE-USO.md` incompleto o incorrecto** (DOC-005/006/007): omite 7
    pantallas de Escuela (Pagos, Egresos, Descuentos, Staff, Conceptos, Morosos,
    Mi cuenta) y Pagos/Calendario/Mi cuenta de la familia; afirma que se
    "descargan recibos" (no existe esa función) y describe la recuperación con
    enlace cuando es con código de 6 dígitos. Se resuelve con los manuales por
    módulo (paquete de Calidad), no parchando este archivo.
  - **`actualizarParametroAction`** (admin) sigue como `<form action>` sin feedback visible: último ítem del antiguo paquete de feedback (el resto se cerró, TRAZABILIDAD #60).
  Descartados: QA-011 (no hay switches), DOC-009 (ya actualizado), DOC-010
  (ya conocido).
- **"Volver a la plantilla" no vuelve a la plantilla** (Bajo, UX). En la pantalla de éxito de
  la evaluación, ese enlace lleva a `/dt` (Hoy) y no a `/dt/plantilla`. Hallado al escribir el
  manual de Mediciones (Notas internas de la ficha). Decidir si se corrige el destino o el texto.
- **Recapturar las figuras 6 a 8 del manual de Entrenador** (Mediciones): muestran el indicador
  de desarrollo de Next.js (círculo "N"). Recapturar contra la app compilada.
- **Decidir si M1 (motivo obligatorio del SUPER_ADMIN) alcanza a `editarUsuarioAdmin`,
  `resetPasswordUsuarioAdmin` y `editarEscuelaSuperAdmin`** (Media, política).
  Hoy auditan el cambio pero no piden `motivo` (a diferencia de editar jugador,
  ficha médica, restaurar, bloqueo o reset de clave de familia). Señalado por el
  revisor del pre-commit; depende de si "usuarios" y "escuela" cuentan como datos de
  un tenant.

---

## Paquete — Protección contra tráfico malicioso (lo que NO se hace desde el código)

La parte de código está hecha (TRAZABILIDAD #58). Estas capas se configuran en
paneles externos; sin ellas, un ataque volumétrico igual ejecuta funciones y
cuesta plata antes de que el rate limit de la app lo frene.

- **Vercel Hobby no tiene Spend Management** (es solo de Pro) ni cobra: si se
  excede el uso incluido (1 M de invocaciones, 4 h de CPU, etc.) el proyecto se
  **pausa hasta 30 días**. Además Hobby es **solo para uso no comercial**: al salir
  al público como negocio hay que pasar a **Pro** y configurar ahí Spend Management
  (Settings → Billing). Ver el checklist de lanzamiento.
- **Vercel → Firewall** (Hobby permite **1** regla de rate limit y 3 reglas en
  total): regla "Limite visitantes publicos" con condiciones OR sobre
  `Request Path` empieza con `/e/`, `/login`, `/registro`; Fixed Window, 60 s,
  límite 100, clave IP; primero acción **Log** durante ~10 min y luego 429/**Deny**.
  Pasos exactos: Firewall → ⋯ → Configure → Add New… → Rule → Rate Limit → Save
  Rule → Review Changes → Publish.
- **Vercel → Firewall → Attack Challenge Mode** ("Attack Mode" en la doc): no se
  deja prendido; es el interruptor para cuando ya se está bajo ataque.
- **Supabase**: `DATABASE_URL` (Production, en Vercel) debe ser el pooler: host
  `…pooler.supabase.com`, puerto **6543**, usuario `postgres.<ref>`,
  `?pgbouncer=true`. `DIRECT_URL` (5432) solo para migraciones. Se compara con
  el botón **Connect → Transaction pooler**.
- **Supabase backups**: el plan Free **no tiene backups automáticos**; Pro guarda 7
  días de copias diarias y el PITR es un complemento pago (exige cómputo Small o
  mayor y reemplaza las copias diarias). Mientras tanto, `scripts/backup-db.ts`.
- **Upstash**: confirmar `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN` en
  Production (sin ellas el límite cae a memoria por instancia). Plan gratis: 500.000
  comandos/mes; pago por uso USD 0,20 cada 100.000 con presupuesto mensual
  configurable.
- **Hecho:** `/e/[slug]` se sirve desde caché de 60 s y las acciones que cambian
  la landing la invalidan al instante (TRAZABILIDAD #60). No cubre slugs al azar:
  el Firewall sigue siendo necesario.
- **Al migrar al VPS**: Cloudflare adelante, firewall del servidor solo para IPs
  de Cloudflare, `IP_CLIENTE_HEADER=cf-connecting-ip`, y Nginx `limit_req` +
  fail2ban como respaldo.

---

## Paquete — Calidad: QA a ciegas y manuales por módulo

Grande. Las políticas ya están escritas (`docs/politicas/`); falta **ejecutarlas**.
Orden sugerido:

0. **Repetir la prueba a ciegas, esta vez en local.** Existe un
   `docs/auditoria/REPORTE-QA-CIEGO-2026-10-19.md` (sin versionar) que auditó
   **producción** (`academia-elite.vercel.app`), contra `POLITICA-QA.md` §2, y cita el
   commit `b992baf`, que nunca se subió (el origen sigue en `4860299`): el auditor
   tuvo que leer el repositorio, así que tampoco fue ciega. Sus hallazgos describen
   código de septiembre y hay que tomarlos como pistas, no como evidencia, hasta
   pasarlos por P02/P06.
1. **Primera prueba a ciegas** (`POLITICA-QA.md`, prompt **P01** de `docs/prompts/`; desatendida) con un agente que no lea código ni
   docs. Entrega `docs/auditoria/REPORTE-QA-CIEGO-<fecha>.md`; recién después, el
   triage. Cada hallazgo confirmado termina corregido (con test), en este archivo o
   descartado.
2. **Manuales completos por rol** (`POLITICA-MANUALES.md` v2, prompt **P10**): los cuatro
   roles, **todas** sus pantallas, entregados en **Word y PDF**. La herramienta
   `npm run manuales:cobertura` mide el avance por ruta; `npm run manuales:build` genera
   los entregables. Orden: **súper admin, administrador de escuela, entrenador, familia**. Después **P11** y una prueba de lectura con una persona nueva.
   `docs/MANUAL-DE-USO.md` pasa a ser un índice cuando cada rol esté completo.
3. Los manuales generados son **material de capacitación local**: no se versionan (carpeta
   `salida/` ignorada); los de octubre de 2026 anteriores a este proceso quedaron en
   `docs/manuales/salida/previos-2026-10-18/`.

---

## Checklist de lanzamiento público 👤

Todo esto depende de la empresa constituida o de paneles externos; nada se hace
desde el código. Orden sugerido:

- [ ] **Constituir la empresa** y cargar razón social y NIT en `/legal`
      (`src/app/legal/page.tsx`, líneas 59 y 176).
- [ ] **Abogado**: revisar la Política de Tratamiento de Datos y la pantalla de
      aceptación del primer ingreso (HABEAS-DATA.md).
- [ ] **Vercel a Pro** (Hobby es no comercial) y configurar **Spend Management**.
- [ ] **Firewall de Vercel**: la regla de rate limit descrita arriba.
- [ ] **Proyecto Supabase aparte para desarrollo y QA** (hoy comparten proyecto con producción).
- [ ] **Supabase**: confirmar pooler 6543; plan Pro y evaluar PITR (hoy Free: sin
      backups automáticos).
- [ ] **Upstash**: variables en Production y presupuesto mensual si se pasa a pago.
- [x] **Correo**: dominio verificado en Resend y `EMAIL_DEV_TO` retirado (2026-12-21).
- [ ] **Dominio propio** (y, si se migra a VPS, Cloudflare + `IP_CLIENTE_HEADER`).
- [x] **Auth**: `next-auth` fijado en la versión exacta `5.0.0-beta.32` (parche de seguridad de julio 2026).
- [ ] Correr **P09** (`docs/prompts/`) y **P01/P07** sobre la rama a publicar.

---

## 🟡 Diferido — depende de algo externo, no entra en un paquete todavía

> **Decisión (2026-08-04): el resto del riesgo de plataforma se retoma cuando
> el proyecto esté 100% en producción**, junto con la implementación del
> dominio propio — no antes. Hasta entonces, no tiene sentido cerrar una
> decisión de arquitectura (Auth) o de infraestructura (backups,
> observabilidad, CI) para un entorno que todavía puede cambiar.

- **Decisión de Auth** (Media). `next-auth ^5.0.0-beta.31`. Verificado (oct. 2026):
  Auth.js pasó al equipo de Better Auth (22-sep-2025); la v5 sigue en beta y recibe
  solo parches de seguridad; recomiendan Better Auth para proyectos nuevos.
  Recomendación: quedarse en v5, **fijar la versión exacta**, seguir los avisos de
  seguridad y evaluar Better Auth tras el lanzamiento (ojo: el proxy lee el JWT sin
  base de datos y hay que confirmar que Better Auth lo cubra). Volver a v4 se
  descarta; Supabase Auth exigiría sincronizar identidades y rehacer OTP/roles.
  Dispara la migración antes: una vulnerabilidad sin parche, una incompatibilidad
  con Next, o necesitar MFA/SSO.
- **Backups / PITR** (Chico, config). Ver el paquete de protección y el checklist
  de lanzamiento: Free no tiene backups automáticos; con datos reales de menores,
  pasar a Pro y evaluar PITR.
- **Observabilidad** (Media). Hoy solo hay logs de runtime de Vercel y el
  `digest` del error boundary (`src/app/error.tsx`/`global-error.tsx`).
  Sentry se descartó dos veces: incompatibilidad con Next 16 + Turbopack, y
  porque es un procesador externo que recibiría PII de menores (requeriría
  pasar por `HABEAS-DATA.md` primero, como cualquier tercero nuevo).
  Reevaluar cuando el SDK de Sentry madure para Turbopack, o buscar una
  alternativa self-hosted que no saque datos del proyecto.
- **Bienvenida del jugador** (Chico). `OnboardingBienvenida` debería usar `Modal` (cerrar con
  Escape, desplazarse en pantallas bajas) y no aparecer encima de «Avisos importantes» cuando
  coinciden en el primer ingreso.
- **Que Vercel espere a las pruebas antes de publicar** (Media). El CI ya corre el build y
  los E2E, pero el despliegue de `main` arranca al mismo tiempo, sin esperar el resultado. Se
  resuelve en la configuración (Deployment Checks de Vercel, o `main` protegida y entrar
  siempre por pull request), no en el código.
- **Credenciales por link en alta de DT y jugador** (Chico). Hoy el alta
  muestra la contraseña temporal una vez; se podría mandar además un link
  (`emitirSetPassword`, ya usado en recuperación). El correo ya está listo
  (dominio verificado el 2026-12-21), así que se puede retomar.
- **Paginación de mensajes** (Chico → Medio). Las conversaciones no paginan
  en servidor (jugadores/auditoría/eventos sí). Prematuro hoy — un DT tiene
  pocos hilos — y para hacerlo bien hay que mover el filtro del DT (hoy
  client-side en `MensajesDtFiltro`) a la URL, si no el filtro solo
  aplicaría dentro de la página ya cargada.

## ❓ Sin reproducir — necesitan un caso concreto

No se tocan hasta poder reproducirlos; el código no muestra el defecto.

- **"El partido debería empezar 0-0."** Un partido nuevo calcula 0-0 desde
  `resultadoLocal/Visitante = null`. Probablemente dato residual de pruebas.
- **"El color de los stats no coincide con el fondo."** El color SÍ fluye:
  `obtenerHub` setea `card.fondoTexto` desde `fondo.colorTexto` y en `PlayerCard`
  todo el texto hereda `textoCarta`. Hipótesis: el fondo equipado tiene
  `colorTexto = null`, o se compara con otro listado que usa tokens del tema.

- **«Ajustar y arrancar» no cambió la fecha del evento (recorrido 2026-12-22, H8).** En la
  base local el ajuste funciona de punta a punta (el evento queda en el día y la hora reales).
  Lo visto en el recorrido coincide con un reloj del navegador adelantado a propósito (el
  cronómetro llegó a «1856:18»): el aviso se calcula con el reloj del navegador y el servidor
  reprograma con el suyo. Se reforzó el flujo (revalida las pantallas, muestra el error si el
  servidor falla), pero el caso con el reloj manipulado no se reprodujo con reloj real.
  Si vuelve a pasar con reloj normal, anotar el evento y la hora.

## 🚧 Bloqueado por una decisión de producto

- **Atributos Mentalidad y Disciplina saltan a 99 con una sola semana (recorrido, H18).** No es
  un error: la fórmula (`lib/progreso/engine.ts`) es el cumplimiento sobre las semanas validadas,
  entre 50 y 99; con una semana completa da 99. Es engañoso con tan pocos datos. Decidir si el
  efecto se atenúa hasta tener varias semanas (p. ej. peso = semanas/4, con tope 1) antes de
  mostrar esa pantalla en piezas de marca. No se cambió la fórmula sin la decisión.
- **Recorte de la imagen de marca en la carta (recorrido, H19).** El borde de la silueta tiene
  irregularidades visibles a 2x y la camiseta se corta recto sobre el nombre. Es del archivo
  fuente (fondo removido), no del código: se resuelve regenerando el recorte a mayor resolución
  con mejor máscara. No tiene arreglo desde la plataforma.
- **Descripción de la escuela demo en producción.** La semilla ya no dice «Córdoba», pero la
  descripción que ya está guardada en la escuela hay que corregirla desde Branding.

- **Puntos de sesión que mueven la carta.** Contradice la tesis documentada en
  `ESTADO-DEL-PROYECTO.md` §0. Requiere entrada explícita en `DECISIONES.md`
  antes de escribir código (§57). El fix previo que este ítem exigía
  (`statsLatest` sin filtrar `evaluacion.anulada`) ya está hecho — ver
  TRAZABILIDAD.md #48.
- **Herramientas de formación/táctica.** Diferidas a una ronda de planeamiento
  propia; hoy sin ninguna definición.
- **Mejoras propuestas por Gemini (con recomendación).** (1) **Comprobante de pago
  en PDF** para la familia: bajo riesgo, esfuerzo M, hacerlo primero; llamarlo
  "comprobante de pago", no factura (consultar al contador por la DIAN). (2)
  **Recordatorios de cobranza por email** (Resend integrado y dominio verificado)
  antes que WhatsApp. (3) **WhatsApp**: piloto con una escuela; paga por
  mensaje de plantilla y exige número verificado, plantillas aprobadas y
  consentimiento de Habeas Data. (4) **Pasarela PSE/Wompi**: espera a la empresa
  constituida y a definir si recauda la plataforma o cada escuela. (5) **Modo
  offline**: primero confirmar con los DTs que ocurre; empezar por un borrador
  local del formulario, no por un offline completo.
- **Countdown al iniciar sesión.** Cortado (§56). Si se retoma, que sea de 1
  segundo y salteable.

## 🔮 Fuera de alcance por ahora

Registrados para no re-discutirlos: **rankings entre escuelas** (excluidos a
propósito por privacidad de menores), **app móvil nativa** (hoy es PWA) e
**internacionalización** (la app es en español).

## Recorrido del ciclo central (2026-12-17): hallazgos abiertos

Los tres graves (límites de las pruebas físicas, sincronización de la asistencia y foto en la
carta nueva) ya están corregidos. Queda:

- [ ] Sesiones cerradas antes del 2026-12-23: quienes el DT no tocó no tienen asistencia guardada,
      aunque el cierre los mostró presentes. Se corrige a mano desde "Pasar lista" del evento.
- [ ] Familia con 4G lenta: pantalla en blanco 2,4 s y carga completa 5,9 s (servidor local).
- [ ] Sin recorrer: escuela (alta, solicitudes, cobros) y super admin.
- [ ] Los manuales todavía dicen "Iniciar sesión" para el Modo Sesión: ahora es
      "Empezar entrenamiento" o "Empezar partido" (textos y capturas).

Límites conocidos de la sincronización de asistencia: dos pestañas abiertas en el mismo evento
pueden pisarse la cola; "Pasar lista" no limpia `justificado` al marcar presente.

## Recorrido del ERP (2026-12-17): escuela, familia y super admin

Probado en el entorno QA. Los cuatro problemas graves de dinero y los datos de pago para la
familia se corrigieron (ver `TRAZABILIDAD.md` §65). Lo que sigue abierto:

**Faltantes del producto**

- [ ] Anular un pago lo saca del mes en que entró (no hay asiento de reversa): un libro de caja
      ya entregado puede cambiar. Confirmar con el contador si así está bien.
- [ ] Lo cobrado antes del libro de pagos sale en el libro de caja y en el estado de cuenta,
      pero sin recibo (no hay un pago que numerar).
- [ ] Reportes: evaluar porcentaje de recaudo, otros ingresos (rifas, ventas; hoy no hay dónde
      cargarlos) y cierre de mes. Validar la lista con el contador de una escuela.
- [ ] Informe de progreso: el super admin no lo tiene (ni en sesión de soporte), y la familia
      bloqueada por mora no lo ve. Confirmar si ambas cosas están bien.
- [ ] Los manuales por módulo de cobranza (`docs/manuales/`) describen el desplegable de estados
      anterior: hay que actualizarlos y recapturar.
- [ ] Morosos: sin contacto ni recordatorio a la familia; solo permite bloquear.
- [ ] La plataforma no registra lo que cada escuela paga por usarla (plan, vencimiento).

**Menores**

- [ ] Sin recorrer: alta de eventos, anuncios, branding, descuentos, guardar un egreso.
- [ ] Capas: `categoria.service` y `entrenador.service` todavía usan Prisma directo; su escritura va
      en el repositorio, como ya se hizo con la evaluación.
- [ ] Nombres en inglés: la familia `resetPassword*` (servicios, acciones, `ResetPasswordButton` y «Resetear
      contraseña» en pantalla) pasa a «reiniciar», toda junta en una entrega propia. El código de
      auditoría `RESET_PASSWORD_USUARIO` no se cambia: ya está escrito en registros históricos.
- [ ] Un filtro repetido en la URL (`?q=a&q=b`) llega como lista y puede dar error 500 en leads,
      escuelas, jugadores y cuotas. Auditoría y usuarios ya usan `primerValor`.
- [ ] Escuelas (super admin): una página que no existe muestra «Aún no hay escuelas».
- [ ] Parámetros de la fórmula (super admin): el valor global acepta cualquier número (un peso de MEN
      de 5, niveles desordenados), guardar no muestra confirmación y la curva de desarrollo no se
      puede editar si sus filas no existen en la base.
- [ ] La planilla del simulador de una escuela sin categorías configuradas sale con errores en vez
      de avisar antes de descargar.
- [ ] «Crear evento»: título, cancha, rival y notas no tienen su etiqueta asociada (ya corregido en
      «Editar evento»).
- [ ] Partido en vivo: cerrar la hoja «¿Asistencia?» sin elegir registra el gol igual. Se puede
      deshacer, pero un cierre no debería guardar.
- [ ] `UpcomingList` es el único componente de eventos con nombre en inglés: renombrarlo.
- [ ] Los listados paginados mezclan idiomas (`items`, `page`, `totalPages`); auditoría y eventos ya
      usan `registros`, `pagina` y `totalPaginas`.
