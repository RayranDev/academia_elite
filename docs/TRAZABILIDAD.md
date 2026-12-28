# Trazabilidad — Academia Elite (Fútbol Career Mode)

> **Qué es este archivo.** El registro **único** de todo lo que se ha hecho:
> sprints, correcciones y planes ejecutados. Cuando un plan se completa, su
> resumen aterriza acá y el documento del plan se elimina — el detalle completo
> siempre queda en el historial de git.
>
> **Qué NO está acá:** los documentos vivos de referencia van aparte —
> `ESTADO-DEL-PROYECTO.md` (contexto integral: visión, stack, arquitectura),
> `DECISIONES.md`, `SEGURIDAD.md`, `HABEAS-DATA.md`, `CURVA-DE-DESARROLLO.md`,
> `GUIA-FONDOS.md`, `MANUAL-DE-USO.md` y `ACADEMIA-ELITE-DEMO.md`. Lo que **falta
> por hacer** vive en `PENDIENTES.md`.
>
> **Planes ya ejecutados y eliminados del repo** (su resumen está en esta línea de
> tiempo): `PLAN-MAESTRO-v4.md` (visión original de Fase 1 — describía SQLite,
> hoy obsoleto), `PLAN-UX-DT.md` (PR-1 a PR-5, ejecutado 100%) y
> `HOJA-DE-RUTA.md` (migración Sprint 8, cerrada). Los comentarios del código que
> citan `PLAN-UX-DT PR-n §x` refieren al hito 12 de acá.

---

## Línea de tiempo (resumen)

| # | Hito | Fecha | Estado |
|---|---|---|---|
| 0 | Fase 1 — base funcional | — | ✅ |
| 1 | Sprint V / V.1 / G — visual + gestión (pre-producción) | 2026-06 | ✅ |
| 2 | PLAN-MEJORAS-2 — Sprint M (10 puntos post-G) | 2026-06 | ✅ |
| 3 | Simulador configurable + planilla con fórmulas + curva MEN diaria | 2026-06-13 | ✅ |
| 4 | Correcciones Sprint M.1 → M.5 | 2026-06-12 | ✅ |
| 5 | Aislamiento multi-tenant (hardening) | 2026-06-23 | ✅ |
| 6 | Rol Súper Admin — M1/M2/M3/M4 | 2026-06-23 | ✅ |
| 7 | PLAN-MEJORAS-5 — 8 ítems en 3 sprints | 2026-06-24 | ✅ |
| 8 | Sesión foto/carta (CORS, compartir, @imgly) | 2026-06-24 | ✅ |
| 9 | Branding + favicon + fixes carta/hydration | 2026-06-25 | ✅ |
| 10 | Resend — email transaccional + auth por correo | 2026-06-26 | ✅ (commit `e6b1842`) |
| 11 | Sprint 8 — migración a producción (Supabase + Vercel) | 2026-07 | ✅ |
| 12 | PLAN-UX-DT — Modos de Sesión y panel Escuela (PR-1 a PR-5) | 2026-07 | ✅ |
| 13 | Ronda de testing en Vercel — bugs y mejoras | 2026-07-23 | ✅ |
| 14 | Contactos: teléfono + parentesco y export de nómina | 2026-07-24 | ✅ |
| 15 | Academia Elite — escuela demo curada | 2026-07-24 | ✅ |
| 16 | Red de seguridad — CI/CD y error boundaries | 2026-07-24 | ✅ |
| 17 | Ronda `mejoras.pdf`: onboarding, Apartado Eventos, Entrenamiento dinámico, notificaciones, endurecimiento de validación | 2026-07-25 → 2026-07-29 | ✅ |
| 18 | Giro a ERP — cobranza: dinero en `Decimal`, registro de pago, aranceles, generación masiva y deuda derivada | 2026-07-31 | ✅ (A.0–A.4) |
| 19 | Sincronización de la documentación con el código | 2026-07-31 | ✅ |
| 20 | Evaluación del portero: derivación propia en el motor | 2026-07-31 | ✅ |
| 21 | Limpieza de riesgo: auditoría de `importarJugadores` + fechas de servidor a `FechaLocal` | 2026-08-01 | ✅ |
| 22 | Badge de deuda por jugador (`escuela/jugadores` + ficha del DT, sin monto) | 2026-08-01 | ✅ |
| 23 | Ficha administrativa y médica (datos sensibles de salud) | 2026-08-01 | ✅ |
| 24 | KPI de aptos médicos vencidos + export de contactos de emergencia | 2026-08-04 | ✅ |
| 25 | Localización a Colombia: voseo → tuteo neutro (27 archivos) + 3 fixes de `FechaLocal` | 2026-08-04 | ✅ |
| 26 | Caja / egresos: modelo `Egreso`, caja neta del mes contra la cobranza pagada | 2026-08-04 | ✅ |
| 27 | Guardián de tenant: cobertura de `create`/`createMany` y de llamadas `tx.` en transacciones | 2026-08-04 | ✅ |
| 28 | Planilla del simulador: layout de la hoja Parametros derivado, no hardcodeado | 2026-08-04 | ✅ |
| 29 | Aranceles: editar, evitar duplicados con aviso, descripción libre, navegación | 2026-08-04 | ✅ |
| 30 | Membresías operativas: paginación, filtro por período/jugador, export conectado | 2026-08-04 | ✅ |
| 31 | Bloqueo por mora: atajo directo desde una cuota vencida + acción masiva de morosos | 2026-08-04 | ✅ |
| 32 | Eventos: ejecución solo el día programado (con aviso), duración en vez de hora fin, se saca "minutos jugados" | 2026-08-05 | ✅ |
| 33 | Fix de 2 specs e2e rotos (registro sin confirmar contraseña, aviso importante tapando "Confirmar") | 2026-08-05 | ✅ |
| 34 | Motivo de soporte: se mantienen los dos patrones a propósito, no se unifican | 2026-08-05 | ✅ |
| 35 | Guardián de tenant: extendido a `src/services/*.service.ts` (antes solo repositories) | 2026-08-05 | ✅ |
| 36 | Filtro `?bloqueado=1` en Jugadores: link muerto del KPI "Familias bloqueadas" ahora funciona | 2026-08-05 | ✅ |
| 37 | Descuentos con regla: reglas de descuento reusables (Hermano, Beca) aplicadas solas al generar la cobranza | 2026-08-05 | ✅ |
| 38 | Acceso parcial del jugador bloqueado: solo mensajes con el DT, resto del panel sigue bloqueado | 2026-08-05 | ✅ |
| 39 | Perfil del DT con estadísticas: evaluaciones, resultados de partidos y plantilla pendiente | 2026-08-05 | ✅ |
| 40 | Staff más allá del DT: registro administrativo del cuerpo técnico (coordinador, preparador físico, utilero), sin rol nuevo | 2026-08-06 | ✅ |
| 41 | Curva etapa 2 (parte 1/4): Rendimiento → progreso — goles/asistencias/rojas empiezan a mover el MEN | 2026-08-06 | ✅ |
| 42 | Curva etapa 2 (parte 2/4): vista de seguimiento del DT — desglose de MEN por jugador dentro de `/dt/perfil` | 2026-08-06 | ✅ |
| 43 | Curva etapa 2 (parte 3/4): línea de proyección punteada en el hub del jugador | 2026-08-06 | ✅ |
| 44 | Curva etapa 2 (parte 4/4, última): pesos de la curva overrideables por escuela — cierra el paquete "Progresión etapa 2" | 2026-08-06 | ✅ |

Principios transversales respetados en **todos** los hitos: capas estrictas
(`app|components → actions → services → repositories → prisma`), seguridad de
datos de menores (`AuthContext` de sesión, `requireRole`/`assertTenant`, Zod en
la frontera, AuditLog, DTOs planos), componetizado, español en el dominio,
`typecheck`/`lint`/`test`/`build`/`e2e` en verde antes de cerrar.

---

## 0. Fase 1 — base funcional

Plataforma multi-tenant base: motor de stats puro (RIT/TIR/PAS/REG/DEF/FIS/MEN +
OVR), carta estilo EA FC por nivel (Bronce/Plata/Oro/Héroe), 4 roles
(SUPER_ADMIN, ESCUELA_ADMIN, DT, JUGADOR), auth (Auth.js v5 + Credentials + JWT),
RBAC + guards, evaluaciones, semana operativa, bloqueo de familias. **38 unit, 7
E2E.** La visión está en `ESTADO-DEL-PROYECTO.md` §0.

## 1. Sprint V / V.1 / G — visual + gestión (pre-producción)

Dos sprints antes de pensar en producción (origen: `PLAN-MEJORAS-VISUALES.md`).

- **Sprint V (visual + quick wins):** tipografía display (Archivo Black), iconos
  `lucide-react` (reemplazo de emojis), pulido de PlayerCard/paneles/hub, filtro
  por categoría del DT. `--brand` (white-label) y `prefers-reduced-motion`
  respetados; sin romper selectores E2E.
- **Sprint V.1:** avatares **DiceBear** generados **localmente** (sin APIs
  externas), editor de avatar.
- **Sprint G (gestión/CRUD):** bloqueo de jugadores (Escuela + Súper Admin),
  borrado lógico (reversible, solo SA), logros, simulador, CRUD de gestión.
  WhatsApp/email solo como **arquitectura escalable** (dispatcher multicanal,
  implementación en Fase 2).
- **Resultado:** 64 unit, 8 E2E.

## 2. PLAN-MEJORAS-2 — Sprint M (10 puntos post-G)

- **Bug simulador congelado:** `CountUp` no actualizaba con `reveal=false`
  (renderiza `value` directo).
- Carta: 4 esquinas uniformes (se quitó el `clip-path`).
- Landing: foto real en cartas demo (`nino_carta.png` optimizada con sharp).
- `/admin/usuarios`: filtro por escuela (cliente, sin tocar servicio).
- **Calendario del jugador** (`listarCalendarioJugador`).
- Validación de progreso por DT, **carga masiva de jugadores**, curva de niveles
  ajustable, **métricas por escuela** (las configura el ESCUELA_ADMIN; lo global
  del SA es fallback), umbrales de nivel editables (global y por escuela),
  migración del avatar a **DiceBear v10 (toon-head)**.

## 3. Simulador configurable + planilla con fórmulas + curva MEN diaria

(Origen: `CAMBIOS-CURVA-SIMULADOR.md`. Diseño conceptual en `CURVA-DE-DESARROLLO.md`.)

- **Simulador con parámetros elegibles** (global | escuela) por grupo de edad:
  `obtenerConfigSimuladorEscuela`, selector global ↔ escuela.
- **Planilla Excel con fórmulas nativas de OVR/MEN** (`plantilla-simulador.service`):
  replica el motor con `INDEX/MATCH` por grupo/posición; route
  `/api/plantilla-simulador`.
- **Curva de desarrollo (MEN diario):** la asistencia hace crecer el MEN día a
  día. `src/lib/curva.ts` (puro): entrenamiento **+0.6**, partido **+1.2**, tope
  **+12**, decaimiento solo desde la 3ª ausencia (recuperable), ventana móvil 30
  días, idempotente. `ovrConMen(...)` recalcula OVR sin re-evaluar. **Cron**
  `/api/cron/men-diario` protegido por `CRON_SECRET`, schedule en `vercel.json`.
  **Alcance acotado:** el bonus afecta solo la carta del hub del jugador; ranking
  / export / dashboard usan el OVR **medido** (comparabilidad). 10 tests nuevos.

## 4. Correcciones Sprint M.1 → M.5 (2026-06-12)

**M.1** — Fix `Body exceeded 1 MB limit` (Server Actions →
`bodySizeLimit: "6mb"`); compresión/recorte de foto en cliente
(`prepararParaRecorte`, `recortarABlob`, `FotoCropper` con react-easy-crop 3:4);
limpieza de estado del modal de importación; **importación masiva .xlsx** con
`exceljs` (migrada de CSV); cuadrícula de stats en 6 columnas; **fondos de carta
por méritos** (`FondoCarta`/`FondoDesbloqueado`, requisito configurable
SIEMPRE/LOGRO/NIVEL_CARTA/NIVEL_PERSONAL). 88 unit.

**M.2** — Encuadre de foto (cabezas cortadas: `object-top` + máscara a `50% 36%`);
reactividad al cambiar foto (cache-buster `?v=`); transparencia + Héroe como fondo
especial "LEYENDA" (`heroeEquipado`); **registro del padre + vinculación por
códigos** (`codigoJugador`, `registrarPadreYVincular` en transacción); **descargar
carta con marca de agua** (`html-to-image`). Extra: simulador del SA con
apariencia. 91 unit.

**M.3** — Transparencia de foto (causa raíz: el pre-recorte exportaba **JPEG** sin
alfa → fondo negro; pasa a **WebP**); carta del dashboard idéntica a la landing
(wrapper unificado); **modo claro/oscuro en la landing** (reusa el sistema de
tema existente, `LandingHeader` + ThemeToggle).

**M.4** — **Jornada de medición** (carga masiva de evaluaciones .xlsx,
`importacion-evaluaciones.service`, crea+evalúa); el fondo afecta a **toda la
carta** (skins: Clásico, Cobre, Esmeralda, Plata, Dorada, Rubí, Leyenda); color de
letra adaptado al fondo (`colorTexto`, contraste); fix marca de agua en la
descarga (se monta solo durante exportación).

**M.5** — Jornada de medición desde el SA (por escuela, imputa al DT de la
categoría); zoom de foto en carta (caja 3:4); **export total de jugadores .xlsx**
(con `protegerCelda` anti CSV/formula-injection); **`HABEAS-DATA.md`** (Ley
1581/2012 + Decreto 1377/2013, énfasis en menores y fotos); validación de límites
del código de invitación; **anti-XSS** (`lib/validators/sanitizar.ts`,
`textoSeguro`); modo claro legible (contraste ~7:1); formulario de leads
(teléfono obligatorio con indicativo, popups, rate limit 8/h). 97 unit.

## 5. Aislamiento multi-tenant — hardening (2026-06-23)

(Origen: `AISLAMIENTO-MULTITENANT.md`.) Refactor de los repositorios para recibir
`escuelaId` como primer parámetro y aplicar el patrón `...scope`
(`const scope = escuelaId === null ? {} : { escuelaId }`); `findFirst`/`updateMany`
en vez de `findUnique`/`update` para no filtrar por id sin tenant; corrección de
todos los call sites. **Test guardián permanente**
(`tests/unit/aislamiento-tenant.test.ts`): falla si una query sobre un modelo con
`escuelaId` no filtra ni se marca `// tenant-global:` con su razón.

## 6. Rol Súper Admin — M1/M2/M3/M4 (2026-06-23)

(Origen: `ROL-SUPER-ADMIN.md`.)

- **M1 — Auditoría obligatoria:** toda escritura del SA sobre datos de un tenant
  exige `motivo` que va al `AuditLog` (`assertMotivoSoporte`).
- **M2 — Modo soporte:** el SA **no** tiene acceso ambiental; accede al detalle de
  un tenant solo vía **sesión de soporte** activa (`SoporteSesion`,
  `assertTenant` gobernado, nace en **solo-lectura**, escribir requiere
  habilitar). Cierra el agujero de acceso ambiental en los 4
  `escuelaObjetivo()`.
- **M3 — Dashboard agregado:** métricas cross-tenant de plataforma
  (`admin-metrics.repository`, 8 funciones `// tenant-global:`).
- **M4 — RBAC por permisos:** `PERMISOS_POR_ROL`, `requirePermiso`,
  `tienePermiso`.

## 7. PLAN-MEJORAS-5 — 8 ítems en 3 sprints (2026-06-24)

(Origen: `NUEVOS-REQUERIMIENTOS.md` + análisis arquitectónico → `PLAN-MEJORAS-5.md`.)

- **Sprint 1:** alta directa de escuelas (SA, `crearEscuelaConAdmin` atómico),
  notificaciones (`prioridad` + deep-links), registro con **auto-login**,
  **`formatearNombre`** (Title Case con partículas/prefijos, punto único de
  verdad vía Zod `.transform`).
- **Sprint 2:** **CRM de leads** (mini-CRM: estados, notas, seguimiento),
  **vista jugador card-first** (`HubHero` + Web Share), **códigos humanos de
  referencia** (`codigoRef`, `ESC-…`/`JUG-…`).
- **Sprint 3:** **cámara con silueta** (`CamaraCaptura`, getUserMedia + overlay
  SVG). La **remoción de fondo** quedó como fase posterior (datos de menores: sin
  API externa).

## 8. Sesión foto/carta (2026-06-24, vía Gemini)

(Origen: `RESUMEN-SESION.md`.) Descarga de carta (fix tainted canvas con
`crossOrigin`); compartir con fallback; **remoción de fondo local** con
`@imgly/background-removal` self-hosteada en `/imgly/` (sin CDN externo, modelo
copiado en postinstall); rotación en el cropper; paginación de "Noticias del
club" (de a 10); transparencia PNG; logout con redirección dinámica.
**Revertido por Habeas Data:** se eliminó un bloque que sugería subir la foto del
menor a `iloveimg.com` (servicio externo) — viola §5.

## 9. Branding + favicon + fixes carta/hydration (2026-06-25)

- **Marca "Academia Elite"** en todo lo visible (título, manifest, login, landing,
  splash, footer) y en metadatos de export `.xlsx`. Antes decía "Fútbol Career
  Mode" (nombre de desarrollo).
- **Favicon** propio: `icon.png` (512) + `apple-icon.png` (180) + `favicon.ico`
  (multi-tamaño), optimizados; el viejo `favicon.ico` tenía precedencia.
- **Carta — descarga:** la foto no salía porque `html-to-image` no rasteriza
  `mask-image` (radial-gradient) en el `<foreignObject>` de Chrome → se quita la
  máscara solo durante la captura. **Compartir** en escritorio cae a descarga.
  Salida **HD** (pixelRatio dinámico ~1080px) y **doble pasada** (la 1ª de
  html-to-image omite imágenes).
- **Hydration:** `suppressHydrationWarning` en los `<form>` (atributos
  `__gcruniqueid` inyectados por extensiones del navegador, no es bug propio).

## 10. Resend — email transaccional + auth por correo (2026-06-26)

(Commit `e6b1842`, rama `feat/seguridad-multitenant`. Passed el code-review del
hook.) Integra **Resend** respetando capas y datos de menores:

- **Infra:** cliente con **modo dev** (sin `RESEND_API_KEY` loguea el correo en
  consola), plantillas con marca, `email.service`. Modelo **`TokenAuth`** (hash
  SHA-256 de un solo uso, expiración, anti-fuerza-bruta) + `User.emailVerificado`.
- **Recuperar contraseña** (`/recuperar` → token → nueva clave), **verificación de
  email** (registro → `/verificar/[token]`, gate **suave** que no bloquea),
  **login con OTP** (`/codigo`, provider `otp`, hash incluye `userId` para no
  colisionar en el `@unique`).
- **Credenciales por link** (set-password) al crear escuela+admin (la clave
  temporal en pantalla queda de respaldo); **código de invitación por correo**
  desde `/escuela/codigos`; **confirmación de lead** al interesado + aviso al
  equipo.
- Anti-enumeración consistente, rate-limit en todos los envíos, AuditLog en
  cambios de contraseña/verificación. 7 tests nuevos (`tokens`). 138 unit.
- **Pendiente operativo:** sin dominio verificado en Resend, el modo prueba
  (`onboarding@resend.dev`) solo entrega al correo dueño de la cuenta. Faltan las
  env vars (`RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_DEV_TO`, `EMAIL_EQUIPO`).

## 11. Sprint 8 — migración a producción (2026-07)

(Origen: `HOJA-DE-RUTA.md`, ya eliminado.) La app dejó de correr sobre SQLite y
disco local — ambos efímeros en serverless — y pasó a infraestructura real:

- **SQLite → Supabase PostgreSQL**: `provider = "postgresql"`, adapter `PrismaPg`,
  runtime por el pooler (transaction mode, `?pgbouncer=true`) y CLI por la
  conexión directa (`DIRECT_URL`). Migraciones regeneradas.
- **Fotos en disco → Supabase Storage** (bucket privado): misma firma pública en
  `src/lib/foto/storage.ts`; las fotos se siguen sirviendo SOLO por
  `/api/archivos/*` con auth, nunca por URL pública.
- **Rate limit distribuido**: Upstash Redis con ventana deslizante, con fallback
  en memoria para dev/E2E.
- **RLS habilitado** en Supabase como segunda capa de aislamiento.
- **CSP** movida a `src/proxy.ts` (emisión única por request) y `cdn.jsdelivr.net`
  removido: el modelo de remoción de fondo es self-hosted.
- **Despliegue en Vercel** desde `main`.

## 12. PLAN-UX-DT — Modos de Sesión y panel Escuela (2026-07)

(Origen: `PLAN-UX-DT.md`, ya eliminado. Los comentarios del código que citan
`PLAN-UX-DT PR-n §x` refieren a este hito.) Reemplaza el evento-como-página por un
**flujo guiado** para el DT en cancha.

- **PR-1 — backend de los modos:** migración (`Asistencia` con justificado /
  llegoTarde / salioAntes / agregadoEnCancha / corrección, `Evento` con
  sesionIniciadaAt / sesionCerradaAt / notaSesion, modelo `ObservacionJugador`),
  `sesion.service.ts` con `eventoDelDt` como barrera única, y tests.
- **PR-2 — quick wins:** confirmación antes de cancelar un evento (notifica
  familias), home "Hoy" del DT accionable, tab bar móvil, KPIs de escuela
  clickeables, fila de Administración con `resumenMembresias`.
- **PR-3 — Modo Sesión + ENTRENAMIENTO:** ruta full-screen, `ListaViva` (un toque
  cicla presente/ausente/justificado, long-press para modificadores), guardado
  optimista con cola y backoff, cronómetro, observaciones con chips, cierre.
- **PR-4 — Modo PARTIDO:** marcador en vivo que alimenta marcador **y** estadística
  individual en la misma operación; deshacer gol; tarjetas; cierre con tabla
  editable por steppers. La notificación a familias sale **una sola vez**, al
  cerrar.
- **PR-5 — exportables + pulido:** exports de **membresías/cobranza, asistencia
  (matriz jugador × fecha), resultados y contactos**, todos con `protegerCelda` y
  auditoría `EXPORT_*`; autocomplete de membresías (C2.2); sidebar agrupado en 3
  secciones (C2.4); matriz de asistencia mes × categoría (C2.5); botonera 1–10 en
  la evaluación, sin valor precargado (B5).

## 13. Ronda de testing en Vercel (2026-07-23)

Diez hallazgos probando en producción. Resueltos:

- **Modo Partido:** un partido creado sin convocatoria dejaba la lista vacía (ahora
  cae al plantel completo); un jugador sumado en cancha se duplicaba al revalidar
  (colisión de `key` + marcas compartidas → dedupe por `jugadorId`); las tarjetas
  ahora se **agregan y se quitan** en vivo, con **dos amarillas = roja**.
- **Notificaciones:** la lista se copiaba a `useState` (se sembraba solo al
  montar), así que ni llegaban las nuevas ni se reflejaba lo leído. Ahora la
  fuente de verdad es el prop del server.
- **Auditoría:** filtros por entidad/acción/actor + paginación.
- **UI:** modal con scroll (el form de fondos desbordaba) e iconos del calendario
  centrados.

## 14. Contactos — teléfono y parentesco (2026-07-24)

Destraba el último export de PR-5, que estaba bloqueado por schema. Migración
`User.telefono` + `Jugador.parentescoAcudiente` (nullable); la familia los carga
desde "Mi cuenta"; export de nómina (jugador, nacimiento, categoría, acudiente,
parentesco, teléfono, email) con auditoría `EXPORT_CONTACTOS`.

## 15. Academia Elite — escuela demo curada (2026-07-24)

Escuela demo **aparte** de "Academia Demo" (que queda reservada para los E2E), con
narrativa: 4 categorías por año, 13 jugadores activos y evaluados cubriendo los
cuatro niveles de carta, membresías en los tres estados, 8 semanas de
entrenamientos con asistencia (tasa distinta por categoría para ejercitar el
semáforo) y partidos jugado/próximo. Credenciales y resumen en
`ACADEMIA-ELITE-DEMO.md`.

## 16. Red de seguridad — CI/CD y error boundaries (2026-07-24)

Con producción ya sirviendo datos reales, faltaba la red:

- **`.github/workflows/ci.yml`**: `typecheck` + `lint` + `test` en cada push/PR a
  `main`. `build` y `e2e` quedan fuera porque necesitan base y secretos.
- **`error.tsx` / `global-error.tsx`**: degradación elegante con la API de Next 16
  (`unstable_retry`, no `reset`). Nunca muestran el mensaje del error: solo el
  `digest`, que cruza con los logs de Vercel.
- **Sentry descartado por ahora:** `@sentry/nextjs` rompe con Next 16 + Turbopack
  (duplica `@opentelemetry/api` → stack overflow) y, sobre todo, es un procesador
  externo nuevo que recibiría PII de menores → requiere pasar por Habeas Data
  (§5) antes de instalarse.

## 17. Ronda `mejoras.pdf` (2026-07-25 → 2026-07-29)

El usuario mandó un PDF con ~25 hallazgos de uso real en producción. Resumen
por tema (commits en `main`, orden cronológico dentro de cada uno):

**Onboarding del jugador**
- Carta Bronce inicial (con datos base) para el jugador sin evaluación aún,
  en vez de un hueco vacío en el hub.
- Modal de bienvenida saltable (una vez por sesión) invitando a configurar
  foto/avatar.

**Fixes puntuales del PDF**
- Remoción de fondo (`@imgly/background-removal`) rota por CSP: causa real
  era que `unsafe-eval` se fija por DOCUMENTO en `/jugador/perfil`, y una
  navegación client-side (`<Link>`) no vuelve a pedir esa cabecera. Se agregó
  un auto-reparador: detecta `eval` bloqueado y fuerza una única recarga.
- Modo oscuro que "se resetea" al recargar: eran 4 hydration mismatches
  distintos (`NoticiasList`, `EvolutionChart`, `ListaAnuncios`,
  `UpcomingList`/`MonthGrid`) por formatear fechas con la zona horaria del
  servidor (UTC) en vez de la del navegador; `MonthGrid` además inicializaba
  estado con `new Date()` directo. El síntoma de "tema oscuro" era un efecto
  secundario de que React descartaba y remontaba el árbol al fallar la
  hidratación.
- Calendario: hoy/pasado/futuro no se distinguían en tema claro (opacidad
  sobre un fondo casi blanco no rinde contraste) — ahora cada estado tiene un
  fondo propio y mutuamente excluyente.
- Navegación "volver": auditoría completa de `dt/`, `jugador/`, `escuela/`,
  `admin/` — 3 pantallas sin ningún link de retorno (`dt/eventos/[id]`,
  `jugador/eventos/[id]`, `admin/escuelas/[id]`), corregidas con el mismo
  patrón `← Volver a X` ya usado en el resto del proyecto.
- Confirmar/rechazar convocatoria: el detalle de evento del jugador no
  dejaba cambiar la respuesta ya dada (`ProximoPartidoTile`/`UpcomingList` sí
  lo permitían) — se extrajo `CambiarRespuesta` a un componente compartido.
- Paginación, contraseñas, tab bar, sheen de carta, cámara, anuncios del DT:
  ronda anterior de fixes de esta misma serie (ver conversación/PRs de
  2026-07-25).

**Apartado Eventos** (rediseño completo)
- Estado unificado del evento (`estadoDeEvento()` en
  `src/lib/eventos/estado.ts`, puro): PROGRAMADO/EN_CURSO/FINALIZADO/CANCELADO,
  derivado de `cancelado`/`periodo`/`sesionCerradaAt`/fechas — antes cada
  consumidor lo inferís por su cuenta.
- Gating real: las estadísticas individuales de un partido ya no se muestran
  hasta EN_CURSO/FINALIZADO (antes bastaba con que existiera la fila, sin
  mirar si el partido había arrancado). Convocatoria y lista siguen visibles
  siempre.
- `editarEventoDt`/`cancelarEventoDt` validan en el servidor que el evento no
  esté ya cerrado/cancelado (antes solo se ocultaba el botón en la UI).
- Listado general de eventos (`/dt/eventos`, `/jugador/eventos`), paginado y
  con filtros de tipo/estado/rango de fechas — antes no existía ninguna
  pantalla de "todos los eventos", solo el calendario mensual.

**Entrenamiento dinámico**
- `crearEventoDt` convoca automáticamente a todo el plantel ACTIVO cuando el
  tipo es ENTRENAMIENTO (antes nunca convocaba a nadie ni notificaba a las
  familias). PARTIDO sigue siendo convocatoria manual.
- Modo Sesión (`obtenerSesionDt`) generaliza `usarConvocatoria` para no
  exigir que sea PARTIDO.
- Observaciones del DT (`ObservacionJugador`, campo `visiblePadre` que ya
  existía sin consumidor) ahora se muestran a la familia en el detalle del
  evento cuando están marcadas como visibles.

**Notificaciones**
- La campana quedaba congelada con lo que había al entrar a la sección
  (`PanelShell` vive en el `layout.tsx` de cada rol, que no se re-ejecuta al
  navegar entre páginas hijas): se agregó refresco por intervalo (60s) y al
  volver a la pestaña.
- Un lead nuevo no generaba ningún aviso interno para el súper admin — solo
  el correo (que además llegaba redirigido por `EMAIL_DEV_TO`). Se agregó
  notificación in-app (`NUEVO_LEAD`, prioridad alta) a todos los SUPER_ADMIN.
- Cron diario (`/api/cron/limpiar-notificaciones`, mismo patrón que
  `men-diario`) que borra notificaciones leídas con más de 7 días.
- Diagnóstico de correo confirmado con el usuario en producción:
  `enviarAvisoLeadEquipo` se omitía en silencio sin `EMAIL_EQUIPO`; al
  agregarla en Vercel + redeploy, el correo "Nuevo lead" empezó a llegar.
  Pendiente del lado del usuario: verificar dominio propio en Resend y sacar
  `EMAIL_DEV_TO` de producción para que cada correo llegue a su destinatario
  real (hoy todo se redirige a una sola casilla).

**Simulador de carta**
- El marco Héroe no se veía en el simulador salvo eligiendo el fondo
  "Leyenda" (mismo comportamiento que un jugador real, documentado en
  `PlayerCard.tsx`) — a pedido del usuario, en el simulador (no en jugadores
  reales) el marco Héroe ahora se ve automático al cruzar el umbral, porque
  el propósito de la herramienta es previsualizar cada nivel.
- Personalización completa agregada: nombre/apellido/dorsal editables +
  editor de avatar granular (se extrajo `AvatarPicker` de `AvatarEditor` para
  reutilizarlo sin duplicar el selector de peinado/ojos/cejas/boca/ropa/colores).

**Endurecimiento de validación (seguridad)**
- Dorsal: tope subido de 99 a 100, con clamp defensivo en el simulador
  (los atributos `min`/`max` de un `<input>` no bloquean valores pegados).
- `textoSeguro()` (ya existía, sanitiza HTML/scripts + límites de longitud)
  se aplicó a los campos de texto libre que seguían con `z.string()` plano:
  mensajes/anuncios (el mayor riesgo real — texto que se renderiza a otro
  usuario), eventos, catálogo de fondos/logros, escuela/categoría/sede/cancha,
  observaciones de evaluación, motivos de bloqueo/soporte (este último sin
  ningún límite de longitud antes).
- `publicarAnuncioAction` pasó de `Promise<void>` (cualquier error de
  validación caía al `error.tsx` genérico) al contrato `ActionResult` +
  `useActionState`, con el formulario de publicar anuncio extraído a
  `PublicarAnuncioForm` (compartido por DT y escuela).
- Hallazgo de Guardian Angel al revisar ese mismo fix: `publicarAnuncio` no
  validaba que la categoría elegida por un `ESCUELA_ADMIN` perteneciera a su
  propia escuela (el DT sí tenía ese chequeo) — un cruce de tenant real,
  corregido.

---

## 18. Giro a ERP — cobranza (2026-07-31)

Reorientación del producto: **Academia Elite pasa a posicionarse como el ERP de
las escuelas de fútbol**, con la carta gamificada como diferencial y no como
centro. La carta es el anzuelo de la familia; la administración es lo que el
dueño de la escuela compra. El plan anterior ("Modo Sesión de alto valor") tenía
3 de 4 tracks en experiencia DT/jugador; se reordenó poniendo la cobranza
primero. Mercado objetivo confirmado: **Colombia**.

**Diagnóstico que motivó el giro.** El módulo de dinero era `Membresia` con 6
campos y nada más: sin lista de precios, sin fecha/medio/comprobante de pago, y
con las cuotas cargadas **de a una** por formulario — 150 altas manuales por mes
para una escuela de 150 chicos.

**A.0 — Saneamiento del modelo de dinero** (migración `membresia_cobranza`)
- `Membresia.monto`: `Float` → `Decimal(12,2)`. La plata no se guarda en punto
  flotante. Se hizo con 15 filas en producción, cuando el cast era trivial.
- Campos nuevos: `pagadaEn`, `medioPago` (EFECTIVO/TRANSFERENCIA/NEQUI/
  DAVIPLATA/OTRO), `referenciaPago`, `descuento` (becas, hermanos) y `concepto`.
- El unique pasa de `(escuelaId, jugadorId, periodo)` a incluir `concepto`: una
  escuela cobra matrícula, indumentaria y torneos, no solo la mensualidad. Las
  filas existentes quedaron en `MENSUALIDAD`, así que la tupla ampliada siguió
  siendo única.
- `Decimal` de Prisma **nunca** sale hacia la UI: se convierte en el mapper del
  servicio. La conversión decide la ausencia sobre el valor original, no sobre el
  convertido — un monto de 0 (beca total) es legítimo y `0` es falsy.
- Marcar PAGADA abre un paso para medio + comprobante en vez de aplicarse de una;
  el export de cobranza suma **neto** (monto − descuento), no precio de lista.

**A.1 — Lista de precios** (migración `arancel`)
- Modelo `Arancel`: precio por categoría y concepto, con `vigenteDesde` y baja
  lógica. **Sin unique por (categoría, concepto) a propósito**: varias filas con
  distinta fecha son el historial de precios.
- `src/lib/aranceles.ts` — `resolverArancel` puro y testeado: gana el precio de
  la categoría sobre el general (`categoriaId = null`), y dentro del mismo
  alcance el `vigenteDesde` más reciente **ya vigente** (un aumento con fecha
  futura queda programado y no se aplica hasta entonces).
- Pantalla `/escuela/aranceles`, enlazada desde Membresías.

**A.2 — Generación masiva de la cobranza del mes**
- `generarCuotasDelPeriodo`: emite la cuota de todos los jugadores `ACTIVO` de un
  click. Un solo query de precios y resolución en memoria — no una consulta por
  categoría.
- Usa `createMany({ skipDuplicates })` y **no** un upsert: un upsert pisaría el
  monto y el estado de una cuota ya pagada. El unique hace el filtrado en la
  base, así que no hay ventana de carrera entre "ver qué falta" y "crear".
- Los jugadores sin precio vigente reciben la cuota **sin monto** y se informan
  aparte: preferible a inventar un número o a dejarlos fuera de la cobranza.
- La UI devuelve el detalle real ("137 creadas, 13 ya existían, 2 sin monto"), no
  un "listo" opaco sobre una operación que toca cientos de filas.

**Verificación.** `typecheck`/`lint` limpios, **215 tests** en verde (19 nuevos:
validadores de cobranza y resolución de precios). Smoke de idempotencia contra la
base real dentro de una transacción con `ROLLBACK`: 13 creadas en la primera
corrida, **0 en la segunda**, y una cuota marcada PAGADA sobrevivió a la
regeneración con su estado y su monto intactos.

**Decisiones de producto tomadas en esta ronda** (detalle en `DECISIONES.md`):
countdown de sesión **cortado**; `Jugador.vigenciaHasta` manual **descartado** en
favor de estado de cuenta derivado; Track P (puntos en sesión) bloqueado hasta
resolver la contradicción con la tesis de la carta.

## 19. Sincronización de la documentación (2026-07-31)

La documentación había quedado atrás del código y varios documentos afirmaban
cosas **falsas**. Auditoría y corrección completa, contrastando cada afirmación
contra el repo y la base:

- **`CURVA-DE-DESARROLLO.md`** decía en su encabezado *"Estado: diseño /
  propuesta (**no implementado**)"* y marcaba como "a construir" el crecimiento
  diario y el decaimiento. **La etapa 1 estaba construida y corriendo en
  producción** (`src/lib/curva.ts`, `curva.service.ts`, cron `men-diario`). Se
  reescribió con una tabla de estado real por pieza, los parámetros vigentes, las
  decisiones que quedaron cerradas y las que faltan cerrar para la etapa 2.
- **`HABEAS-DATA.md`** — el peor lugar para una afirmación falsa. Su checklist
  daba por **pendientes** la autorización en el registro, la política publicada y
  **RLS**, las tres ya implementadas (`User.terminosAceptadosEn` + `terminosVersion`,
  `/legal` enlazada desde el footer y el registro, RLS en todas las tablas).
- **`SEGURIDAD.md`** listaba RLS, Upstash y los emails transaccionales como
  "pendiente Fase 2" cuando los tres están en producción desde el Sprint 8;
  seguía diciendo "carga masiva por CSV" (es XLSX desde M.1) y no mencionaba la
  cobranza, el Modo Sesión ni las sesiones de soporte del SUPER_ADMIN.
- **`ESTADO-DEL-PROYECTO.md`** venía del 2026-07-24 con conteos viejos (30
  modelos → **36**, 7 migraciones → **12**, 171 tests → **248**), con el Sprint 8
  como "próximo" estando terminado y con "pagos/facturación" fuera de alcance.
- **`PENDIENTES.md`** listaba como pendientes A.3, A.4 y el `"es-AR"` suelto, ya
  hechos en el hito 18.
- **`MANUAL-DE-USO.md`** describía Membresías como una tabla de estados, sin la
  lista de precios, la generación masiva ni el registro del pago.
- **`README.md`** no reflejaba el posicionamiento como ERP.

**Regla que se estaba incumpliendo** (AGENTS.md §8): la doc se actualiza en la
misma ronda que el código, no cada tanto. Una doc que miente es peor que una que
falta: manda a construir lo que ya existe.

## 20. Evaluación del portero (2026-07-31)

**El problema.** Lo único específico de un arquero en todo el código era **una
fila** de `PESOS_POSICION`. Las cuatro notas técnicas seguían siendo control,
pase, tiro y regate — habilidades de jugador de campo — y ninguna medía blocaje,
achique, juego aéreo ni distribución. Peor: el **DEF** del arquero, su stat de
mayor peso (0.35), se calculaba con
`resistencia Yo-Yo × 0.45 + salto × 0.30 + control × 0.25`.

La app aparentaba evaluar arqueros y en realidad los medía con la vara de un
delantero.

**Qué se hizo** (detalle y porqués en `DECISIONES.md` §58-62):
- `src/lib/medidas-tecnicas.ts` (nuevo): las mismas cuatro columnas de
  `Evaluacion` se reetiquetan según la posición. Para POR: blocaje/atajada,
  distribución/saque, juego aéreo, achique y 1v1. **Sin cambio de schema.**
- `derivaStatsPortero` en `weights.ts`: derivación propia, cada fila suma 1.0. El
  DEF pasa a `blocaje × 0.50 + agilidad × 0.25 + aéreo × 0.25`; el RIT prioriza
  agilidad sobre velocidad; el FIS se mide igual que en campo.
- `compute.ts` elige la derivación con `derivaStatsPorPosicion(norm, posicion)`.
- `EvaluationForm` pide lo que corresponde según la posición del jugador, con el
  título del bloque y las ayudas cambiadas.
- `plantilla-simulador.service.ts` ramifica las fórmulas del Excel con
  `IF($B{fila}="POR", …)`: esa planilla **replica el motor a mano**, y sin
  ramificarla habría mostrado un OVR distinto al real para cada arquero.

**Verificación.** 12 tests nuevos (`tests/unit/portero.test.ts`), incluidos dos
que fijan el defecto y su arreglo: con la fórmula de arquero, subir la resistencia
Yo-Yo **ya no mueve** el DEF, y subir el blocaje sí; con la de campo, el Yo-Yo lo
movía. `typecheck` y `lint` limpios, **260 tests** en verde.

**Nota operativa.** Los **8 arqueros** que ya tenían carta conservan sus números
viejos: las evaluaciones son inmutables y no se hace migración de datos.
Se corrigen solos en la próxima jornada de medición.

---

## 21. Limpieza de riesgo (2026-08-01)

Dos ítems chicos de `PENDIENTES.md`, cerrados juntos por ser mecánicos y de bajo
riesgo.

**`importarJugadores` — la auditoría ya no se salteaba.** Mismo defecto que se
había corregido en `importacion-evaluaciones.service.ts` (hito 20): el `throw`
por exceso de filas estaba **dentro** del loop, así que salía sin pasar por
`registrarAuditoria`. Con hasta 500 jugadores creados antes del corte, quedaba
la escritura más grande sin ninguna entrada de auditoría. Se movió la validación
de `filas.length` antes del loop, mismo patrón ya usado en el hermano.

**Fechas de servidor → `FechaLocal`.** Cinco Server Components seguían formateando
fechas con `toLocaleDateString("es")`/`toLocaleString("es")` en el servidor:
`jugador/page.tsx`, `admin/page.tsx`, `dt/solicitudes/page.tsx`,
`escuela/codigos/page.tsx`, `admin/auditoria/page.tsx`. El SSR corre en UTC
(Vercel) y Colombia es UTC-5, así que una fecha de la tarde se mostraba con el
día siguiente. Se reemplazaron por `<FechaLocal iso={…} formato="…" />`, que
formatea en cliente. Se confirmó primero que los cinco campos ya llegaban como
`string` ISO desde sus DTOs (`.toISOString()` en el servicio) — sin conversión
de tipos, solo el componente de render.

**`importarJugadores` — el mismo acceso ambiental que ya se había cerrado en su
hermano.** Detectado por la revisión al aplicar el fix anterior: `escuelaObjetivo`
tenía `assertTenant`, pero no `assertSoportePuedeEscribir` ni
`assertMotivoSoporte`. Una sesión de soporte en **solo lectura** podía crear
hasta 500 jugadores en el tenant, y el `AuditLog` solo guardaba conteos, nunca
el motivo. Mismo patrón que `importacion-evaluaciones.service.ts` (hito 18):
`motivo` pedido en `ImportarJugadoresDialog` (solo con `escuelaId`, es decir
solo al SA), sanitizado con `textoSeguro({ max: 200 })`, encabezando el `motivo`
del `AuditLog`.

Verificación: `typecheck`/`lint`/`test` limpios, 263 tests en verde (sin tests
nuevos: `importarJugadores` no tiene infraestructura de mocks para Prisma en
este repo, mismo criterio que su hermano; las fechas son reemplazo mecánico de
componente ya probado).

## 22. Badge de deuda por jugador (2026-08-01)

`estadoCuenta` (hito 18) ya alimentaba el agregado del dashboard
(`resumenMembresias`); faltaba verlo al lado de cada jugador en la lista de
gestión.

- `cuotasImpagasDeJugadores(escuelaId, jugadorIds)` (nuevo repo): mismo shape
  que `cuotasImpagas`, pero acotado a los IDs de la página actual (20, no toda
  la escuela) — evita traer el tenant completo para pintar una lista paginada.
- `JugadorGestionDTO` gana `enMora`/`montoVencido`. Se completan **después**
  de mapear las filas (`aDTO` no tiene las cuotas a mano) con una segunda
  consulta agrupada por jugador, mismo patrón de `resumenMembresias`.
- **La deuda solo se calcula para `ESCUELA_ADMIN`.** Se verificó primero que
  ningún servicio de `membresia.service.ts` es accesible para el SUPER_ADMIN,
  ni con sesión de soporte activa (comentario explícito en `resumenMembresias`:
  "el SUPER_ADMIN no tiene acceso ambiental al tenant"). Exponer mora en el
  panel del SA habría cruzado esa frontera ya decidida; para SA, `enMora`
  queda en `false` por defecto y la consulta ni se ejecuta.
- Badge `Debe {monto}` en `JugadoresGestion.tsx`, con `formatearMonto` (ya
  existente en `src/lib/cobranza.ts`).
- Verificado contra la base real (solo lectura): 10 cuotas impagas sobre 13
  jugadores de la escuela demo, mezcla `PENDIENTE`/`VENCIDA`.

**La ficha del DT — resuelto con el usuario, sin monto.** Se preguntó
explícitamente antes de construirlo: el DT ve *que* una familia tiene pagos
pendientes (contexto social), **nunca la cifra**. `jugador.service.ts` no
importa `membresia.service.ts` — llama directo al repositorio
(`cuotasImpagasDeJugadores`) y a la función pura `estadoCuenta`, bajo el
guard de tenant+categoría que la ficha del DT ya tenía
(`categoriasDelDt`). `estaEnMora` pasa `monto: null` a propósito: `enMora`
no depende del monto, así que ni hace falta convertir el `Decimal`.
Detalle de la decisión en `DECISIONES.md` §64-65.

Verificación: `typecheck`/`lint` limpios, 263 tests en verde (sin test nuevo
para la consulta agregada — mismo criterio que `resumenMembresias`, que
tampoco lo tiene; `estadoCuenta`, la función pura que hace el cálculo, ya
está cubierta en `tests/unit/cobranza.test.ts`). `estaEnMora` se corrió con
`tsx` contra la base real con un jugador conocido en mora (`true`) y uno sin
deuda (`false`).

## 23. Ficha administrativa y médica (2026-08-01)

Primer ítem "Grande" del ERP: datos sensibles de salud de menores
(`DECISIONES.md` §66-72, `HABEAS-DATA.md` actualizado en el mismo cambio que
el schema — antes, no después).

**Schema** (13 columnas nuevas en `Jugador`, todas opcionales): `tipoDocumento`,
`numeroDocumento`, `autorizaDatosSalud` + `autorizacionDatosSaludEn`
(consentimiento específico, mismo patrón que `consentimientoFoto`), `eps`,
`rh`, `alergias`, `condicionesMedicas`, `aptoMedicoVence`,
`contactoEmergenciaNombre/Telefono/Parentesco`, `autorizaTraslado`. Migración
aplicada a producción (27 filas en `Jugador`, `ADD COLUMN` puro, sin romper
código desplegado).

**Consentimiento más estricto que el de fotos.** La foto solo gatea su
*exhibición*; los datos de salud gatean también su *guardado* —
`actualizarFichaMedica` descarta `eps`/`rh`/`alergias`/`condicionesMedicas`/
`aptoMedicoVence` si `autorizaDatosSalud` viene en `false`, sin importar lo
que llegue. Verificado contra la base real con una transacción con
`ROLLBACK`: sin consentimiento esos campos quedan `null`; con consentimiento
se guardan y `autorizacionDatosSaludEn` se sella. El contacto de emergencia y
el documento NO son datos de salud — no dependen de este consentimiento.

**Acceso por rol:** `ESCUELA_ADMIN`/`SUPER_ADMIN` ven la ficha completa
(auditada en `AuditLog`, `LEER_FICHA_MEDICA`/`EDITAR_FICHA_MEDICA`); el DT ve
solo contacto de emergencia, autorización de traslado, alergias y apto
médico — nunca documento ni EPS. La vista del DT NO se audita por consulta
(mismo criterio que `enMora`, hito 22): es contexto incidental de una página
que se abre decenas de veces por sesión.

**UI:** modal en `escuela/jugadores` (no página — el proxy asigna un rol fijo
por prefijo de ruta y este componente se comparte con `/admin/escuelas/[id]`
para el SA; una página bajo `/escuela` no habría sido alcanzable para el SA
sin duplicarla). La ficha se trae **on-demand** al abrir el modal
(`obtenerFichaMedicaAction`), no precargada con la lista paginada — evita
auditar 20 lecturas por cada carga de la página. Primer uso en el repo de una
Server Action de **lectura** bajo demanda desde un cliente.

En la ficha del DT, sección "Emergencia" nueva en `dt/jugadores/[id]`, con
badge de apto médico vencido si corresponde.

Verificación: `typecheck`/`lint` limpios, 272 tests en verde (9 nuevos para
el validador). En el commit original no había navegador disponible en el
entorno; se verificó entonces (a) la regla de consentimiento contra la base
real con rollback, y (b) que las páginas `/escuela/jugadores` y
`/dt/jugadores/[id]` renderizan sin error del lado del servidor con sesión
real. Con `chrome-devtools` MCP agregado después, se probó el flujo completo
de punta a punta contra la escuela demo: login `escuela@demo.app`, botón
"Ficha" abre el modal con fetch on-demand, el checkbox de autorización
habilita/deshabilita EPS/RH/apto médico/alergias/condiciones en vivo, guardar
persiste y se confirma reabriendo la ficha, cero errores de consola. Datos
del jugador de prueba restaurados a su estado original al terminar.

## 24. KPI de aptos médicos vencidos + export de contactos de emergencia (2026-08-04)

Los dos ítems chicos que quedaron colgando del hito 23.

**KPI.** `contarAptosMedicosVencidos` (repositorio, nuevo): cuenta jugadores
`ACTIVO` con `autorizaDatosSalud: true` y `aptoMedicoVence` en el pasado — el
consentimiento vigente es parte de la condición, no solo el vencimiento, para
no contar fichas que nunca se autorizaron a guardar la fecha. Servicio
`contarAptosMedicosVencidosEscuela` en `gestion-jugadores.service.ts`: conteo
agregado, no expone fichas individuales, mismo criterio que `enMora` (hito
22) — no se audita por consulta. Tile nuevo en la sección "Administración"
del dashboard de escuela, sin `href`: hoy `/escuela/jugadores` no tiene un
filtro por vencimiento de apto médico, así que no hay a dónde navegar
todavía (quedaría para cuando se necesite).

**Export.** `export-contactos.service.ts` suma tres columnas (contacto de
emergencia, parentesco, teléfono) leyendo directo de `listarJugadoresGestion`,
que ya trae esos campos por `include`. Sin lógica de consentimiento nueva: el
contacto de emergencia no es dato de salud (DECISIONES.md §67), así que no
depende de `autorizaDatosSalud`.

Verificación: `typecheck`/`lint`/`test` limpios (272 tests, sin casos nuevos —
son un conteo Prisma envuelto en guards y tres columnas de export, sin lógica
propia que amerite un test unitario). Sin smoke manual en browser para este
incremento puntual.

## 25. Localización a Colombia: voseo → tuteo neutro (2026-08-04)

El estimado viejo de "~18 archivos" con voseo rioplatense se auditó de
nuevo desde cero (el plan original ya no existe en el repo, por convención
de este doc) y resultó en **27 archivos** genuinos: 26 de copy de
UI/acciones/servicios + `src/lib/email/plantillas.ts` aparte. Reemplazo
contextual (no mecánico): "tenés/podés/vos/guardá" → "tienes/puedes/tú/
guarda", con atención a la acentuación en formas con enclítico
("avisanos" → "avísanos", "ignoralo" → "ignóralo", no solo cambiar la
desinencia). `plantillas.ts` se revisó con más cuidado por ser email
transaccional (un error ahí no se corrige con un redeploy): 7 funciones
corregidas en sus tres variantes (subject/html/text); `confirmacionLead` y
`avisoLeadEquipo` ya estaban en tuteo neutro, no se tocaron.

De paso, el mismo barrido encontró 3 violaciones de la regla `FechaLocal`
(AGENTS.md §6) sin relación con el voseo: `ThreadView.tsx` formateaba con
`toLocaleString` (con hora) directo en un Server Component — bug real de
desfase horario UTC-5/hydration, no solo de tono. `ThreadList.tsx` y
`ObjetivosList.tsx` mismo patrón con `toLocaleDateString` (solo fecha,
menor severidad). Los tres migrados a `<FechaLocal>`; el dato de origen ya
era string ISO en los tres DTOs, sin conversión adicional.

Se confirmó además que el `"es-AR"` suelto que el plan viejo señalaba como
pendiente **ya se había corregido** en una sesión anterior (queda solo un
comentario en `escuela/page.tsx` documentando el fix).

Verificación: `typecheck`/`lint`/`test` limpios (272 tests). Sin smoke en
browser para este lote — es texto más un fix de formateo ya cubierto por el
patrón `FechaLocal` existente.

## 26. Caja / egresos (2026-08-04)

Cierra el módulo de dinero: hasta acá solo se modelaba lo que entra
(`Membresia`, Track A). Modelo nuevo `Egreso` (tabla propia con relación
Prisma a `Escuela`, a diferencia de `Membresia` que filtra a mano): `monto`
**obligatorio** (un egreso sin monto no es un gasto, al revés de la cuota que
puede crearse sin precio resuelto), `fecha` del gasto separada de `createdAt`
(cuándo se cargó el registro) para que la caja del período ubique el gasto en
su fecha real aunque se cargue tarde. Concepto cerrado: `CANCHA`, `ARBITRO`,
`INDUMENTARIA`, `TRANSPORTE`, `MANTENIMIENTO`, `SUELDOS`, `OTRO` — decisión de
producto validada con el usuario antes de escribir código. Sin edición de
campos (solo crear/eliminar, igual que `Membresia`) y **sin acceso de
`SUPER_ADMIN`**: es una herramienta interna de la escuela, mismo alcance que
`membresia.service.ts` completo, así que no hereda la inconsistencia del
patrón de motivo de soporte (`DECISIONES.md` §72) — no hay SA en la ecuación.

**Caja neta**: `sumaIngresosDelPeriodo` (nueva, en `membresia.repository.ts`)
suma `monto − descuento` de cuotas `PAGADA` por **`pagadaEn`**, no por
`periodo` — son conceptos distintos: `periodo` es el mes que la cuota
factura, `pagadaEn` es cuándo entró la plata de verdad, y una caja de flujo
real tiene que mirar lo segundo. `resumenCaja` en `egreso.service.ts` combina
esa suma con `sumaEgresosDelPeriodo` del mismo rango. Dos KPIs nuevos en el
dashboard de escuela: "Egresos del mes" y "Caja neta del mes" (con alerta si
da negativo).

**Hallazgo corregido en la misma sesión, más tarde ese día**: al verificar
`sumaIngresosDelPeriodo` contra la base real, las membresías `PAGADA` de la
escuela demo curada tenían `pagadaEn: null` — el seed
(`prisma/seed-academia-elite.ts`) las crea directo por Prisma sin pasar por
`cambiarEstadoMembresiaEscuela`, así que nunca sellaba esa fecha. Efecto:
"Caja neta del mes" daba siempre $0 de ingresos en la demo. Dos partes del
arreglo:

1. **Script fuente**: el `map`/`push` que arma las `Membresia` del seed ahora
   sella `pagadaEn` (acotado a `[inicioDeMes, ahora]`, nunca en el futuro) y
   `medioPago` cuando `estado === "PAGADA"`; las `VENCIDA` quedan explícitas
   en `null`/`null`. Corrige cualquier `db:reset` futuro.
2. **Datos ya en producción**: `npm run db:seed` **borra toda la base**
   (`seed.ts` §"Idempotente: limpia y recrea... solo entorno local") — correrlo
   contra producción habría sido destructivo. En su lugar, un script puntual
   (`npx tsx`, no commiteado) hizo `update` fila por fila **solo** sobre las 5
   `Membresia` `PAGADA` de `elite-escuela` con `pagadaEn: null` (encontradas
   primero en modo lectura, sin tocar nada), replicando la misma lógica de
   fecha del seed corregido. Verificado después: `sumaIngresosDelPeriodo` pasó
   de `0` a `225000` para el período actual.

Implementación delegada a un sub-agente con el plan aprobado como instrucción
exacta (patrón ya usado en este mismo día para ficha médica y tuteo neutro);
revisión de diff, migración a producción y smoke test contra la base real con
`ROLLBACK` hechos directamente, sin delegar, por tratarse de una migración de
schema y datos de dinero. Verificación: `typecheck`/`lint`/`test` limpios (281
tests, 9 nuevos). Migración `20260804120000_egreso` aplicada a producción
(`CREATE TABLE` puro, sin tocar tablas existentes). Smoke test con
transacción y `ROLLBACK`: confirmó que `sumaEgresosDelPeriodo` acota
correctamente por mes (dos egresos en meses distintos, la suma del período
solo cuenta el que corresponde), sin dejar datos de prueba persistidos.

## 27. Guardián de tenant: cobertura de `create`/`createMany` y `tx.` (2026-08-04)

Primer ítem del paquete "Riesgo de plataforma". El test guardián
(`tests/unit/aislamiento-tenant.test.ts`) solo cubría métodos con `where`
(`find*`, `update*`, `delete*`, `count`, `aggregate`, `groupBy`, `upsert`) y
solo llamadas `db.`, nunca `tx.` — dentro de un `db.$transaction(async (tx)
=> ...)` cualquier query quedaba invisible para el guardián, sin importar el
método.

Antes de tocar el test se auditaron a mano los ~30 `create`/`createMany` de
`src/repositories/` contra el schema: de los modelos-tenant (con
`escuelaId`), todos menos uno ya pasaban `escuelaId` explícito en el bloque
`data`. La única excepción real: `crearProgresoSemana`
(`progreso.repository.ts`) recibía `data: CrearProgresoInput` completo y lo
pasaba opaco (`create({ data })`) — type-safe (la interfaz exige
`escuelaId`), pero invisible para un chequeo estático de texto. Se
desestructuró `escuelaId` explícito en la firma, mismo patrón ya usado en
el resto de los repos (`categoria`, `codigo`, `arancel`, `evento`,
`objetivo`, `egreso`, `jugador`).

Dos hallazgos que **no** eran huecos reales, a pesar de estar mencionados en
el ítem original de `PENDIENTES.md`: `notificacion` y `jugadorConvocado` no
tienen columna `escuelaId` en el schema (se acotan por relación —
`userId`/`eventoId`), así que nunca estuvieron dentro del alcance de este
guardián en particular; no había nada que arreglar ahí.

Implementación: `METODOS` suma `create|createMany`; una función nueva
`tenantEnData` (análoga a `tenantFiltrado` pero mirando `data:` en vez de
`where:`, porque Prisma no acepta `where` en un create) decide si el bloque
de escritura es seguro; el regex de detección pasa de `db\.` a
`(?:db|tx)\.`. Se auditaron a mano los `tx.` ya existentes en transacciones
(`evento.repository.ts`, `registro.repository.ts`, `escuela.repository.ts`)
para confirmar que ya estaban bien filtrados o anotados — cero sorpresas al
correr el test extendido.

Verificación: además de `typecheck`/`lint`/`test` (281 tests), se probó el
guardián con un caso negativo deliberado (un archivo temporal
`scratch-negativo.repository.ts` con un `create` sin `escuelaId`) para
confirmar que SÍ lo atrapa, con archivo y línea exactos en el mensaje de
falla — no alcanza con que la suite quede en verde, hay que ver al guardián
fallar antes de confiar en que funciona. Archivo de prueba borrado después.

## 28. Planilla del simulador: layout derivado (2026-08-04)

Segundo y último ítem de código puro del paquete "Riesgo de plataforma"
(el resto — Auth, backups, observabilidad, CI — quedó diferido a producción
100%, `DECISIONES.md` §74). `plantilla-simulador.service.ts` escribía la
hoja "Parametros" del Excel con `GRUPOS.forEach`/`POSICIONES.forEach`, pero
las fórmulas de la hoja "Jugadores" apuntaban a rangos **literales**
(`Parametros!$A$2:$A$6`, `$A$10:$A$13`, escalares en `$B$16..$B$19`). Sumar
un `GrupoEdad` o una `Posicion` nueva compilaba igual y la planilla generada
quedaba mal en silencio — mismo modo de falla que ya se había cerrado para
`COLUMNA_MEDIDA` en el mismo archivo.

Fix: el layout completo (dónde empieza cada bloque — grupos, título de
posiciones, cabecera, posiciones, escalares) se extrajo a un módulo nuevo,
puro y sin Prisma: `src/lib/plantilla-simulador-layout.ts` (mismo principio
que `stats-engine`/`cobranza.ts` — testeable sin `db`). Cada bloque se
calcula 2 filas después de que termina el anterior (fila en blanco +
encabezado); con los arrays de hoy (5 grupos, 4 posiciones) da exactamente
el layout de siempre (grupos 2-6, posiciones 10-13, escalares 16-19) — cero
cambio de comportamiento, solo deja de estar hardcodeado.

Se intentó primero un test que importaba directo del servicio, y falló: el
servicio importa (transitivamente) `@/lib/db`, que instancia el cliente
Prisma en el import y explota sin `DATABASE_URL` en el entorno de test. Es
la razón real por la que el layout se separó a `src/lib/` en vez de solo
exportar las constantes desde el servicio — no es una preferencia de
organización, es lo que lo hace testeable sin base de datos.

Verificación: `tests/unit/plantilla-simulador.test.ts` (4 tests nuevos)
fija tanto la relación derivada (ancho de rango = longitud del array, cada
bloque a +2 filas del anterior) como el layout numérico concreto de hoy —
si alguien rompe cualquiera de las dos cosas, falla acá y no en un Excel
generado en silencio. `typecheck`/`lint`/`test` limpios (285 tests). Sin
smoke de generación real del `.xlsx` (requiere una sesión SUPER_ADMIN
autenticada contra la base real) — se confirmó por lectura cuidadosa que
cada referencia migró a la constante derivada correspondiente.

## 29. Aranceles: cerrar el ciclo de precios (2026-08-04)

Cuatro gaps reportados en uso real y verificados contra el código antes de
tocar nada (`arancel.repository.ts`, `arancel.service.ts`,
`validators/arancel.ts`, `ArancelesPanel.tsx`).

**Editar.** `actualizarArancel` nueva en el repo (`updateMany` acotado por
`escuelaId`, mismo patrón que `desactivarArancel`); `editarArancelEscuela`
en el service (valida la categoría del tenant, igual que crear; audita
`"ARANCEL_EDITAR"`); `EditarArancelModal.tsx` nuevo, mismo patrón
Modal+form+`useActionState` que `FichaMedicaModal`/`JugadorBloqueoModal` —
a diferencia de la ficha médica, acá no hace falta fetch on-demand: el
`ArancelDTO` de la fila ya trae todo, no es un dato sensible.

**Duplicados con aviso, no bloqueo ciego.** A propósito el modelo `Arancel`
sigue sin `@@unique` por (categoría, concepto) — varias filas con distinto
`vigenteDesde` son historial de precios, un unique lo rompería. La detección
del duplicado quedó del lado del **cliente**: `ArancelesPanel.tsx` ya tiene
la lista completa de aranceles como prop, así que antes de enviar el alta
busca localmente si hay uno activo con la misma categoría+concepto y, si lo
hay, `window.confirm(...)` con el monto y la fecha del que se va a reemplazar
— si cancela, no se envía nada. Si confirma, viaja un `reemplazarId` oculto
en el `FormData`. El servicio, al recibir `reemplazarId`, abre una
transacción (`db.$transaction`, `tx.arancel.updateMany` + `tx.arancel.create`
directo desde el service — patrón ya existente en `entrenador.service.ts`,
no una desviación nueva) que desactiva el viejo y crea el nuevo, auditando
las dos acciones por separado.

**Descripción libre**, sobre todo para el concepto `OTRO`: columna nueva
(`descripcion String?`, migración `20260804130000_arancel_descripcion`, pura
`ALTER TABLE`, sin bloque RLS — no crea tabla, `Arancel` ya la tiene) con
`textoSeguro()` en el validador.

**Navegación**: "Precios" sumado al `NAV` de `src/app/escuela/layout.tsx`
(ícono `Tag` nuevo en `Sidebar.tsx`), resolviendo el reclamo de "no hay forma
de volver" — la ruta ahora vive en el sidebar como cualquier otra.

**Hallazgo colateral, no corregido acá** (anotado en `PENDIENTES.md`): el
guardián de tenant extendido en el hito 27 solo escanea
`src/repositories/*.repository.ts`. El `db.$transaction` de
`arancel.service.ts` (igual que el ya existente en `entrenador.service.ts`)
queda fuera de ese barrido — hoy está bien escrito, pero el guardián no lo
vería si algún día no lo estuviera.

Implementación delegada a un sub-agente con el plan ya diseñado como
instrucción exacta; ese mismo sub-agente hizo una segunda pasada de
revisión propia antes de entregar. Revisión de diff, migración a producción
y smoke test contra la base real con `ROLLBACK` (probó el flujo completo de
reemplazo: crear, desactivar+crear en transacción, confirmar que el viejo
queda inactivo y la columna `descripcion` persiste) hechos directamente, sin
delegar. Se sumaron 4 tests a `tests/unit/aranceles.test.ts` (descripción
sanitizada, `editarArancelSchema` exige `id`) — el sub-agente no los había
escrito. `typecheck`/`lint`/`test` limpios (289 tests).

## 30. Membresías operativas (2026-08-04)

Tres gaps reportados en uso real, sobre las cobranzas acumulándose:
paginación, filtro por período/jugador, export desconectado del filtro.

**El problema de fondo, no solo "agregar paginación".** El `estado` que ve
el usuario es DERIVADO (`estadoEfectivo` en `cobranza.ts`): una cuota
`PENDIENTE` cuyo período ya cerró se muestra como "Vencida" sin que nadie la
haya marcado (A.3). Un `where: { estado: "VENCIDA" }` literal en la base
habría mostrado de menos justo el filtro que la escuela usa para cobrar —
una regresión real, no solo un detalle. Se resolvió con una función pura
nueva, `condicionEstadoEfectivo(estado, periodoActual)` en `cobranza.ts`,
que traduce el estado derivado a la condición real equivalente (`PAGADA`
directo; `VENCIDA` = guardada `VENCIDA` **o** `PENDIENTE` con período
cerrado; `PENDIENTE` = guardada `PENDIENTE` con período todavía abierto).
Testeada con un verificador cruzado: para una tabla de filas de prueba,
filtrar "a mano" por la condición tiene que dar exactamente el mismo
subconjunto que filtrar llamando a `estadoEfectivo` fila por fila — si las
dos lógicas alguna vez divergen, el test lo detecta.

**Repositorio**: `listarMembresias`/`contarMembresias` arman el `where` como
un `AND` explícito (`condicionesMembresia`, helper compartido), no un spread
de objetos — un spread habría dejado que el `periodo: { lt: ... }` de
`condicionEstadoEfectivo("VENCIDA", ...)` pisara un filtro de `periodo`
exacto si el usuario combina ambos al mismo tiempo (período + pestaña
Vencida). Mismo shape que `PaginatedJugadoresDTO`/`Paginacion` ya
existentes — reusado tal cual, no se inventó un componente de paginación
nuevo.

**Contadores de las pestañas** (`contarMembresiasPorPestana`, nueva):
4 counts en paralelo (Todas/Pendiente/Pagada/Vencida), independientes de
cuál pestaña está activa, respetando el período/jugador filtrado — ya no se
calculan filtrando en memoria un array que ahora es solo una página parcial.

**Filtro de jugador** (`FiltroJugadorMembresias.tsx`, nuevo): mismo patrón
de búsqueda-mientras-escribís que `ComboboxJugador`, pero navega
(`router.push`) en vez de setear un campo de formulario — reusa la lista de
jugadores que la página ya cargaba para el combobox de alta, sin fetch
nuevo. Cambiar cualquier filtro (pestaña, período, jugador) resetea `page`
a 1; las pestañas de estado preservan período/jugador activos.

**Export**: el link de "Descargar cobranza" arma su querystring con
`estado`/`periodo` activos (el backend ya los soportaba, solo faltaba
conectar la UI). `jugadorId` queda fuera del export a propósito — el
backend no lo soporta y no era parte del alcance de este paquete.

Implementación delegada a un sub-agente con el plan (incluida la traducción
`condicionEstadoEfectivo`) como instrucción exacta. Revisión de diff propia,
más un chequeo de solo lectura contra la base real (`elite-escuela`): los 3
contadores de estado suman exacto el total (68 = 52+6+10), y `take` limita
la paginación correctamente. Sin mutaciones, no hizo falta `ROLLBACK`.
`typecheck`/`lint`/`test` limpios (293 tests, 4 nuevos para
`condicionEstadoEfectivo`).

## 31. Bloqueo por mora: acción directa y masiva (2026-08-04)

El usuario lo marcó explícitamente como "corrección grande" al usar la app.
Hasta acá el bloqueo por falta de pago (`bloqueo.service.ts`) funcionaba
de a un jugador por vez, alcanzable solo desde su ficha — nada conectaba
la lista de cuotas vencidas ni el dashboard con la acción de bloquear.

**Atajo directo** (decisión tomada con el usuario entre dos opciones: se
eligió la de menor superficie de código, no el modal embebido). Cada fila
`VENCIDA` de `MembresiasPanel.tsx` suma un link "Bloquear" hacia
`/escuela/jugadores?jugadorId=<id>` — la lista de Jugadores queda filtrada
a ese único jugador, donde el botón de bloqueo (que ya abre
`JugadorBloqueoModal` con el `JugadorGestionDTO` completo) funciona sin
tocarlo. Requirió sumar `id?` a los filtros de
`listarJugadoresGestion`/`contarJugadoresGestion` (repo y servicio) — un
filtro más del mismo tipo que `categoriaId`, no una feature nueva.

**Vista "Morosos"** (`/escuela/morosos`, nueva): `listarMorosos(ctx)`
**no reimplementa** el cruce cuotas↔jugador — llama a
`listarJugadoresGestion(ctx, { estado: "ACTIVO", limit: 5000 })` (el mismo
que ya calcula `enMora`/`montoVencido` para toda la app) y filtra el
resultado a `enMora === true`. Evita que la definición de "estar en mora"
viva en dos lugares que puedan divergir. `MorososPanel.tsx` calca el
patrón de selección de `ProgresoMasivo.tsx` (único precedente de
lista-con-checkboxes-y-acción-en-lote del repo): `Set<string>` de ids,
"marcar todos visibles", un solo `FormData` con los ids serializados. Los
jugadores ya bloqueados se siguen mostrando (badge "Ya bloqueado") pero
quedan fuera de "marcar todos" — bloquear de nuevo no tiene efecto y solo
confunde si aparece seleccionable.

**Bloqueo en lote sin auditoría agregada.** Nueva
`bloquearAccesoJugadores` en `bloqueo.service.ts` reusa
`bloquearAccesoJugador` en un loop **secuencial** (no `Promise.all`): un
jugador sin cuenta de familia vinculada no aborta el lote entero, se
reporta aparte en `fallidos` (usa `instanceof DomainError` para distinguir
un fallo de validación esperado de uno inesperado). Cada bloqueo sigue
auditando individualmente — se descartó a propósito el patrón de
auditoría agregada de `generarCuotasDelPeriodo`: bloquear el acceso de una
familia es una acción sensible por jugador, no un registro administrativo
barato, y tiene que quedar trazable uno por uno.

**Hallazgo colateral, no corregido acá** (anotado en `PENDIENTES.md`): el
KPI "Familias bloqueadas" del dashboard enlaza a
`/escuela/jugadores?bloqueado=1`, pero ese filtro nunca estuvo
implementado — preexistente, no introducido por este paquete. Sumarlo no
es trivial como el filtro `id` (bloqueado vive en `padre`/`cuentaUser`, no
en `Jugador`, y colisiona con el `OR` de búsqueda por texto ya existente).

Implementación delegada a un sub-agente con el plan (aprobado tras resolver
con el usuario la disyuntiva del atajo directo) como instrucción exacta.
Revisión de diff propia, más un chequeo de solo lectura contra la base real
(`elite-escuela`): `listarMorosos` da 8 jugadores ACTIVO en mora, igual que
el cálculo de `jugadoresEnMora` que ya usa el dashboard. Sin schema nuevo,
sin migración. `typecheck`/`lint`/`test` limpios (293 tests, sin casos
nuevos — es wiring y un loop sobre una función ya auditada/testeada por
otros caminos).

## 32. Eventos: día programado, duración, sin "minutos jugados" (2026-08-05)

Pedido puntual del usuario para validar en producción vía push. Tres
cambios relacionados sobre el mismo flujo (entrenamiento y partido),
investigados a fondo antes de tocar código (dos agentes de exploración en
paralelo: schema/creación/Modo Sesión por un lado, `minutos` por otro).

**Aviso al iniciar sesión un día distinto al programado.** Antes,
`ModoSesion.tsx` arrancaba el cronómetro solo, en un `useEffect`, sin mirar
si `evento.inicio` era de hoy. Ahora compara el día de `evento.inicio`
contra "hoy" en hora LOCAL del navegador (mismo criterio que `FechaLocal`
— nunca en el servidor, que en Vercel corre en UTC) y, si no coincide y la
sesión todavía no arrancó, muestra `AjustarFechaEventoModal` en vez de
arrancar en silencio. "Ajustar y arrancar" reprograma el evento al momento
real (`reprogramarEventoAAhora`, preserva la duración original) y recién
ahí inicia; "Cancelar" no toca nada. Sin guard de fecha en el servidor a
propósito: no es control de acceso, es calidad de dato, y ya se resolvió en
el cliente.

**Duración en vez de hora fin, y un bug de zona horaria corregido de paso.**
`CrearEventoDialog`/`EditarEventoDialog` pasan de dos `datetime-local`
(inicio/fin) a fecha + hora/minuto de inicio (franjas de 15') + duración en
horas/minutos (franjas de 15', mínimo 15'). Hallazgo no pedido pero
directamente relacionado, corregido en el mismo cambio: el código viejo
mandaba el string crudo del `datetime-local` sin zona horaria, y
`z.coerce.date()` en el servidor (UTC en Vercel) lo reinterpretaba mal —
una hora tipeada en Colombia podía guardarse corrida. Ahora el cliente arma
el `Date` con el constructor de componentes locales
(`new Date(año, mes-1, día, hora, minuto)`) y manda `.toISOString()`; las
actions/servicios/repos de evento no cambiaron, siguen recibiendo
`inicio`/`fin` como siempre. El refine `mismoDía()` de
`eventoSchema`/`editarEventoSchema` se sacó (quedó obsoleto bajo el modelo
de duración, y además tenía el mismo bug de zona horaria); se sumó en su
lugar un tope de 8 horas de duración del lado del servidor — hallazgo de
una revisión fresca del propio sub-agente que implementó el cambio: sin
`mismoDía()`, que antes limitaba la duración a <24h como efecto colateral,
un POST directo a la Server Action habría quedado sin techo real.

**"Minutos jugados" sale de toda la app — la columna de la base se
conserva.** Decisión de producto: el dato generaba más ruido que valor
(percepción del padre de "juega poco/mucho" sin base confiable); solo la
asistencia debe sumar. Se sacó de captura (`CierreSesion.tsx`, tabla del
detalle del evento), parseo, DTOs, pantallas (hub del jugador, detalle de
evento) y export — **sin migración de schema**: `EstadisticaPartido.minutos`
sigue en `prisma/schema.prisma` con su `@default(0)`, con un comentario
explicando que es intencional (decisión ya tomada con el usuario: hay
partidos reales con minutos cargados y ese dato no se pierde). Detalle
completo en `DECISIONES.md` §75-78.

**Hallazgo colateral, corregido porque bloqueaba la validación:** al correr
`npm run test:e2e` para probar el cambio, el `global-setup` ni siquiera
llegaba a levantar el server — `prisma/seed.ts` fallaba en `limpiar()` por
una FK violation de `Arancel`/`Egreso` contra `Escuela` (esas dos tablas,
sumadas en los hitos 26 y 29, nunca se agregaron al orden de borrado del
seed). Corregido sumando `arancel.deleteMany()`/`egreso.deleteMany()` antes
de `escuela.deleteMany()`. No es un bug de producción — el seed principal
no se corre ahí — pero sin este fix ningún e2e podía correr desde hoy.

**Verificación**: `typecheck`/`lint`/`test` limpios (293 tests, sin
regresión). `npm run test:e2e`: 8/10 specs en verde, incluidos los dos que
ejercitan directo el cambio de hoy (`05-sesion-entrenamiento`,
`06-sesion-partido`). Los dos specs que fallan (`02-flujo-carta`, el cierre
de `03-semana-operativa`) se confirmó con `git log` que tocan código sin
commits de hoy — no son causados por este hito, quedaron anotados en
`PENDIENTES.md` sin investigarlos más a fondo (fuera de alcance de este
pedido). Los specs `03`, `05` y `06` se reescribieron para interactuar con
los selects nuevos en vez de los `datetime-local` viejos (`tests/e2e/helpers.ts`
ganó `eventoFuturo()` en reemplazo de `futuroInput()`); se sumó
`aria-label` a los inputs de fecha y duración que no lo tenían, tanto para
que los tests los pudieran ubicar como por accesibilidad.

Implementación delegada a un sub-agente con el plan (investigado con dos
Explore en paralelo) como instrucción exacta; ese mismo sub-agente hizo una
segunda pasada de revisión propia y encontró los dos temas reales que no
había resuelto (specs e2e rotos, tope de duración sin techo) — corregidos
directamente en la revisión final antes de commitear, junto con el fix del
seed que apareció al intentar correr e2e.

## 33. Fix de 2 specs e2e rotos, sin relación con el hito 32 (2026-08-05)

Los dos specs que el hito 32 dejó anotados en `PENDIENTES.md` sin
investigar (ya confirmado ahí, vía `git log`, que no los causó ese hito).
Un agente de exploración diagnosticó la causa raíz exacta de cada uno antes
de tocar nada; los dos resultaron ser bugs del test, no de la app.

**`02-flujo-carta.spec.ts`**: el form de registro ganó un campo
`confirmacion` (repetir contraseña) en un hito anterior a este
(`CamposPassword.tsx`, `required minLength={8}`); el test solo llenaba
`password`, así que el navegador bloqueaba el submit por validación HTML5
nativa antes de que la Server Action corriera — de ahí que la URL nunca
saliera de `/registro/<código>`. El auto-login en sí (`signIn` server-side
+ `router.push` a `/jugador`) funciona correctamente. Fix: el test llena
también `input[name="confirmacion"]`.

**`03-semana-operativa.spec.ts`**: al convocar jugadores (paso 1 del test),
`evento.service.ts` dispara una notificación de prioridad alta a los
padres. `AvisoImportante.tsx` (montado en `PanelShell.tsx`, para todo panel
autenticado) muestra un modal full-screen ante cualquier notificación no
leída de prioridad alta/crítica — comportamiento intencional ("interrumpe
a propósito"), agregado en un hito posterior a la creación de este spec.
El overlay tapaba el botón "Confirmar" real. Fix: el test cierra el modal
(botón "Aceptar") antes de confirmar la asistencia.

**Verificación**: `typecheck`/`lint` limpios. `npm run test:e2e` completo:
10/10 specs en verde (antes 8/10).

Investigación delegada a un agente Explore (solo lectura); fix de los dos
specs y verificación hechos directamente.

## 34. Motivo de soporte: se mantienen los dos patrones (2026-08-05)

Cierra la pregunta abierta en `DECISIONES.md` §72. Decisión del usuario: un
import masivo (200 filas) es una acción bien distinta a editar un campo, y
amerita un motivo propio registrado aparte en el `AuditLog` — no el motivo
genérico de la sesión de soporte. `importarJugadores`/`importarEvaluaciones`
siguen pidiendo su propio motivo por import; `editarJugador`,
`actualizarFichaMedica` y el resto de las ediciones puntuales del SA siguen
reusando `ctx.soporte?.motivo`. Sin cambio de código — decisión documentada
en `DECISIONES.md` §79, paquete sacado de `PENDIENTES.md`.

## 35. Guardián de tenant: cobertura de `services` (2026-08-05)

Hallazgo del hito 29 (Aranceles), anotado entonces en `PENDIENTES.md`:
`tests/unit/aislamiento-tenant.test.ts` solo escaneaba
`src/repositories/*.repository.ts`, pero algunos services
(`entrenador.service.ts`, `arancel.service.ts`) abren
`db.$transaction(async (tx) => ...)` directo desde el service, sin pasar
por un repositorio — quedaban fuera del barrido. Se generalizó el test
para recorrer también `src/services/*.service.ts` (mismo mecanismo, un
segundo directorio en vez de uno hardcodeado).

Al extenderlo apareció un caso real, no antes visible:
`evaluacion.service.ts:174` — `tx.logroJugador.updateMany({ where: { id:
{ in: consumidos } } })` sin `escuelaId` explícito. Investigado: `consumidos`
son ids que vienen de `bonusPendientes(jugador.id)`
(`evaluacion.repository.ts`), que ya lleva la misma anotación
`// tenant-global:` documentando que el `jugador` fue verificado
tenant-scoped aguas arriba (`obtenerJugador(escuelaId, ...)`) antes de
llegar a `evaluarJugadorCore` — confirmado en sus dos únicos llamadores
(`crearEvaluacion` y la importación masiva). No era una fuga real: se
anotó con `// tenant-global:` (mismo criterio que su vecino en el
repositorio), no se tocó el filtro.

**Verificación**: `typecheck`/`lint`/`test` limpios (293 tests).

## 36. Filtro `?bloqueado=1` en Jugadores (2026-08-05)

Hallazgo colateral del hito 31 (Bloqueo por mora), anotado en `PENDIENTES.md`:
el KPI "Familias bloqueadas" (`src/app/escuela/page.tsx`) enlaza a
`/escuela/jugadores?bloqueado=1`, pero nada leía ese query param — link
muerto. `jugador.repository.ts` ya tenía un `OR` para la búsqueda por texto
(`condSearch`), y bloqueado vive en `padre.bloqueado`/`cuentaUser.bloqueado`
(no en `Jugador`), así que sumarlo tal cual habría colisionado con ese `OR`
existente. Se restructuraron `listarJugadoresGestion`/`contarJugadoresGestion`
alrededor de un `condicionesJugadorGestion()` que arma un array `AND`
explícito (mismo patrón que `condicionesMembresia` del hito 30) — cada
filtro (búsqueda, bloqueado) agrega su propio elemento al `AND`, sin pisarse.
Encadenado hasta la página: `gestion-jugadores.service.ts` gana `bloqueado?:
boolean`, y `escuela/jugadores/page.tsx` lee `searchParams.bloqueado === "1"`.

**Verificación**: `typecheck`/`lint`/`test` limpios (293 tests). Chequeo
extra contra la base real: dentro de una transacción con ROLLBACK forzado,
se bloqueó temporalmente el `User` padre de un jugador y se confirmó que
`contarJugadoresGestion(..., {bloqueado:true})` lo cuenta y
`listarJugadoresGestion` lo devuelve — nada persistido.

## 37. Descuentos con regla (2026-08-05)

Paquete "Medio" de `PENDIENTES.md`. Antes `Membresia.descuento` se tipeaba
a mano cuota por cuota; ahora se pueden definir reglas de descuento
reusables por categoría (`DescuentoRegla`) que se aplican solas al generar
la cobranza masiva del mes. Decisiones de producto cerradas antes de
diseñar (`DECISIONES.md` §80): reglas por categoría (no escuela completa),
gana la de mayor descuento si un jugador califica para varias (no se
combinan), "Hermano" se asigna manual (sin detección automática).

**Diseño**: mirrorea el patrón ya existente de `Arancel` (precio por
categoría) y su función pura `resolverArancel`. Dos modelos nuevos:
`DescuentoRegla` (categoría, nombre, `tipo` PORCENTAJE/MONTO_FIJO, valor,
baja lógica) y `JugadorDescuento` (m2m jugador↔regla, mismo shape que
`EntrenadorCategoria`). Nueva función pura `resolverDescuento`
(`src/lib/cobranza.ts`): compara el descuento resultante EN PESOS de cada
regla aplicable, no el `valor` crudo — un 10% y un fijo de $5000 no se
comparan directo. Enganchada en `generarCuotasDelPeriodo`
(`membresia.service.ts`): un solo query extra de reglas activas, resolución
en memoria por jugador (filtrada defensivamente por
`categoriaId` del jugador, por si cambió de categoría después de la
asignación), solo si el arancel resolvió un monto — mismo criterio que
`sinPrecio`. Nuevos repo/service/validator/actions (`descuento.*`) y UI
(`/escuela/descuentos`, `DescuentosPanel`, `EditarDescuentoReglaModal`,
`AsignarJugadoresDescuentoModal` con checklist tipo convocados).

**Hallazgo colateral, corregido de paso**: `prisma/seed.ts` tenía el MISMO
tipo de bug de FK que el hito 32 (Arancel/Egreso) — `JugadorDescuento`/
`DescuentoRegla` faltaban en el orden de `limpiar()`, y `jugador.deleteMany()`
habría roto por la FK. Corregido antes de que bloqueara el e2e.

**Verificación**: `typecheck`/`lint`/`test` limpios (299 tests, 6 nuevos
para `resolverDescuento`, incluido el caso de comparación mixta
porcentaje/fijo). `npm run test:e2e`: 10/10. Chequeo real contra la base de
producción: se creó un arancel y una regla de descuento temporales, se
asignó a un jugador real, se corrió `generarCuotasDelPeriodo` con un
período sintético (`2099-01`, imposible que colisione con datos reales), se
confirmó que la cuota nació con el descuento correcto (10% de 100.000 =
10.000), y se borró todo (arancel, regla, asignación, cuota, audit logs) —
nada quedó persistido. Migración (`20260805190415_descuento_regla`,
puramente aditiva) aplicada a producción.

Implementación delegada a un sub-agente con el plan (investigado y
aprobado en modo plan) como instrucción exacta; revisión de diff propia
línea por línea antes de verificar y aplicar la migración.

## 38. Acceso parcial del jugador bloqueado (2026-08-05)

Paquete "Medio" de `PENDIENTES.md`, marcado como sensible por tocar
funciones centrales de autenticación (datos de menores, AGENTS.md §5). Pedido
real de uso: una familia bloqueada por mora podía seguir entrando pero solo
a `/jugador/mensajes`, para hablar con el DT, en vez de un bloqueo total.

Decisiones cerradas antes de diseñar (`DECISIONES.md` §81): guard nuevo más
laxo en vez de un allowlist de rutas dentro de los guards existentes; el
aviso convive como banner arriba de mensajes, no reemplaza la pantalla.

**Diseño**: `requirePanelUser`/`requireAuthContext`
(`src/lib/auth/session.ts`) ganaron un parámetro opcional
`{ permitirBloqueado: true }` — sin el parámetro (todos los demás
call-sites de la app) el comportamiento es idéntico al de siempre.
Confirmado por grep: solo 3 lugares lo usan — el layout de `/jugador`
(necesita dejar pasar para que algo renderice, y filtra `NAV` a solo
"Mensajes" si `user.bloqueado`) y las dos páginas de mensajes
(`mensajes/page.tsx`, `mensajes/[id]/page.tsx`, que además muestran
`AvisoAccesoLimitado` nuevo con el mensaje real de
`mensajeDeBloqueo`/`obtenerEstadoBloqueo`, ambos ya existentes). Las otras
9 páginas de `/jugador` no se tocaron: cada una ya llama su propio
`requireAuthContext()` sin el flag, así que se siguen auto-bloqueando
solas apenas el layout deja pasar. `AuthContext` no ganó un campo
`bloqueado` a propósito — es preocupación de UI de una sola pantalla, no
de las funciones de servicio que lo reciben en toda la app.

**Verificación**: `typecheck`/`lint`/`test` limpios (299 tests, sin
cambios en unitarios — es lógica de guard de página). `grep` confirmó que
ningún otro call-site de `requirePanelUser`/`requireAuthContext` pasa el
parámetro nuevo. `npm run test:e2e`: 11/11 (se sumó un caso nuevo a
`tests/e2e/04-bloqueo.spec.ts` — familia bloqueada entra directo a
`/jugador/mensajes` sin redirigir, ve el aviso, el nav solo ofrece
"Mensajes", y cualquier otra ruta la sigue mandando a `/bloqueado`). Un
primer intento del test falló por una aserción floja (`getByRole("link",
{name:"Progreso"})` matcheaba por substring contra el ASUNTO de una
conversación real, "Progreso de Lucas", no un link de nav) — corregido
acotando la búsqueda al `<nav>` del Sidebar.

Implementado directamente, sin delegar a un sub-agente, por tocar
autenticación.

## 39. Perfil del DT con estadísticas (2026-08-05)

Paquete "Medio" de `PENDIENTES.md`. No existía ninguna pantalla de "mis
resultados" para el DT. Decisiones cerradas antes de diseñar
(`DECISIONES.md` §82): tres secciones (evaluaciones del período, resultados
de partidos, plantilla evaluada vs. pendiente) con período elegible (mes
actual / temporada completa); "temporada completa" = sin filtro de fecha,
no hay concepto de temporada en el modelo de datos.

**Diseño**: mayoría del backend YA EXISTÍA y se reusó tal cual —
`categoriasDelDt` (scope del DT), `listarPlantillaDt` (`card === null` ya
distinguía evaluado de pendiente), `listarEventosPaginado` (filtrado
`{tipo: "PARTIDO", estado: "FINALIZADO", desde}`). Solo se creó
`listarEvaluacionesPorEntrenador` (`evaluacion.repository.ts`, no existía
ninguna función que filtrara evaluaciones por entrenador) y el service
nuevo `dt-perfil.service.ts` que combina las tres fuentes en paralelo.
Página server component en `/dt/perfil`, UI en `PerfilDt.tsx` (selector de
período por links `?periodo=`, sin JS de cliente), nueva entrada de nav
"Mi perfil" (reusa el ícono `perfil` que ya usaba el jugador).

**Hallazgo corregido antes de commitear**: el helper puro `inicioDeMes`
(nuevo, `src/lib/dt-perfil.ts`) usaba `getFullYear()/getMonth()` del
proceso — el mismo bug de zona horaria que `periodoDe` (`cobranza.ts`) ya
documenta: en Vercel el server corre en UTC, así que cerca de medianoche en
Colombia "Este mes" habría mostrado el mes siguiente hasta 5 horas antes de
que empezara de verdad. Corregido con el mismo patrón `OFFSET_ESCUELA_HORAS`
ya establecido. De paso, el test unitario original comparaba con getters
locales de `Date` (dependientes de la zona horaria de la máquina que corre
el test) — reescrito con ISOs UTC explícitos y comparación de `.toISOString()`,
mismo patrón robusto que `cobranza.test.ts` usa para `periodoDe`.

**Verificación**: `typecheck`/`lint`/`test` limpios (303 tests, 4 nuevos
para `inicioDeMes` incluido el borde de medianoche en Colombia). `npm run
test:e2e`: 11/11 (se corrió igual pese a no ser obligatorio por AGENTS.md
§7, por tocar el nav compartido del DT).

Implementación delegada a un sub-agente con el plan (investigado y
aprobado en modo plan) como instrucción exacta; el bug de zona horaria y
la fragilidad del test se encontraron y corrigieron en la revisión propia
antes de commitear.

## 40. Staff más allá del DT (2026-08-06)

Último paquete "Medio" pendiente de este bloque. Decisión de producto ya
cerrada desde el hito 32/`DECISIONES.md` §73 (sin rol nuevo — los cuatro
roles del sistema quedan fijos). Se modela `Staff` como registro
puramente administrativo (coordinador, preparador físico, utilero, otro):
sin `userId`, sin login, gestionado por `ESCUELA_ADMIN` — una libreta de
contactos del cuerpo técnico, no una cuenta.

**Diseño**: mirrorea `Categoria` (el CRUD más simple del panel de escuela)
sumándole `update`/`delete`, que `Categoria` no tiene. Campo `cargo`, no
`rol` (para no confundirlo con `User.rol`, que sí es de autenticación).
**Borrado físico, sin baja lógica**: a diferencia de `Arancel`/
`DescuentoRegla`, `Staff` no tiene ninguna relación entrante desde otra
tabla, así que no hay nada que preservar ni que se rompa al borrar — ni
siquiera necesita el chequeo de "en uso" que sí tiene `eliminarFondo`.
Sin `registrarAuditoria`: dato administrativo sin impacto financiero ni de
acceso, a diferencia de Arancel/Membresía/bloqueos.

CRUD completo (`staff.repository.ts`/`staff.service.ts`/
`validators/staff.ts`/`staff.actions.ts`) + panel nuevo en
`/escuela/staff` con tabla y modal de edición, reusando `telefonoOpcional`
(`validators/cuenta.ts`) para el campo teléfono en vez de reinventar la
validación.

**Verificación**: `typecheck`/`lint`/`test` limpios (303 tests, sin
nuevos — CRUD directo sin lógica pura que testear). Migración
(`20260806140838_staff`, puramente aditiva) aplicada a producción.
Chequeo real contra la base: create → read → update → delete de un
registro de prueba, confirmado y limpiado, sin dejar residuos.

Implementación delegada a un sub-agente con el plan (investigado y
aprobado en modo plan) como instrucción exacta; revisión de diff propia
antes de verificar y aplicar la migración.

## 41. Curva etapa 2 (parte 1/4): Rendimiento → progreso (2026-08-06)

Primera de las cuatro piezas de "Progresión del jugador — etapa 2"
(gateado en `PENDIENTES.md`). La curva de desarrollo (etapa 1, en
producción desde antes) premiaba solo la presencia — un goleador sumaba
exactamente igual que un suplente que no jugó. Decisiones cerradas antes
de diseñar (`DECISIONES.md` §83, cierran las 4 preguntas abiertas de
`CURVA-DE-DESARROLLO.md` §9): sin minutos jugados (coherente con §75),
solo la roja resta (chico y recuperable), tope propio separado del de
asistencia, sin normalizar por categoría.

**Diseño**: `src/lib/curva.ts` gana `calcularRendimientoBonus` (función
pura, mismo estilo que `calcularMenBonus`) + 4 constantes nuevas en
`CURVA` (`GANANCIA_GOL`, `GANANCIA_ASISTENCIA_GOL`, `PENAL_ROJA`,
`TOPE_RENDIMIENTO_BONUS`). Nueva query `estadisticasRecientesGlobal`
(`evento.repository.ts`, mirror de `asistenciasRecientesGlobal`).
`recalcularMenDiario` (`curva.service.ts`, el cron diario) agrega
`estadisticasRecientesGlobal` a su `Promise.all` existente, agrega una
segunda agregación en memoria por jugador, y persiste
`bonusAsistencia + bonusRendimiento` (cada uno ya topado por separado)
como el nuevo `Jugador.menBonus` total — sin cambio de schema ni de
firma de `actualizarMenBonus`.

**Verificación**: `typecheck`/`lint`/`test` limpios (308 tests, 5 nuevos
para `calcularRendimientoBonus`). Chequeo real contra producción:
`recalcularMenDiario()` es idempotente por diseño (recalcula desde cero,
mismo cálculo que corre el cron a diario), así que se corrió de verdad —
confirmado que un jugador con 4 goles en la ventana subió su `menBonus`
en exactamente +2.0 (4 × `GANANCIA_GOL` 0.5) y otro con 1 gol en +0.5,
coincidiendo exacto con lo esperado.

Implementado directamente (sin delegar a un sub-agente): cambio chico y
acotado a 3 archivos + tests, con contexto ya investigado a fondo en el
plan aprobado.

## 42. Curva etapa 2 (parte 2/4): vista de seguimiento del DT (2026-08-06)

Segunda pieza de "Progresión etapa 2". El progreso de cada jugador
(asistencia + rendimiento, hito 41) no tenía ninguna pantalla que lo
mostrara desglosado — se agregó como sección nueva **dentro** de
`/dt/perfil` (hito 39), no una pantalla separada: mismo scope (categorías
del DT), mismo tono visual. La sección usa SIEMPRE la ventana móvil fija
de 30 días de la curva, no el selector `?periodo=` de la página — el
número que importa es el mismo que ya está en `Jugador.menBonus` (lo que
ve la familia en la carta), no otro derivado de "temporada completa".

**Diseño**: se extrajo el loop de agregación que vivía inline en
`recalcularMenDiario` a una función pura reusable,
`agregarInsumosPorJugador` (`src/lib/curva.ts`, junto con
`inicioVentanaCurva`), para que el cron global y esta vista (acotada a la
plantilla de un DT) compartan la misma lógica sin duplicarla. Nuevas
queries `asistenciasRecientesDeJugadores`/`estadisticasRecientesDeJugadores`
(`evento.repository.ts`, mirror de las versiones `*Global` del hito 41
pero acotadas por `jugadorId: {in: jugadorIds}`). `obtenerPerfilDt`
(`dt-perfil.service.ts`) gana `progresoMen: ProgresoMenDTO[]`. UI: sección
"Progreso del mes" en `PerfilDt.tsx` con dos barras por jugador (asistencia
y rendimiento, cada una con su propio tope) y el detalle crudo debajo.

**Bug real encontrado y corregido en la revisión propia** (no del plan,
criterio del sub-agente que implementó): la lista filtraba jugadores por
`bonusTotal > 0` para decidir si mostrarlos — pero un jugador con SOLO
faltas (sin entrenos/partidos presentes) da `bonusTotal = 0` (el piso es
0, nunca negativo) y quedaba oculto, justo el caso que más le importa ver
a un DT en una vista de seguimiento. Corregido: el filtro ahora es "algún
registro en la ventana" (entrenos+partidos+ausencias+goles+asistencias+
rojas > 0), no "bonus positivo". De paso se encontró que el filtro de
vacío y la lista renderizada usaban criterios distintos (uno filtraba,
el otro no) — unificados en un solo cálculo.

**Verificación**: `typecheck`/`lint`/`test` limpios (311 tests, 3 nuevos
para `agregarInsumosPorJugador`). Confirmado que la refactorización de
`recalcularMenDiario` es equivalente línea por línea a la versión
anterior (diff revisado). Chequeo real contra producción: se corrió
`recalcularMenDiario()` (idempotente) y `obtenerPerfilDt` para un DT
real — el `bonusTotal` calculado por la vista nueva coincidió EXACTO con
`Jugador.menBonus` persistido (1.2 = 1.2), y se confirmó que un jugador
con solo 1 falta (bonus 0) aparece correctamente en la lista tras el fix.

Implementación delegada a un sub-agente con el plan (investigado y
aprobado en modo plan) como instrucción exacta; el bug del filtro se
encontró y corrigió en la revisión propia antes de commitear.

## 43. Curva etapa 2 (parte 3/4): línea de proyección (2026-08-06)

Tercera pieza de "Progresión etapa 2" (`CURVA-DE-DESARROLLO.md` §6). El
hub del jugador ya mostraba una línea sólida (`EvolutionChart`) con el OVR
real de cada evaluación pasada; faltaba la punteada — "hacia dónde va el
OVR si mantiene el esfuerzo".

**Sin cálculo nuevo**: `obtenerHub` (`player.service.ts`) ya calculaba
exactamente ese número — `card.ovr`, los stats duros de la última
evaluación + el `Jugador.menBonus` actual (asistencia+rendimiento, hitos
41-42) vía `ovrConMen`. Solo hizo falta exponerlo como
`HubDTO.proyeccionOvr: {fecha, ovr} | null`. Dos puntos nada más (última
evaluación real + "hoy"), sin inventar una curva/pendiente que el
documento de diseño no pide.

`EvolutionChart.tsx` gana una prop `proyeccion` opcional: una segunda
`<Line>` de Recharts (`strokeDasharray="5 5"`, `connectNulls` para saltar
los `undefined` de los puntos intermedios y conectar directo el último
real con el sintético de hoy), visible **solo en la métrica OVR** — nunca
en RIT/TIR/etc., por el principio de integridad no negociable del
documento (§2/§7): los stats físicos/técnicos nunca se proyectan, solo se
mueven con una evaluación real. Debajo del gráfico, un texto fijo aclara
que la punteada es una proyección que se confirma en la próxima
evaluación (mismo principio, etiquetado explícito).

**Verificación**: `typecheck`/`lint`/`test` limpios (311 tests, sin
nuevos — se reusa `ovrConMen`, ya testeado, cero cálculo duplicado).
Chequeo real contra producción: `obtenerHub` para un jugador con
evaluaciones confirmó `proyeccionOvr.ovr === card.ovr` exacto (76 = 76),
mayor al último punto real (75), reflejando el bonus de MEN vigente.
**Limitación declarada**: sin herramienta de automatización de navegador
disponible en esta sesión, no se pudo confirmar visualmente el render del
gráfico (línea punteada, tooltip, desaparición al cambiar de métrica) —
verificado por lectura cuidadosa del código y por los datos reales que
recibe el componente, no por interacción en pantalla.

Implementado directamente (sin delegar a un sub-agente): cambio acotado a
3 archivos, con el diseño de Recharts ya resuelto en el plan aprobado.

**Hallazgo de Guardian Angel, corregido antes de commitear (deuda
preexistente desde el Sprint 5, no de este cambio, pero bloqueaba el
commit por revisar el archivo completo):** `src/services/player.service.ts`
era el único service de los 49 del proyecto nombrado en inglés (viola
AGENTS.md §6). No era un rename directo: ya existe `jugador.service.ts`
con otro dominio (gestión de plantilla/solicitudes del DT, sin ninguna
colisión de nombres exportados con el hub). Renombrado con `git mv` a
`hub-jugador.service.ts` (preserva historial), actualizados los 7
imports que lo consumían (`jugador/page.tsx`, `jugador/perfil/page.tsx`,
`jugador/logros/page.tsx`, `EvolutionChart.tsx`, `NoticiasList.tsx`,
`LogrosVitrina.tsx`, `ObjetivosList.tsx`). Contenido sin tocar, cero
cambio de comportamiento — confirmado con `typecheck`/`lint`/`test`
limpios tras el rename.

---

## 44. Curva etapa 2 (parte 4/4, última): pesos por escuela (2026-08-06)

Cierra el paquete completo "Progresión del jugador — etapa 2". `CURVA`
(`src/lib/curva.ts`) eran 10 constantes globales; se exponen 5 como
overrideables por escuela, reusando la infraestructura de
`ParametroEscuela` que ya resolvía exactamente este problema para rangos
físicos y umbrales de nivel. Decisiones cerradas antes de diseñar
(`DECISIONES.md` §84): solo 5 de las 10 son overrideables
(`GANANCIA_ENTRENO`, `GANANCIA_PARTIDO`, `TOPE_MEN_BONUS`,
`TOPE_RENDIMIENTO_BONUS`, `UMBRAL_AUSENCIAS`); las edita el **SUPER_ADMIN**
desde `/admin/parametros` — investigado que ese panel es hoy exclusivo del
SUPER_ADMIN (no existe self-service de ESCUELA_ADMIN sobre
`ParametroEscuela` en ningún lado del proyecto), así que "reusar la
infraestructura" significa seguir ese mismo modelo de acceso.

**Diseño**: el patrón global+override (`claveOverrideable`,
`mezclarParametros`, `resolverParametros` en `src/lib/parametros.ts`; las
Server Actions de escritura y el componente `MetricaCampoAdmin`) ya era
100% genérico — solo hizo falta sumar el prefijo `CURVA_` al gate y
escribir las funciones de lectura/resolución específicas
(`listarMetricasCurvaEscuelaAdmin`, `resolverCurvaEscuela` en
`parametro-escuela.service.ts`), sin tocar ninguna acción ni componente de
escritura. `calcularMenBonus`/`calcularRendimientoBonus`
(`src/lib/curva.ts`) ganan un segundo parámetro `curva` opcional con
default `CURVA` — retrocompatible, ningún call-site existente cambia de
comportamiento. El cron (`recalcularMenDiario`) agrupa los jugadores
activos por escuela y resuelve la curva una sola vez por escuela, no por
jugador. Por consistencia (obligatorio, no opcional): `obtenerPerfilDt`
(hito 42, "Vista de seguimiento del DT") también resuelve la curva por
escuela para sus cálculos y expone los topes resueltos en el DTO, así
`PerfilDt.tsx` calcula las barras contra el tope REAL de la escuela, no
contra la constante global hardcodeada — si no se hacía este ajuste, el
"Progreso del mes" del DT habría mostrado números distintos a los
realmente persistidos en `Jugador.menBonus` para cualquier escuela con
override.

**Fuera de alcance a propósito, documentado**: `proyeccionMen`
(`hub-jugador.service.ts`, el mensaje motivacional "tu próximo entreno
suma X" del hub) sigue usando el `CURVA` global sin resolver por escuela.
No es el número que se persiste (`card.ovr`/`Jugador.menBonus` sí quedan
correctos vía el cron) — es solo texto motivacional no crítico; resolverlo
agregaría una consulta más a un hot path por un texto secundario.

**Ajuste de tipos necesario (TypeScript, no de diseño)**: `typeof CURVA`
(el objeto `as const`) tiene tipos literales (`0.6`, `12`, etc.), así que
un objeto armado con valores `number` sueltos desde la DB
(`resolverCurvaEscuela`) no es asignable ahí. Se agregó un tipo ancho
`Curva = { [K in keyof typeof CURVA]: number }` y se usó en las firmas en
vez de `typeof CURVA` — misma forma, sin literales, mismo diseño aprobado.

**Verificación**: `typecheck`/`lint`/`test` limpios (317 tests, 6 nuevos
confirmando que `calcularMenBonus`/`calcularRendimientoBonus` con una
`curva` custom cambian el resultado, y que sin pasarla el comportamiento
es idéntico al de antes). Chequeo real contra producción: se fijó un
override `CURVA_GANANCIA_ENTRENO = 6.0` (10× el default 0.6) para una
escuela, se corrió el cron, y el `menBonus` de un jugador de esa escuela
saltó de 5 a 10.4 exacto — mientras que otra escuela sin override siguió
resolviendo `GANANCIA_ENTRENO = 0.6`. Se borró el override y se re-corrió
el cron: `menBonus` volvió exacto a 5, sin residuos.

Implementación delegada a un sub-agente con el plan (investigado y
aprobado en modo plan, incluida una pregunta de alcance cerrada con el
usuario sobre quién edita los pesos) como instrucción exacta; revisión de
diff propia línea por línea antes de verificar.

**Hallazgo de seguridad de Guardian Angel, corregido antes de commitear
(deuda preexistente desde Sprint M, no de este cambio, pero bloqueaba el
commit por revisar el archivo completo):**
`listarMetricasEscuelaAdmin`/`fijarMetricaEscuelaAdmin`/
`quitarMetricaEscuelaAdmin` en `parametro-escuela.service.ts` (y mi
función nueva `listarMetricasCurvaEscuelaAdmin`, que replicaba el mismo
patrón) recibían `escuelaId` del request sin `assertTenant` — un
SUPER_ADMIN podía leer/editar los parámetros de CUALQUIER escuela sin
tener nunca una sesión de soporte abierta para ella, exactamente el
acceso ambiental que AGENTS.md §5/M2 prohíbe. El archivo hermano
`parametro.service.ts` (`obtenerConfigSimuladorEscuela`) ya resolvía el
mismo escenario correctamente, con un comentario que describe este mismo
bug ya ocurrido antes ("el guard va ACÁ, en el punto de paso... puesto
arriba cerraba una puerta y dejaba la otra abierta"). Corregido: las 4
funciones ganan `assertTenant(ctx, escuelaId)`; las 2 de escritura
(`fijarMetricaEscuelaAdmin`/`quitarMetricaEscuelaAdmin`) ganan además
`assertSoportePuedeEscribir(ctx)` + `assertMotivoSoporte(ctx, motivo)`,
con `motivo` como parámetro nuevo que `admin.actions.ts` completa con
`ctx.soporte?.motivo` (el motivo de la sesión de soporte, capturado una
vez al abrirla — mismo patrón exacto que `editarJugador`/
`actualizarFichaMedica` en `gestion-jugadores.service.ts`), y el
`AuditLog` pasa a registrar ese motivo real en vez de solo `clave → valor`.

---

## 45. Categorías: selector de años acotado + categorías sin edad (2026-08-07)

El usuario reportó dos cosas sobre categorías: la creación de años era un
`<input type="number">` libre (sin límite real más allá de un rango de 110
años en Zod), y no había forma de crear una categoría "libre" sin filtro de
edad (ej. "Masculina"/"Femenina"). Investigado y corregido: la creación de
categorías vive en `/escuela/categorias` (ESCUELA_ADMIN), no en el perfil
del DT como se pensaba en un principio — corregido en la documentación
antes de diseñar.

`SelectorAnioCategoria.tsx` (nuevo) reemplaza los inputs libres por dos
`<select>` acotados (año actual − 20 a año actual + 1) más un checkbox
"Categoría sin edad" que deshabilita los selects — un `<select disabled>`
no viaja en el `FormData` al enviar, mismo mecanismo que ya usaba
`FichaMedicaModal` para su checkbox de autorización de datos de salud.
`Categoria.anioDesde`/`anioHasta` pasan a `Int?` (migración
`20260807000000_categoria_anios_opcionales`), `categoriaSchema` acepta
`sinEdad` y hace los años opcionales con `z.preprocess` (un valor ausente
del form es `null`, se trata como "no llegó"), y transforma a
`{anioDesde, anioHasta}` como `number | null`. Confirmado sin impacto en el
motor de evaluación: `GrupoEdad` (calibración física) se deriva de
`Jugador.fechaNacimiento`, nunca de `Categoria.anioDesde/anioHasta`.

Backup completo de las 40 tablas de producción (517 filas, `findMany` por
modelo a JSON) tomado ANTES de aplicar la migración — no había `pg_dump`
disponible en el entorno, así que se armó `scripts/backup-db.ts` (mismo
patrón de conexión que `seed-prod.ts`: `PrismaPg` + `DIRECT_URL`, sin pasar
por `@/lib/db`) escribiendo a una carpeta fuera del repo (datos de menores,
nunca se commitea). Con la migración ya aplicada y estable, no hizo falta
usarlo.

Implementación delegada a un sub-agente con el plan (investigado y
diseñado en modo plan) como instrucción exacta; revisión de diff propia
línea por línea, typecheck/lint/test verificados dos veces (por el
sub-agente y por mí) antes de aplicar la migración con
`prisma migrate deploy`. 321/321 tests verdes, 4 casos nuevos para
`categoriaSchema`. Primera de dos piezas del mismo plan — la calibración
física por categoría real (paquete grande, ya diseñado y con decisiones
cerradas en DECISIONES.md §85) sigue en construcción.

---

## 46. Calibración física por categoría real, no por franja etaria fija (2026-08-07)

Segunda y última pieza del plan de categorías (ver #45). `/admin/parametros`
organizaba los rangos físicos por `GrupoEdad` (Sub8/10/12/14/16, franja fija
y global), sin relación con la `Categoria` real de cada escuela — de ahí la
confusión reportada de "me trae categorías que no existen". Decisiones de
arquitectura cerradas con el usuario antes de diseñar (`DECISIONES.md` §85):
`GrupoEdad` pasa a ser solo la SEMILLA de una categoría nueva; de ahí en más
cada categoría vive con sus propios rangos en una tabla dedicada (no
reusar `ParametroEscuela`, pensado para global-con-override — una categoría
no tiene "global"); el simulador del SA y la plantilla Excel migran también
a categoría real (el modo global de ambos, sin escuela elegida, se queda en
`GrupoEdad`); y editar los rangos de una categoría pasa a ser **self-service
del ESCUELA_ADMIN** (ya crea/nombra sus propias categorías sin gate del
SUPER_ADMIN hoy) — el SUPER_ADMIN mantiene acceso vía sesión de soporte,
mismo criterio que el resto de M2.

Tabla nueva `CategoriaRangoFisico` (1:1 con `Categoria`, `onDelete: Cascade`
— no tiene sentido propio sin su categoría; `escuelaId` denormalizado para
el tenant-scoping, aunque también se llegue vía `categoriaId`). `evaluacion.
service.ts` deja de resolver rangos por `grupoEdadPorEdad(edadEnAnios(...))`
y pasa a `obtenerRangosFisicosDeCategoria(escuelaId, jugador.categoriaId)`
— `OpcionesComputo.grupoEdad` pasa a opcional en el motor puro (queda
vestigial cuando se pasa `rangos` explícito, que es siempre el caso real
desde ahora). `crearCategoriaEscuela` siembra la categoría y su fila de
rangos en una sola transacción (`db.$transaction`, patrón ya usado en
`arancel.service.ts`/`entrenador.service.ts`), calculando el `GrupoEdad`
semilla desde el rango de años de la categoría (o SUB16 si es "sin edad",
pieza anterior) más los valores efectivos (global + overrides) de la
escuela. Backfill de las 6 categorías preexistentes con
`scripts/backfill-categoria-rangos.ts` (molde `seed-prod.ts`, idempotente,
con `--dry-run`).

**Hallazgo real durante la verificación, no un bug:** después del backfill
comparé, para los 24 jugadores reales, el rango físico que les tocaría por
el camino VIEJO (edad propia exacta vía `fechaNacimiento`) contra el camino
NUEVO (`CategoriaRangoFisico` de su categoría asignada) — 16/24 coinciden,
8/24 dan un rango distinto. Investigado: en los 8 casos, el jugador está
asignado a una categoría cuyo rango de años NO coincide con su fecha de
nacimiento real (ej. Santino Romero, 10 años hoy — SUB10 por edad propia —
está en `demo-cat-sub12`, sembrada SUB12). Es exactamente el cambio de
diseño buscado: antes la calibración ignoraba a qué categoría pertenecía el
jugador (comparaba SIEMPRE contra su edad exacta); ahora compara contra la
categoría real en la que el DT lo evalúa. Confirmado en datos demo/e2e, sin
impacto retroactivo (`Evaluacion`/`StatsCalculados` son inmutables, nunca
leyeron esta tabla) — el cambio rige solo evaluaciones NUEVAS de acá en
más. Vale la pena que cualquier escuela real revise sus asignaciones de
categoría si le importa que calcen con la edad, ahora que sí determinan la
calibración física.

Verificación completa: typecheck/lint/test limpios (344/344, +23 tests
nuevos), `tests/unit/aislamiento-tenant.test.ts` pasó SIN modificarlo sobre
el modelo nuevo (detección automática por `escuelaId`). Backup completo de
las 40 tablas antes de migrar (mismo `scripts/backup-db.ts` de #45).
Migración + backfill corridos contra producción con verificación puntual:
las 6 filas backfilleadas coinciden exacto con `RANGOS_POR_GRUPO` del grupo
semilla correspondiente a cada categoría.

Implementación delegada a un sub-agente con el plan detallado (investigado
con 3 agentes de exploración en paralelo + 1 agente de diseño, en modo
plan) como instrucción exacta; revisión de diff propia línea por línea de
los 17 archivos modificados + 12 nuevos antes de aplicar nada contra la
base. Decisiones que el sub-agente tuvo que resolver sin especificación
100% cerrada (revisadas y aceptadas): validación `.positive()` vs.
`.nonnegative()` según si 0 es una marca físicamente posible por prueba;
`SimuladorCarta`/plantilla Excel caen a SUB16 con aviso visible si una
escuela no tiene (todavía) ninguna categoría con rango configurado, en vez
de romper.

Con esto se cierran los 2 paquetes de categorías documentados en #45 —
solo queda gateado "Vigencia y bloqueo automático" en `PENDIENTES.md`.

---

## 47. Exploración visual del onboarding completo: 4 bugs de UI (2026-08-07)

Pedido del usuario: recorrer un flujo real de punta a punta buscando fallas
visuales. Se armó un spec de Playwright TEMPORAL (no quedó en el repo) que
simula una escuela nueva completa — lead → conversión → categorías →
calibración física → alta de DT → 8 jugadores → evento → asistencia →
evaluaciones → un mes de historial (16 entrenos, 64 asistencias, 16
evaluaciones, curva recalculada) — sacando una captura por pantalla para
revisarlas a ojo.

**Cómo se destrabó la corrida.** Los primeros intentos morían con
`ERR_CONNECTION_REFUSED` y lo atribuí (mal) a un límite de recursos. La
causa real: `AUTH_URL=http://localhost:3000` y el e2e sirve en el 3100;
`src/auth.ts` solo borra ese `AUTH_URL` localhost cuando
`NODE_ENV === "development"`, y el e2e corre un build de **producción**, así
que `signOut()` mandaba el navegador al 3000, donde no hay nada. Por eso el
suite real nunca cierra sesión: usa contexto de navegador limpio por test.
Adoptado el mismo patrón (un contexto por rol), el flujo pasó entero en
~1,7 min. Queda anotado como gotcha: **un build de producción servido en un
puerto distinto al de `AUTH_URL` rompe el logout**.

**Bugs encontrados y corregidos:**

1. **La contraseña temporal del ESCUELA_ADMIN se perdía al convertir un
   lead.** `admin/leads/[id]/page.tsx` renderizaba `ConvertLeadDialog` solo
   con `lead.estado !== "CONVERTIDO"`; el éxito de la conversión dispara
   `revalidatePath`, la página vuelve con el estado ya en `CONVERTIDO` y
   React desmontaba el diálogo —con la contraseña adentro— antes de que
   nadie la leyera. Y no hay respaldo: el correo manda un **código para
   fijar contraseña**, no la contraseña, y `recuperacion.service.ts` dice
   explícitamente que la pantalla es el respaldo "mientras no haya dominio
   verificado en Resend". O sea, cortaba el único camino operativo para dar
   de alta una escuela. Corregido: el diálogo queda siempre montado y se
   oculta a sí mismo (`yaConvertido`), con `exito` mandando por encima.
2. **Formulario de categorías en estado imposible.** Tras crear una
   categoría "sin edad", el checkbox quedaba destildado pero los selects de
   año seguían deshabilitados; solo se salía recargando. React 19 limpia los
   campos NO controlados del form al terminar la action, pero no el
   `useState` del checkbox. Corregido remontando `SelectorAnioCategoria` con
   una `key` que avanza en cada alta exitosa.
3. **`<select>` de estado del lead desincronizado**: `defaultValue` solo
   aplica al montar, así que un revalidate ajeno al form lo dejaba mostrando
   el valor viejo mientras el badge del título ya mostraba el nuevo.
   Corregido con estado controlado + resync ajustado en el render.
4. **Default de años sin sentido**: los dos selects arrancaban en el año
   actual (= recién nacidos). Ahora una franja Sub-12/13.

**Hallazgos de Guardian Angel al commitear, corregidos en el mismo cambio**
(deuda preexistente en 1 y 3, pero bloqueaban el commit por revisar el
archivo completo):

- **Hydration mismatch en `LeadEditarForm`**: `min={hoyLocal()}` corría
  `new Date()` en el cuerpo del render de un client component, que también
  se renderiza en el server (UTC). Un 07/08 20:00 en Colombia el server ya
  emite `2026-08-08` y el cliente calcula `2026-08-07` → React #418.
  Corregido con el patrón que el proyecto ya tenía resuelto en
  `AjustarFechaEventoModal`/`ModoSesion`: calcular tras montar.
- **Mismo riesgo en `SelectorAnioCategoria`**: `new Date().getFullYear()` a
  nivel de módulo igual se evalúa en el SSR; un 31/12 a la noche las
  `<option>` y los `defaultValue` no coincidirían. Resuelto pasando
  `anioActual` como prop desde el Server Component — una sola fuente de
  verdad para ambos renders, sin el flash de un select vacío que dejaría el
  cálculo diferido.
- **`ConvertLeadDialog` → `ConvertirLeadDialog`** (`git mv`, historial
  conservado): era el único componente con verbo en inglés de los 15 de
  `components/admin/`, contra la regla de idioma del dominio (AGENTS.md §6).
  El copy del botón ya decía "Convertir → escuela"; se había filtrado solo
  el identificador.
- `htmlFor`/`id` en los labels de los campos nuevos de categoría, para
  igualar lo que ya hacía `LeadEditarForm`.
- **Un lead con seguimiento vencido no se podía editar** (preexistente,
  detectado en la segunda pasada de Guardian Angel): el `min={hoy}` del campo
  "Fecha del próximo contacto" invalidaba la fecha YA guardada cuando esa
  fecha había pasado, y el navegador bloquea el submit de todo el formulario
  por `rangeUnderflow` — así que el lead atrasado, que es justamente el que
  hay que trabajar, quedaba sin poder guardar ni siquiera una observación.
  Ahora el `min` se aplica solo cuando no deja afuera lo ya guardado.

**Dos hallazgos NO corregidos, elevados como decisión de producto:**

- **La carta puede mostrar una evaluación que no es la última.** Visible en
  la ficha del jugador: carta en OVR 54 Bronce y, al lado, el historial
  diciendo que lo más reciente es OVR 66 Plata. `statsLatest`
  (`jugador.repository.ts`) ordena por `StatsCalculados.createdAt` —orden de
  inserción— mientras el historial ordena por `Evaluacion.fecha`: dos
  criterios distintos de "última" en la misma pantalla. Plantilla y ranking
  sí coinciden entre sí. Hoy no se dispara en producción (la app nunca
  backdatea: `fecha` es siempre `now()`); se destapó con datos retroactivos
  sembrados. Refuerza lo que `PENDIENTES.md` ya marca sobre `statsLatest`
  (que además no filtra `evaluacion.anulada`, eso sí alcanzable hoy).
- **Todas las jugadoras reciben avatar masculino.** `avatarDesdeSeed`
  (`src/lib/avatar/config.ts`) fija `rearHair: -1` siempre, así que el pelo
  largo nunca se genera y las jugadoras de una categoría femenina aparecen
  con avatar de varón. La migración vieja (`mapV1aV2`) sí contemplaba
  género; el default por seed lo perdió. No hay campo `genero` en `Jugador`,
  así que la salida es una decisión de producto, no un arreglo mecánico.

---

## 48. La carta mostraba la evaluación equivocada (2026-08-07)

Seguimiento del hallazgo A de #47. `statsLatest` (`jugador.repository.ts`) es
la consulta que resuelve "la carta vigente" y alimenta las CUATRO superficies
donde se ve una carta: la plantilla del DT, la ficha del jugador, la vista de
la familia y el hub del propio chico. Tenía dos defectos:

1. **Ordenaba por `StatsCalculados.createdAt`** —orden de inserción— mientras
   el historial de la misma ficha (`listarEvaluacionesDeJugador`) ordena por
   `Evaluacion.fecha`. Dos criterios distintos de "última" en la misma
   pantalla. Verificado con datos reales: un jugador con la evaluación del
   07/08 insertada a las 19:24:32 y la del 28/07 insertada a las 19:24:58
   mostraba en la carta la del 28/07 (OVR 54 Bronce) mientras el historial,
   al lado, encabezaba con la del 07/08 (OVR 66 Plata).
2. **No filtraba `evaluacion.anulada`**, a diferencia del historial, del
   perfil del DT y de las métricas de plataforma, que sí lo hacen. Anular es
   la única forma de deshacer una evaluación (son inmutables), pero el
   snapshot en `StatsCalculados` sobrevive: el historial escondía la anulada
   y la carta la seguía mostrando. **Este sí era alcanzable en producción
   hoy**; el (1) requería una evaluación cargada fuera de orden.

Corregido en una sola definición: `where: { evaluacion: { anulada: false } }`
y `orderBy` por `evaluacion.fecha` con `createdAt` de desempate para dos
evaluaciones de la misma fecha.

Verificado contra datos reales en el schema `e2e` con un script de un solo
uso: la carta pasa a mostrar la del 07/08 (OVR 66 Plata); al anularla cae a
la del 28/07 (OVR 54 Bronce); al deshacer la anulación vuelve a la del 07/08
sin residuos. `typecheck`/`lint`/`test` limpios (344).

Esto era además el **"fix previo obligatorio"** que `PENDIENTES.md` le exigía
al paquete bloqueado "Puntos de sesión que mueven la carta" — queda saldado,
y las dos menciones se actualizaron.

**El arreglo quedaba a medias y lo marcó Guardian Angel:**
`ultimasStatsPorJugadores`, en el mismo archivo, responde la MISMA pregunta
("la última carta de cada jugador") para el Excel de toda la escuela
(`export-evaluaciones.service.ts`) y seguía con el criterio viejo. Es decir:
anulabas una evaluación, la carta caía a la anterior y el Excel seguía
reportando el OVR anulado — la misma contradicción, movida un renglón más
abajo. Peor todavía, el reporte derivaba la columna "Última evaluación" y el
corte de "Vencida" de `StatsCalculados.createdAt`, o sea de cuándo se
insertó la fila y no de cuándo se evaluó. Alineadas ambas funciones al mismo
criterio, y la función ahora devuelve `fecha` (de la evaluación) en vez de
`createdAt`. Verificado con datos reales: carta y export coinciden 8/8.

---

## 49. Género del jugador: dato propio y avatar que lo respeta (2026-08-07)

Cierra el hallazgo B de #47: **todas las jugadoras recibían avatar masculino**.
`avatarDesdeSeed` fijaba `rearHair: -1`, así que el pelo largo no se generaba
nunca; las 4 chicas de la categoría femenina salían con cara de varón. La
migración vieja (`mapV1aV2`) sí contemplaba género — el default por seed lo
había perdido.

No era un arreglo mecánico: no existía campo `genero` en `Jugador`, así que
había que decidir si recolectar un dato personal nuevo **de un menor**. Las 5
decisiones quedaron en `DECISIONES.md` §86; la que ordena todo lo demás es la
**finalidad**: el dato se declara para la *organización deportiva* (la escuela
arma categorías femeninas) *y* el avatar. Recogerlo "para dibujarle el pelo" a
un menor no habría pasado el principio de minimización de la Ley 1581.

**Lo construido.** `Jugador.genero String?` (`M | F | X`, opcional; migración
`20260807120000_jugador_genero`, sin bloque RLS porque no crea tabla).
`avatarDesdeSeed(seed, genero?)`: `F` → siempre una variante de `REAR_HAIR`;
`M` → `-1` como hasta hoy; `X` o sin declarar → varía por seed **incluyendo
`-1`. Esa última rama es la que rompe el sesgo sin esperar a que nadie cargue
el dato. El género viaja por la misma cadena que ya recorría `avatarConfig`
(`JugadorRow` → `PlayerCardData` → `PlayerCard` → `PlayerAvatar`), y se captura
en los **4 puntos donde nace un jugador** (alta del DT, los 2 imports por Excel
y el auto-registro familiar) y en los **2 donde se edita su identidad**.

**La edición por la familia no era un extra sino una obligación**:
`HABEAS-DATA.md` §8 le da al titular el derecho a actualizar y rectificar, y
rectificar incluye *retirar* el dato — por eso los schemas de edición
normalizan el vacío a `null` (el update escribe el null) mientras los de alta
colapsan a `undefined`.

**Política**: `HABEAS-DATA.md` §4 suma género a "Identificación del menor" (no
es dato sensible —art. 5 apunta a salud y orientación sexual— pero sí de NNA);
la página pública `/legal` enumera los datos textualmente y también se
actualizó, porque si no el texto publicado quedaba mintiendo; y
`TERMINOS_VERSION` sube 1.0 → 1.1: las familias ya registradas conservan `1.0`
como prueba de que consintieron un texto sin género.

**Excel, la parte frágil**: las 2 plantillas validan cabeceras por POSICIÓN y
destructuran la fila por índice, así que la columna va **al final**. Además se
aflojó `validarCabeceras` para aceptar filas más cortas cuando lo único que
falta son columnas opcionales de la cola — sin eso, cada archivo que las
escuelas ya tenían descargado dejaba de servir. Apareció un flanco extra
(`parseXlsx` rellena hasta `columnCount`, y una columna fantasma se comparaba
contra una cabecera real): se resolvió con `sinVaciosAlFinal`, exportado y
testeado.

**Verificación**: typecheck/lint limpios y **358 tests** (eran 344). Los tests
del avatar miden la *distribución* sobre 40 semillas, no un caso suelto —
justamente porque el bug era que una sola rama valía para todos. Backup de las
40 tablas antes de migrar. Chequeo contra los jugadores reales del schema
`e2e`: sin género declarado pasaron de **0/8** a 6/8 con pelo trasero (de las 4
variantes, 2 son largas y 2 medias, así que la distribución real queda ~20%
corto / 40% medio / 40% largo), y con `F` declarado las 4 jugadoras reciben
pelo largo.

**Pendiente que deja abierto, a propósito**: la decisión §86 dice que el género
tiene que ser VISIBLE donde la escuela organiza (ficha del DT, export) para que
la finalidad declarada no sea papel mojado. Hoy es editable en gestión y en la
cuenta familiar, pero **todavía no se muestra en la ficha del DT ni sale en
ningún export** — anotado en `PENDIENTES.md`.

### Cola del #48: quedaban DOS pantallas más con el criterio viejo

Guardian Angel señaló que `listarPlantillaDt` seguía calculando "vencida" y
"última evaluación" con `stats.createdAt`. Buscando el resto apareció una
cuarta copia que la revisión no había visto: `listarPlantillaEscuela`
(`dashboard-escuela.repository.ts`) tenía **su propia definición** de "carta
vigente" con el criterio viejo Y sin filtrar anuladas — o sea, el promedio de
OVR, la distribución de niveles y el conteo de evaluaciones vencidas del
dashboard del ESCUELA_ADMIN computaban evaluaciones ya anuladas.

La raíz era que el concepto estaba **duplicado en dos repositorios**. Arreglo
de fondo en vez de parche: pasa a haber UNA sola definición exportada
(`statsVigentes`), `dashboard-escuela.repository.ts` la importa, y ahora
incluye `evaluacion.fecha` para que quien muestre "última evaluación" o
calcule el vencimiento use la fecha REAL de la evaluación y no la de inserción
de la fila. Con esto, las cuatro superficies (plantilla del DT, ficha, Excel y
dashboard de la escuela) responden lo mismo.

Otros hallazgos de esa misma revisión, todos corregidos:

- **El export re-implementaba a mano la regla de vencimiento** (con su propio
  `DIA_MS`) en vez de usar `evaluacionVencida`, cuyo docstring dice ser el
  "punto único para que dashboard y reportes coincidan". Era el último archivo
  que no lo usaba — exactamente por donde el Excel vuelve a divergir.
- **`ultimasStatsPorJugadores` prometía "una fila por jugador"** pero devolvía
  el historial completo: la deduplicación vivía en el servicio del export, así
  que un segundo consumidor que no conociera la regla se habría llevado en
  silencio la evaluación MÁS VIEJA. Se movió adentro del repositorio.
- **`statsLatest` → `statsVigentes`**: al exportarse pasaba a ser API pública
  de un concepto de dominio en inglés (AGENTS.md §6), conviviendo con
  `ultimasStatsPorJugadores` en español para la misma idea.
- **`vincularPadre` eliminada**: escritura cross-tenant cuya justificación
  `// tenant-global:` decía "sin call sites actuales". Verificado que era
  código muerto (el flujo real usa `vincularPadreAJugador`). "Nadie la llama"
  no es una razón de negocio para saltear el filtro de tenant; es justo la
  función que alguien conecta un día y termina vinculando un padre de una
  escuela con un hijo de otra.
- **`contarAsistenciaMes`** devuelve conteos crudos y el porcentaje lo deriva
  el servicio: el repositorio declaraba "sin lógica de negocio" y la tenía.
- `statsVigentes` tipado con `satisfies Prisma.Jugador$statsArgs` (verificado
  que no es un no-op: un typo en `anulada` rompe el typecheck), y un JSDoc
  huérfano devuelto a la función que documenta.

**Un punto de la revisión que se rechazó con evidencia**: se pedía pasar al
español las claves de `AvatarConfigV2` (`hair`, `rearHair`, `skinColor`…). No
corresponde: son el contrato de DiceBear —se traducen 1:1 a sus opciones en
`avatarDataUri` y las listas salen de su JSON de estilo— y además el objeto se
persiste tal cual en `Jugador.avatarConfig`, así que renombrarlas no sería un
rename sino una migración que dejaría sin avatar a todo el que ya editó el
suyo. Quedó documentado como excepción consciente en el propio tipo.

---

## 50. El género se ve donde la escuela organiza (2026-08-12)

Cierra el pendiente que dejó abierto el #49, y no era cosmético: `DECISIONES.md`
§86 declaró que el género se recoge para la **organización deportiva** y el
avatar, y esa finalidad es la que lo hace proporcionado frente al principio de
minimización de la Ley 1581. Pero el único que leía el campo era el avatar. Una
finalidad declarada que nadie ejerce no sostiene nada: o el dato se usa para lo
que se dijo, o no correspondía pedirlo.

Ahora se muestra en los tres lugares donde la escuela efectivamente organiza:
la **ficha del jugador** que usa el DT, el **listado de gestión** del
ESCUELA_ADMIN (que es donde se arman los planteles) y el **export de jugadores**
en Excel, con una columna "Género" propia. Los DTOs ya traían el campo desde el
#49, así que fue solo renderizarlo.

Dos criterios que se sostuvieron en los tres lugares: **sin declarar no se
muestra nada** (ni "—" ni "Sin especificar") para no sugerir un vacío que
alguien "tenga que" completar —el campo es opcional a propósito—, y la etiqueta
sale de `ETIQUETA_GENERO` pasando por `aGenero`, no de un cast: el valor es
texto libre en la BD y uno desconocido tiene que salir vacío en vez de romper
el Excel de la escuela.

Decisión de alcance: **no** se tocó el export de evaluaciones. Ese reporte es
sobre rendimiento (OVR, nivel, vencimiento); el género es identidad y su lugar
es el padrón de jugadores. Sumarlo ahí habría sido ensanchar un reporte por
inercia, no por una necesidad real.

`typecheck`/`lint` limpios, 358 tests verdes.

---

## 51. Fechas de calendario vs. instantes: el apto médico mostraba un día menos (2026-08-12)

Arranca de un apunte no bloqueante de Guardian Angel —el badge "Vencido" del
apto médico se calculaba contra `new Date()` en el servidor (UTC)— y al tirar
del hilo apareció que era la punta de algo más visible.

**El problema de fondo: dos cosas distintas tratadas igual.** Un cumpleaños o
el vencimiento de un apto médico son días del almanaque, no momentos en el
tiempo. Pero entran por un `<input type="date">` ("2026-08-12"), `z.coerce.date()`
los guarda como **medianoche UTC**, y a partir de ahí se los trataba como
instante. En una zona negativa como la de Colombia (UTC-5) eso rompía dos veces:

1. **Al mostrarlos.** `FechaLocal` formatea en la zona del navegador, así que
   `2026-08-12T00:00:00Z` se leía **"11 ago"** — un día menos del que la escuela
   había cargado. Peor: el modal de edición mostraba "12" (usa `slice(0,10)`
   sobre el ISO), así que la ficha y el formulario se contradecían en pantalla.
2. **Al compararlos.** El apto se marcaba vencido durante **todo su último día
   válido**, y desde la tarde anterior.

**El arreglo.** Se separan explícitamente las dos familias. `FechaLocal` queda
para INSTANTES (creación de un lead, inicio de un evento, una observación),
donde mostrar la hora del que mira es lo correcto. Nace `FechaCalendario` para
días del almanaque: formatea a partir de los componentes año/mes/día, sin
convertir zonas. Al ser determinista en servidor y cliente **no necesita
`"use client"` ni `suppressHydrationWarning`**, a diferencia de su hermana.

`src/lib/fecha-calendario.ts` (puro, testeado) concentra la regla: `aptoVencido`
compara días calendario en texto `YYYY-MM-DD` —que ordena igual como texto que
como fecha y no depende de zona— e `inicioDelDiaUTC` da el corte que necesita
la consulta agregada. El KPI del dashboard (`contarAptosMedicosVencidos`) pasa a
usar ese corte en vez de `new Date()`, así el contador y el badge de la ficha no
pueden contradecirse.

**Alcance medido, no asumido.** Se revisaron los 20+ usos de `FechaLocal`: la
mayoría son instantes legítimos y no se tocaron. Los mal tratados eran tres:
`aptoMedicoVence` (ficha del DT), `fechaNacimiento` (solicitudes) y
`objetivo.fechaLimite` (hub del jugador). `expiraEn` de los códigos de
invitación parecía candidato pero **no lo es**: se construye como
`Date.now() + días`, o sea un instante real, y ahí `FechaLocal` está bien.

**El primer intento se quedó a mitad de camino, y Guardian Angel lo marcó.**
`hoyISO` resolvía el día con `getFullYear/getMonth/getDate`, o sea la zona del
PROCESO — que en Vercel es UTC. Eso bajaba la ventana rota de ~29 horas a ~5
(el apto seguía figurando vencido las últimas horas de su día válido en
Colombia) y encima hacía que la ficha y el KPI pudieran contradecirse, que era
justamente lo que el cambio decía resolver. Peor: el test titulado "usa el día
local" inyectaba `ahora`, así que verificaba el parámetro y no el camino que
corre en producción.

Corregido haciendo la zona **explícita** (`ZONA_ESCUELA = "America/Bogota"`,
vía `Intl.DateTimeFormat("en-CA")`, que ya devuelve `YYYY-MM-DD`) en vez de
heredarla del proceso. Hoy es una constante porque la plataforma opera en un
solo país; el día que haya escuelas en otro huso pasa a ser campo de `Escuela`
y la firma ya recibe la zona por parámetro. `inicioDelDiaEscuela` se **deriva**
de `hoyISO` a propósito: así el contador agregado y el badge no pueden
responder distinto, y hay un test que lo fija recorriendo la franja horaria en
que UTC y Bogotá difieren.

También se actualizó **`AGENTS.md` §6**, que seguía diciendo solo "fechas en
cliente con `FechaLocal`". Sin eso el próximo que lea el contrato agarra
`FechaLocal` para un cumpleaños y reintroduce el bug — que es literalmente lo
que había pasado dentro de este mismo cambio con `fechaLimite`.

370 tests (eran 358), incluido uno que corre `hoyISO()` **sin inyectar** el
reloj, para cubrir el único camino que se usa de verdad.

---

## 52. Landing pública por escuela (2026-09-29)

Vitrina institucional en `/e/[slug]`: escaparate de la escuela (marca, textos,
categorías, sedes) + contacto por WhatsApp/email/Instagram, **sin formulario**
ni captura de leads. Decisiones cerradas en `DECISIONES.md` #87–89.

Estados de la URL: slug inexistente o escuela inactiva → 404 (mismo response
en ambos casos, sin oráculo de enumeración); activa sin publicar →
"en construcción" con el nombre de la escuela y `noindex`; publicada → página
completa. `Escuela` suma `landingPublicada` (opt-in, `false` por defecto),
`landingTitular`, `landingDescripcion`, `landingHeroId` y los campos de
contacto (migración `landing_escuela`). El hero se elige de un catálogo
curado por la plataforma (`src/lib/landing-heroes.ts`, hoy gradientes
placeholder): la escuela nunca sube fotos propias para esta página — no hay
forma técnica de verificar consentimiento de un menor sobre una imagen, y la
página vive en el dominio de la plataforma.

El DTO público (`src/lib/mappers/landing-publica.ts`) es una whitelist
explícita: nunca expone jugadores, cartas, rankings ni fotos, y el escudo se
sirve como booleano (`tieneEscudo`) en vez de la key cruda de storage — la
imagen sale por la ruta pública `GET /api/archivos/escudo-publico/[slug]`
(activa únicamente, `Cache-Control: public, max-age=300`, rate limit 60/min
por IP). Edición solo para `ESCUELA_ADMIN` de su propio tenant, desde
`/escuela/branding`.

Encontrado y corregido por Gentleman Guardian Angel en la revisión previa al
commit: el DTO filtraba la key cruda de Supabase Storage (`logoUrl`) a
visitantes anónimos aunque la UI solo la usaba como booleano — reemplazada por
`tieneEscudo` (mismo patrón que `escuela.service.ts`). También se documentaron
las dos superficies públicas nuevas en `SEGURIDAD.md` y se sacó una consulta
redundante de `actualizarLandingAction` (la action pedía la escuela dos veces
para el slug del `revalidatePath`; ahora lo devuelve el propio servicio de
actualización).

---

## 53. Experiencia del DT: cuatro problemas de la prueba de producto (2026-09-30)

El dueño del producto probó el panel del DT y reportó cuatro fricciones. Cada
una se resolvió en su propio commit, con el estándar de `AGENTS.md` §6 bis.

**53.1 — "Hoy" deja arrancar la actividad directo.** Cada evento del día trae la
acción que corresponde a la fase de su sesión: **Iniciar sesión** (entra al Modo
Sesión), **Continuar sesión** (ya arrancó y no se cerró) o **Ver resumen**
(cerrada; el Modo Sesión no se reabre), más un acceso rápido a **Pasar lista**.
La lógica es pura y probada (`src/lib/eventos/hoy.ts`); se reusa la ruta
`/dt/eventos/[id]/sesion`, que ya arranca la sesión sola al entrar, así que no
hay una segunda ruta de inicio. Con varios eventos el día destaca el que está en
curso (o el próximo por iniciar). Sin nada pendiente hoy se muestra el próximo
evento con atajos, en vez de una pantalla vacía.

Causa raíz de "el Hoy se ve vacío": `eventosDeHoyDt` armaba el rango con
`setHours(0,0,0,0)`, es decir con la zona del proceso. En Vercel (UTC) un
entrenamiento a las 19:30 de Colombia (00:30 UTC) caía en "mañana" y
desaparecía. Ahora el rango sale del día de la escuela (`rangoDelDiaEscuela`,
`America/Bogota`). Además, la agenda del seed es relativa al día en que se
sembró, así que un día después "hoy" queda sin eventos: el estado vacío nuevo
cubre ese caso. Los botones que eran un `<Button>` dentro de un `<Link>`
(interactivo anidado) pasan a enlaces con `buttonVariants`.

**53.2 — "Pasar lista" no daba ninguna respuesta.** El formulario plano de
asistencia recargaba en silencio. Ahora `PasarListaForm` (`useActionState`,
contrato `ActionResult` + `mapError`) muestra contador vivo "X de Y presentes"
con barra, "Marcar todos / Desmarcar todos", botón deshabilitado con
"Guardando…", confirmación "Asistencia guardada: X presentes de Y." o el error
puntual, y un aviso "Hay cambios sin guardar." si el DT toca algo después de
guardar. `pasarListaDt` devuelve el resumen (presentes, total, omitidos) y ya no
sale en silencio cuando ningún jugador es del plantel. La lógica pura vive en
`src/lib/eventos/asistencia.ts` (con tests). El proyecto no tenía un toast: se
creó `MensajeAccion` (región viva en línea, pegada al botón) y `useEnvioAccion`.

Bug encontrado al verificarlo en el navegador: con `<form action>`, React 19
reinicia el DOM al terminar la acción y **desmarcaba visualmente** los checkbox
controlados mientras el estado seguía diciendo "4 de 5". Se resolvió enviando con
`onSubmit` + `startTransition`; queda documentado en `AGENTS.md` §5.

Auditoría de los demás formularios del DT con el mismo problema de envío
silencioso, todos corregidos en la misma entrega: **resultado del partido**
(`ResultadoPartidoForm`; avisa que volver a guardar vuelve a notificar a las
familias), **estadística individual** (`EstadisticasPartidoForm`, conserva lo
cargado ante un error), **cancelar evento** (estado "Cancelando…" y error en el
modal), **aprobar/rechazar solicitudes** (`SolicitudesLista`: confirmación
del resultado aunque la tarjeta desaparezca, y confirmación previa al rechazo) y
**fijar objetivo** (`ObjetivoForm`). Sus actions pasan a devolver `ActionResult`.
Los formularios de familia (`confirmarConvocatoriaAction`) quedan fuera del
alcance del DT y se registran en `PENDIENTES.md`.

Hallazgo del hook (Gentleman Guardian Angel), válido: `CierreSesion` usaba los
emojis del sistema (🟨 🟥 🟦) para las tarjetas, contra §6 bis. Se reemplazan,
también en `PartidoVivo` (tarjetas, gol y observación), por `TarjetaArbitral`
(tarjeta dibujada con los colores del tema) e íconos de `lucide-react`, con el
texto accesible que el emoji no daba.

**53.3 — "Eventos" no tenía entrada en el menú del DT.** `/dt/eventos` existía
(listado con filtros por tipo, estado y fechas) pero solo se llegaba desde el
calendario. Se agrega "Eventos" pegado a "Calendario", con un ícono propio
(`Goal`, registrado como `eventos` en `ICONOS`). El menú pasa a
`src/lib/nav/dt.ts` para poder probarlo: íconos registrados, rutas únicas y
una sola sección activa por ruta. `/dt/eventos/[id]` activa solo "Eventos" y
`/dt/calendario` solo "Calendario" (`esActivo` compara por segmento, así que
no hay doble resaltado). En móvil la barra inferior conserva sus 4 accesos de
siempre; "Eventos" entra en "Más". Hallazgo análogo, no tocado por alcance: el
panel de la familia tiene `/jugador/eventos` sin entrada de menú (ver
`PENDIENTES.md`); la escuela no tiene listado de eventos.

**53.4 — El alta de jugador no capturaba todo.** Caminos de creación mapeados:
(1) **DT** (`/dt/plantilla`, el único alta manual; 6 campos, sin ficha ni
acudiente), (2) **familia con código de invitación** (`registrarConCodigo`:
cuenta del padre + jugador PENDIENTE), (3) **vinculación a un hijo existente**
(`registrarPadreYVincular`), (4) **importación Excel** de la escuela
(`importarJugadores`, solo identidad) y (5) **importación de evaluaciones**,
que crea jugadores que no existen. La escuela no tenía alta manual. Se reemplaza
el alta del DT por un formulario por pasos —Datos del jugador · Ficha médica ·
Acudiente · Confirmar— compartido por DT, escuela y Súper Admin en soporte, con
validación en línea por paso (el mismo schema del servidor), todo lo no
obligatorio claramente opcional, pantalla de éxito con el código del jugador y
las credenciales del acudiente una sola vez. Servidor: `crearJugadorCompleto`
en una transacción, alcance de ficha por rol, consentimiento de salud, cuenta de
familia (o vínculo a una existente), `AuditLog` sin valores, rate limit. Sin
cambios de schema: todos los campos ya existían. Decisiones en `DECISIONES.md`
#90–93; `HABEAS-DATA.md` y `SEGURIDAD.md` actualizados. Tests: validador,
reglas puras, servicio (con la base simulada) y dos specs E2E nuevos.
Correcciones colaterales: `Modal` ahora respeta el ancho que se le pide (antes
`max-w-md` ganaba siempre) y `fechaNacimiento` ausente ya no se coerciona a 1970.

---

## 54. Los E2E no estaban aislados: escribían en `public` (2026-09-30)

Descubierto al verificar el punto 53: dos corridas de `npm run test:e2e` habían
borrado y resembrado los datos de `public` (los eventos demo creados a mano
desaparecían) mientras el schema `e2e` quedaba **vacío**. El aislamiento de
`d781196` no funcionaba: `?schema=` en la URL lo lee la CLI de Prisma (por eso
las tablas sí se creaban en `e2e`), pero `@prisma/adapter-pg` lo ignora; el
schema solo se respeta como opción (`new PrismaPg(cfg, { schema })`). La app y el
seed abrían la conexión sin esa opción y escribían en `public`. La suite pasaba
en verde, pero contra los datos reales de desarrollo.

Corrección: `opcionesPgDesdeUrl` (`src/lib/db-schema.ts`, con tests) traduce el
`?schema=` de la URL a esa opción y se usa en `src/lib/db.ts` y `prisma/seed.ts`.
Sin `?schema=` (producción, desarrollo normal) o con `public` devuelve `{}`:
nada cambia. Verificado: tras la corrección la corrida E2E (11/11) puebla `e2e`
(98 eventos, 8 usuarios) y deja `public` intacto. Quedan `scripts/*.ts` y
`prisma/seed-prod.ts` con `new PrismaPg({ connectionString })` sin la opción: no
participan de los E2E y nunca se apuntan a un schema distinto.

---

## 55. Íconos: set propio en observaciones y Phosphor en el menú (2026-09-30)

- Las observaciones rápidas del DT dejan los emojis del sistema por íconos
  propios de fútbol sobre un círculo teñido (verde positivo / ámbar atención).
- El menú (`Sidebar` y `TabBarMovil`) migra de Lucide a Phosphor; el ítem activo
  va en `duotone`. Dependencia nueva: `@phosphor-icons/react`.
- Decisión y descartes en DECISIONES.md #94.

## 56. Portadas ilustradas de la landing y 404 propio (2026-09-30)

- El catálogo de portadas pasa de 5 degradados a 7 ilustraciones vectoriales
  propias (cancha, atardecer, estadio de noche, líneas, vestuario, portería,
  balón), sin personas, teñidas con la marca de cada escuela. El arte de las
  escenas con texto encima se dibuja a los costados: el centro queda libre para
  el titular, y una viñeta garantiza la lectura.
- `not-found.tsx` general y `/e/[slug]/not-found.tsx` con la pantalla de la marca
  (`PaginaNoEncontrada`), `noindex` y el mismo mensaje para escuela inexistente
  o inactiva.

## 57. Auditoría QA externa: dos fixes y docs al día (2026-10-18)

- Se corrió una auditoría QA + documentación (prompts en `docs/auditoria/`) y
  se verificó cada hallazgo contra el código antes de aceptarlo: dos tenían la
  severidad inflada y dos ya estaban en `PENDIENTES.md`.
- **Fotos de menores**: `/api/archivos/foto/[jugadorId]` dejaba al
  `SUPER_ADMIN` leer cualquier foto con consentimiento sin sesión de soporte
  (contradecía M2). El permiso pasa a `puedeVerFoto()`
  (`src/lib/foto/permisos.ts`), que reusa `assertTenant`; test en
  `tests/unit/foto-permisos.test.ts`. La ruta dejó de responder
  `Access-Control-Allow-Origin: *`: `cabecerasCorsFoto` (`src/lib/foto/cors.ts`)
  refleja solo el origen propio, que alcanza para exportar la carta a PNG
  (`crossOrigin="anonymous"`). El escudo autenticado hace lo mismo.
- **Evaluación del DT**: `EvaluationForm` pasa de `<form action>` a
  `onSubmit` + `startTransition`; un error del servidor ya no borra las
  medidas cargadas en cancha (AGENTS.md §5).
- **SEGURIDAD.md**: la CSP vive en `src/proxy.ts` (no en `next.config.ts`), el
  rate limit de leads es 8/h en todo el documento y el checklist suma egreso,
  descuento, concepto de cobro, rangos de categoría y landing.
- Pendientes nuevos (datos legales, `.env.example`, fecha de contactos) en
  `PENDIENTES.md`.

## 58. Protección contra tráfico abusivo (2026-10-18)

- Diagnóstico: el rate limit existía solo en acciones sensibles. Sin tope:
  visitantes sin sesión (cada visita ejecuta función + consulta la base), los
  7 exports Excel, fotos, escudos, comprobantes y mensajes.
- `src/proxy.ts` (lógica en `src/lib/limite-publico.ts`): 600 req/min por IP a
  visitantes sin sesión; 429 con `Retry-After`. Con IP desconocida no limita.
  Probado en vivo: de 650 peticiones desde una IP pasaron 600 y 50 recibieron
  429; otra IP y las peticiones sin IP no se vieron afectadas.
- `limitarRuta` (`src/lib/rate-limit-http.ts`) en exports (10/min), fotos
  (1200/min), escudos (300/min) y comprobantes (60/min), por usuario. Mensajes
  30/h familia y 120/h staff; `responderAction` pasa a `ActionResult` y el
  Composer muestra el motivo.
- El escudo autenticado (`/api/archivos/escudo/[escuelaId]`) llamaba al
  repositorio desde `app/api` y dejaba al SUPER_ADMIN leer sin sesión de soporte
  (el comentario decía que `/admin` lo mostraba; no es cierto). Ahora pasa por
  `escudo.service` con `assertTenant`. Se eliminó `marcarNotificacionLeidaAction`
  (código muerto que duplicaba a `marcarLeidaAction`).
- Revisión `code-review` (nivel alto) sobre este diff: se corrigió el mapa en
  memoria sin tope (fuga en VPS), el tope público demasiado bajo para IPs
  compartidas, el `catch` desnudo de `puedeVerFoto` y la validación de
  `IP_CLIENTE_HEADER`. Se descartó un hallazgo falso (el Composer ya enviaba
  con `onSubmit`).
- `ipCliente` acepta `IP_CLIENTE_HEADER` para el VPS detrás de Cloudflare; sin
  la env no cambia nada.
- `robots.txt` (`src/app/robots.ts`): bloquea API, paneles con sesión y pantallas
  de acceso; deja `/e/` abierto para que se vea su `noindex`. Excluido del
  matcher del proxy (antes recibía CSP y cookies de auth).
- Decisión: `/e/[slug]` se deja `force-dynamic` (cachearla cambia una regla de
  producto y no frena slugs al azar). Las capas externas (Firewall de Vercel,
  Spend Management) quedan en `PENDIENTES.md`.

## 59. Políticas de QA y manuales, y biblioteca de prompts (2026-10-19)

- `docs/politicas/POLITICA-QA.md`: la auditoría pasa a hacerse **a ciegas** (sin leer
  código ni docs), con cuatro fases, matriz de cobertura obligatoria, hallazgos
  `QAC-xxx` y un desenmascarado posterior que no edita el informe original.
- `docs/politicas/POLITICA-MANUALES.md`: manuales **módulo por módulo, control por
  control**, verificados ejecutando la app, con ficha obligatoria, tabla de frescura y
  reglas de privacidad en las capturas. Los binarios generados no se versionan.
- `docs/prompts/`: biblioteca de prompts (P01-P09) con índice y lanzadores. Los
  prompts anteriores de `docs/auditoria/` se movieron ahí (P03, P05).

## 60. Caché de la landing, sitemap, fechas, formularios con respuesta y Política (2026-10-19)

- **`/e/[slug]` en caché de 60 s** (antes `force-dynamic`: cada visita ejecutaba una
  función y consultaba la base). `invalidarLandingsPublicas()`
  (`src/lib/landing-cache.ts`) la invalida al instante cuando una acción cambia
  nombre, escudo, categorías, sedes, texto de la landing o activa/desactiva la
  escuela; si algún camino la olvidara, el techo es de 60 s. No cubre slugs al azar.
- **`sitemap.xml`** con la portada, `/legal` y las landings activas y publicadas
  (consulta cross-tenant marcada, solo slug); `robots.txt` lo apunta. La URL base
  sale de `AUTH_URL`.
- **Fechas de las planillas.** Los siete exports formateaban con `date-fns` en la zona
  del servidor (UTC en Vercel): un cumpleaños o un partido de noche podía salir un día
  corrido y el nombre del archivo, con la fecha de mañana. Ahora usan
  `diaDeISO`/`diaEscuelaDe`/`instanteEscuelaTexto` (hora de Bogotá).
- **Respuesta visible** en convocatoria de la familia, desactivar código (con
  confirmación), sedes, canchas y branding (`ActionResult` + `useEnvioAccion` +
  `MensajeAccion`). "Eventos" entra al menú de la familia (`src/lib/nav/jugador.ts`),
  en "Más" en el celular para no sacar a Pagos ni Mensajes de la barra.
- **Aceptación de la Política en el primer ingreso** (rol JUGADOR): `/aceptar-politica`,
  `politica.service` (sellado atómico e idempotente, auditoría `POLITICA_ACEPTADA`),
  compuerta en el layout leyendo de la base. El texto vive en un solo componente
  (`TextoPolitica`) compartido con `/legal`. Las cuentas demo del seed quedan aceptadas.
- Verificados 10 hallazgos pendientes de Gemini (`docs/auditoria/VERIFICACION-2026-10-19.md`).
- Quedó creada la biblioteca de prompts y se registró el checklist de lanzamiento
  en `PENDIENTES.md`.

## 61. Manuales: Word y PDF por rol desde un generador único (2026-10-19)

- La corrida de manuales produjo fichas `.md` de solo cinco módulos: el usuario final no puede
  abrirlas y cubrían menos del 10 % de las pantallas. La política pasó a v2: el entregable es un
  **Word y un PDF por rol**, con **cobertura total medida por una herramienta** y fichas con capa
  pública (sin nada técnico) y capa interna.
- `scripts/manuales/`: `inventario`, `cobertura`, `indice`, `optimizar-imagenes`, `build` y `word-actualizar`.
  Un solo generador lee las fichas (los cinco anteriores tenían el texto escrito dentro del script y
  no se podían mantener). Capturas: 22,3 MB a 4,5 MB. `--estricto` falla por cobertura, imagen
  faltante o fuga técnica.
- Hallazgo con Word real: `updateFields` y los campos `dirty` hacen que Word pregunte al abrir
  y, abierto automáticamente, se cuelgue. El índice se publica sin números y `manuales:word` los
  calcula con Word. Verificado que el índice coincide con las páginas reales.
- Las cinco fichas existentes se limpiaron de fugas técnicas (99 avisos a 0); la ficha de Mediciones
  dejó de reclamar rutas que no documenta. Cobertura real: 7/59 pantallas hasta cerrar P10.
- Orden del repositorio: `scratch/` ignorada para lo descartable (generadores viejos, capturas
  sueltas) y `docs/manuales/salida/` ignorada para lo generado; `scripts/` solo conserva
  herramientas que se mantienen.

## 62. Entorno de QA aislado y desatendido, y guardia contra borrados (2026-10-19)

- Se confirmó que la base del `.env` local es la misma que usa producción. Eso hacía peligroso que un
  agente (o una persona) probara escribiendo datos, y `db:reset` / `db:seed` borrarían los datos reales.
- `npm run qa:entorno` / `qa:detener` (`scripts/qa/`): app compilada en su propio build
  (`scratch/qa/next`, para no pisar `.next`) contra un **schema `qa`** recreado con `DROP SCHEMA` explícito;
  correo, Upstash y Supabase Storage deshabilitados; fotos en disco local; dos escuelas con sus usuarios
  demo; **el niño de marca** (`public/nino_carta.png`) como foto de los 27 jugadores demo, de modo que las
  cartas y los manuales no usan avatares ni rostros de menores. Una sola instancia a la vez; `qa:detener`
  solo termina el pid que registró.
- `src/lib/foto/almacenamiento-local.ts`: respaldo de disco para `storage.ts` si existe
  `ALMACENAMIENTO_LOCAL_DIR`; error si coexiste con `SUPABASE_URL` o corre en Vercel.
- Guardia de borrado (`scripts/guardia-borrado.mjs`): `db:reset` y todos los seeds que borran se niegan a
  correr contra el schema `public` salvo `PERMITIR_BORRADO_DE_BASE=1`; los schemas `e2e` y `qa` pasan sin
  más. Falla cerrada si no puede interpretar la URL.
- Se corrigió `seed-demo-evolucion.run.ts`, que ignoraba `?schema=` y escribía en `public` aunque la URL
  dijera `qa` o `e2e`.
- `manuales:build` guarda el manual anterior en `salida/<rol>/anteriores/` (últimas 5 copias por
  archivo) antes de sobrescribirlo. Los manuales de octubre (`salida/previos-2026-10-18/`) no los toca
  ningún script.
- Verificado por el orquestador: el candado bloquea con el `.env` real (exit 1) y los conteos de `public`
  (27 jugadores, 7 usuarios, 2 escuelas) no cambiaron antes ni después.

## 63. Parche de seguridad de dependencias (2026-10-22)

- `npm audit --omit=dev` marcaba **24 vulnerabilidades en producción (3 críticas, 12 altas)**. Producción corría
  Next 16.2.9; el aviso del 14-oct-2026 se corrige en 16.4.1+ (RCE por `use cache`, RCE al procesar SVG en la
  optimización de imágenes, denegación de servicio en Server Actions; y un bypass de proxy con Turbopack).
- Actualizado: **Next 16.2.9 → 16.4.2** (+ `eslint-config-next`), **next-auth beta.31 → 5.0.0-beta.32** (fijada
  exacta; corrige un fallo "fail-open" del objeto `auth` y un bypass de homóglifos en el correo), **sharp →
  0.35.5** (CVE de libvips/libheif) y **Prisma 7.8 → 7.10.1**, más `npm audit fix` de dependencias indirectas.
- Resultado: **24 → 5 en producción, 0 críticas**. Las 5 restantes son de `@imgly/background-removal` (corre en
  el navegador) y `exceljs`/`uuid`: sin exposición del servidor; ver PENDIENTES.
- Aplicabilidad real: no usamos `use cache` ni `next/image`, pero sí **29 archivos con Server Actions** (el DoS
  aplicaba) y el proxy de Next. Se parchea todo igual.
- Vigilancia: `.github/dependabot.yml` (PR semanal) y un job de CI que falla ante críticas en producción y corre
  los lunes. Las alertas de GitHub siguen desactivadas hasta que las active el dueño del repositorio.

## 64. Cuatro correcciones de seguridad de la auditoría (2026-11-16)

Hallazgos de una auditoría, verificados contra el código antes de corregir. Sin cambios de esquema ni
migraciones.

- **Límite de intentos de login por el endpoint de Auth.js (alto).** El tope vivía solo en las Server Actions
  (`login`, `ingresarConOtpAction`); `POST /api/auth/callback/credentials` y `/callback/otp` llegan al mismo
  `authorize` y el proxy excluye `/api`, así que bastaba pedir un token CSRF para adivinar contraseñas sin
  tope. Ahora el tope vive **dentro de los dos `authorize`** (`src/lib/auth/limite-login.ts`): IP+correo
  (contraseña 5/min, OTP 5/15 min, igual que antes) y un segundo tope **solo por correo** de **20 intentos
  cada 15 minutos** (≈1.900 por día), que no se esquiva rotando de IP. Los dos se evalúan antes de consultar
  la cuenta, así que la respuesta no revela si existe. La action ya no cuenta: traduce `LimiteIntentosError`
  (hereda de `CredentialsSignin`, `code` `demasiados_intentos`) al mismo mensaje de siempre, de modo que una
  persona que usa el formulario conserva sus 5 intentos y no se cuenta dos veces. Por qué 20: frena la
  fuerza bruta (las contraseñas además pasan el filtro de comunes) y deja holgura a una persona real, ya
  limitada a 5/min; el costo asumido es que un tercero que conozca el correo puede mantenerlo sin acceso por
  contraseña mientras siga enviando (ver los ajustes al final de esta entrada).
- **Modo Sesión escribía filas para cualquier id de jugador (medio).** `marcarAsistenciaUnitaria`,
  `registrarGolVivo` (anotador y asistente) y `fijarTarjetasJugador` validaban el evento pero pasaban el id del
  cliente al repositorio; un DT podía crear `Asistencia`/`EstadisticaPartido` de otra escuela o categoría y el
  cron de la curva movía el rating de ese jugador. Misma regla que ya tenían `pasarListaDt` y
  `cargarEstadisticasDt`, compartida en `exigirParticipantesDelEvento` (`participantes-evento.ts`): el id debe
  ser convocado del evento o jugador ACTIVO de su categoría en su escuela; si no, `NotFoundError` uniforme
  antes de escribir. `agregarConvocadoEnCancha` ahora exige además jugador ACTIVO. Misma clase, menor: el
  `canchaId` del formulario de eventos (crear y editar) se valida contra las sedes de la escuela
  (`obtenerCancha`, acotada por `sede.escuelaId`).
- **Sesiones que nunca se revocaban (medio).** El JWT dura 7 días y `getAuthContext()` —la puerta de todos los
  route handlers de `/api`— no verificaba que el usuario siguiera activo: un DT desactivado podía seguir
  descargando exports de menores y una cookie robada sobrevivía a un cambio de contraseña. Ahora el JWT lleva
  una **huella de contraseña** (SHA-256 truncado del hash vigente, nunca el hash; `huella-password.ts`),
  calculada en `authorize` y solo copiada por `config.ts` (que sigue siendo edge-safe). `getAuthContext()`
  lee al usuario una vez por request (`React.cache`) y devuelve `null` si no existe, no está activo o la
  huella no coincide; los route handlers responden como a un anónimo. `requireAuthContext` y
  `requirePanelUser` aplican la misma regla y mandan a `/api/salir` (con `/login` el proxy provocaría un
  bucle); el bloqueo de familias queda igual. Cualquier cambio de contraseña (propio, recuperación, temporal)
  invalida todas las sesiones anteriores; los tokens anteriores a este cambio no tienen huella y valen como
  inválidos: **todos vuelven a entrar una vez** tras el despliegue. Quien cambia **su propia** contraseña
  también vuelve a entrar en ese dispositivo (`signOut` + `/login?clave=1` con mensaje): se probó refrescar el
  JWT con `unstable_update` y no es fiable, porque al mutar cookies Next re-renderiza la página en la misma
  request y `auth()` lee el header `cookie` original contra la base ya actualizada (el e2e lo detectó: el
  render terminaba en `/api/salir`).
- **Un DT podía cambiar el estado de cualquier jugador (medio).** `cambiarEstadoSolicitud` comprobaba tenant y
  categoría pero no el estado ni dejaba rastro: se podía "rechazar" a un jugador ACTIVO o "aprobar" a uno
  inactivado/eliminado por la escuela. Ahora solo se resuelve una solicitud **PENDIENTE** (compare-and-set
  `where estado: "PENDIENTE"`); cualquier otro estado falla con `ValidationError`, y se audita
  `APROBAR_SOLICITUD` / `RECHAZAR_SOLICITUD`.
- Pruebas: `login-limite`, `sesion-revocada`, `sesion-modos` (ampliado), `evento-cancha` y `solicitudes-dt`
  (unitarias), y `08-sesion-revocada` (e2e: cambio de contraseña propia cierra todas las sesiones, con mensaje en
  `/login`; el endpoint de Auth.js corta el 6.º intento). `SEGURIDAD.md` actualizado.
- Ajustes tras la revisión independiente:
  - **`/api/salir` y los prefijos de cookie (bloqueante).** Sobre HTTPS Auth.js nombra las cookies
    `__Secure-…`/`__Host-…` y el navegador rechaza su borrado si el Set-Cookie no lleva `Secure`;
    `cookies().delete()` lo emitía sin `Secure`, así que en producción la sesión revocada sobrevivía y el
    usuario entraba en bucle guard ↔ `/api/salir` (existía antes, pero este cambio lo vuelve el camino
    normal). Ahora el borrado repite los atributos de cada cookie (`cookies-sesion.ts`), también para los
    fragmentos `.0`/`.1`. El borrado por `signOut` usa las opciones de creación de Auth.js y no se ve
    afectado. Prueba: `api-salir.test.ts` (atributos del Set-Cookie; el e2e va por HTTP y no ejercita
    los prefijos).
  - **`crearObservacion`** valida que el `eventoId` sea de la escuela y de una categoría del DT.
  - **`/bloqueado`** pasa por `requireAuthContext({ permitirBloqueado: true })` en vez de confiar en el JWT.
  - **`CambiarPasswordForm`**: se quitó la rama de éxito (la action siempre redirige) y se avisa antes de
    guardar que se cerrarán las sesiones.
  - **Tope por correo, redacción corregida:** un tercero que conozca el correo puede mantenerlo sin acceso
    por contraseña mientras siga enviando (~1,3 intentos/min desde una IP llenan el cupo); termina cuando
    para, y el código por correo tiene contador propio. Compromiso aceptado, números sin cambios.
  - Comentario de `verificarOtp` corregido (el tope vive en `authorize`).

## 65. Cobros: un solo camino para la plata (2026-12-17)

Del recorrido del ERP por rol salieron cuatro problemas de dinero. Cambios:

- **Un solo camino para cobrar.** "Cobrar" en Membresías crea un `Pago` aprobado, igual que la
  pantalla de Pagos. Desaparece el desplegable de estados; deshacer es **anular con motivo**.
  Una beca total (neto 0) se da por saldada sin pago.
- **Sin cuotas trabadas.** Una cuota pendiente con un pago aprobado activo (lo que dejaba el
  desplegable) se destraba anulando. No se corrigen datos por migración: la decisión es de la
  escuela.
- **Precio congelado** en cuotas pagadas o con pago encima. Cobrar y anular rechazan una pantalla
  desactualizada.
- **La bandeja y el historial dicen de qué jugador** es cada pago.
- **Datos de pago** (`Escuela.datosPago`, migración `20261217120000_escuela_datos_pago`): los
  escribe la escuela en Pagos y los ven sus familias.
- De paso: las fechas por defecto de los formularios de pago usaban el día UTC (rechazo por
  "fecha futura" después de las 19:00 en Colombia), y un error del servidor desmarcaba las
  cuotas elegidas. Reportar la última cuota no mostraba confirmación.
- Cobros anteriores al libro de pagos: siguen visibles; al anularlos, la fecha, el medio y la
  referencia quedan en el AuditLog.

## 66. Reportes contables y recibos (2026-12-17)

La escuela solo podía exportar la cuota por mes de la cuota; no había libro de caja, cartera ni
comprobante para la familia.

- **`/escuela/reportes`**: libro de caja (por fecha del movimiento), cartera por edades (al día
  de hoy, con contacto) y estado de cuenta. Excel (`/api/reportes-export`) e impresión.
- **Recibos numerados** por escuela (`Escuela.ultimoRecibo`, `Pago.numeroRecibo`, migración
  `20261218120000_recibos_numerados`, que numera lo ya aprobado). El número se asigna al
  aprobar, dentro de la transacción, y se conserva al anular. Lo que la versión anterior apruebe
  mientras dura el despliegue se numera con `scripts/backfill-recibos.ts`. Verificado en
  producción el 2026-12-18 con `--dry-run`: ningún pago quedó sin número.
- La misma migración pasa a día de la escuela los `pagadaEn` viejos guardados como instante (un
  cobro de la noche caía en el día, y a veces en el mes, siguiente).
- La familia ve en Pagos el estado de cuenta de cada hijo y sus recibos, incluidos los cobros
  que registró la escuela.
- Egresos ganó selector de mes (leía `?mes=` sin ofrecerlo).
- De paso: `Card` ignoraba `p-0`/`p-4` en toda la app (`cn` solo concatena clases), y el ranking
  decía "Heroe" sin tilde.

## 67. Informe de progreso del jugador (2026-12-17)

No había forma de mostrarle a una familia cómo cambió su hijo entre dos fechas.

- `/dt/jugadores/[id]/informe`, `/escuela/jugadores/[id]/informe` y `/jugador/informe`, con un
  mismo componente imprimible. Cartas "antes" y "ahora", puntajes, medidas, asistencia,
  partidos, logros, objetivos y comentarios visibles del DT.
- Compara al jugador solo consigo mismo. En las pruebas por tiempo, bajar es mejorar; una baja
  no se destaca en rojo, y un objetivo vencido sin cumplir no se muestra.
- No necesitó cambios de esquema. El comentario del DT es una observación visible para la
  familia, sin evento.
- CI venía en rojo por un aviso crítico de `cross-spawn` (transitivo); se actualizó el lockfile.
- Rediseño gráfico (2026-12-18): las tablas pasan a radar, curva de la media, fichas por prueba
  física y puntos "antes → ahora". SVG generado en el servidor (sin librerías) para que
  imprima igual que en pantalla; la geometría es pura (`src/lib/informe-graficos.ts`). La
  curva se dibuja en dos anchos porque una sola, achicada al celular, no se leía.

## 68. Dominio propio y SEO (2026-12-18)

- **Dominio:** `www.academiaelite.co` es el principal (sin `www` redirige). DNS
  en Namecheap; el correo (Private Email) no se tocó. `AUTH_URL` apunta al dominio.
- **SEO:** título y descripción propios, *canonical*, Open Graph/Twitter con
  imagen (portada estática; cada escuela genera la suya), JSON-LD, redirección
  308 de `academia-elite.vercel.app` (salvo `/api`, por los crons).
- **Portada:** la entrada pasó de framer-motion a CSS para que el titular se pinte
  desde el primer cuadro; imagen de la carta en WebP (160 → 34 KB); preguntas
  frecuentes y tres características más; contraste corregido en tema claro.
- **Medición:** punto de partida y seguimiento en [SEO.md](SEO.md).

---

## 69. Escuela demo para el lanzamiento (2026-12-18)

La demo publicada (`/e/elite`) tenía textos de otro país y fechas viejas. Se
reconstruyó en producción como **Club Deportivo La Cantera**: 24 jugadores, unas
diez semanas de entrenamientos y partidos, tres evaluaciones por jugador,
cobranza, gastos y comunicación, con las mismas cuentas y el mismo enlace.

- `scripts/demo/reconstruir.ts` borra y crea SOLO esa escuela, en una
  transacción; simula por defecto y contra la base real exige confirmación.
- Antes de ejecutarlo se sacó un respaldo completo y las otras escuelas quedaron
  intactas.
- La página pública de una escuela ya no muestra el enlace "Contacto" si no hay
  ningún contacto cargado.
- El respaldo lógico (`scripts/backup-db.ts`) omitía cinco tablas (conceptos,
  pagos y rangos físicos): se agregaron.

## 70. Tema claro perdido con "reducir movimiento" (2026-12-18)

Con esa opción activada en el celular, la portada y la ficha del jugador fallaban
al hidratar (React #418), se volvían a montar y perdían el tema claro.

- Causa: `useReducedMotion` de framer-motion lee la preferencia ya en el primer
  render del navegador, y el marcado de la carta y de `Reveal` dependía de ella.
- Arreglo: `src/lib/use-movimiento-reducido.ts`, que coincide con el servidor y
  aplica la preferencia después de hidratar.
- Prueba: `tests/e2e/12-movimiento-reducido.spec.ts`.

## 71. El color de la escuela no se aplicaba (2026-12-18)

El escudo y el nombre cambiaban, pero la navegación, las notificaciones y el
encabezado seguían en el verde por defecto, eligiera lo que eligiera la escuela.

- Causa: `--color-brand: var(--brand)` vivía en `@theme`, así que se resolvía en
  `:root` y el `--brand` del layout del tenant nunca llegaba a las utilidades.
- Arreglo: pasa a `@theme inline` en `src/app/globals.css`.
- Como la escuela puede elegir cualquier color, se conserva su tono y se acota su
  luminosidad según el tema (negro en tema oscuro daba 1,07:1; ahora todo color supera
  4,5:1). En tema claro el verde por defecto pasa a verse más oscuro.
- Pruebas: `tests/unit/marca-blanca.test.ts` y `tests/e2e/13-marca-y-portada.spec.ts`
  (contraste medido en el navegador, en los dos temas); verificado en el entorno QA con
  cuatro escuelas de colores distintos.

## 72. La portada enlaza el Instagram oficial (2026-12-21)

El pie de la portada enlaza `@academia_elite_lat` y la organización de los datos
estructurados lo declara en `sameAs`. La dirección vive una sola vez, en `SITIO`
(`src/lib/seo.ts`). El aviso de Search Console «Página con redirección» quedó explicado
en `SEO.md`: es la redirección intencional hacia `www`.

## 73. Desactivar una escuela ahora corta el acceso (2026-12-21)

Poner una escuela como inactiva solo cambiaba su portada pública y las métricas: su
administración, sus DT y sus familias seguían entrando y viendo datos de menores.

- El ingreso (contraseña, código y el automático tras registrarse) se rechaza. El
  motivo se explica solo a quien acierta las credenciales
  (`src/lib/auth/escuela-inactiva.ts`).
- Las sesiones abiertas dejan de valer en la siguiente petición, en páginas, acciones y
  `/api` (`src/lib/auth/session.ts`).
- Los códigos de invitación y de escuela de una escuela inactiva responden como
  inválidos y no crean cuentas.
- El SUPER_ADMIN y sus sesiones de soporte no cambian. Reactivar la escuela devuelve el
  acceso sin más pasos. Sin cambios de esquema.
- Pruebas: `tests/unit/escuela-inactiva.test.ts` y
  `tests/e2e/14-escuela-inactiva.spec.ts`.

## 74. Autorizar la foto exige el correo verificado (2026-12-21)

La autorización de la foto descansaba solo en la contraseña de la cuenta, que el
personal puede restablecer. Se suma una segunda prueba: el buzón del acudiente.

- Autorizar exige el correo verificado con un código enviado a ese buzón
  (`src/services/foto.service.ts`). Revocar siempre se puede y lo ya autorizado no cambia.
- Un restablecimiento hecho por el personal a una cuenta de familia anula la
  verificación. Un cambio de correo hecho por el personal también, y todo cambio de
  correo invalida los códigos enviados al buzón anterior.
- El perfil de la familia explica por qué no puede autorizar y permite pedir e ingresar
  el código ahí mismo.
- El consentimiento de datos de salud no cambia: lo sigue declarando quien da de alta.
- Una cuenta de familia solo cambia su propio correo cuando el actual está verificado,
  al pedir el cambio y al confirmarlo, y un restablecimiento del personal anula el que
  estuviera pendiente. «Mi cuenta» permite verificarlo ahí mismo; una dirección mal
  escrita la corrige el SUPER_ADMIN a pedido de la escuela. Los demás roles no cambian.
- Límite conocido: la verificación prueba el control del buzón, no la identidad de
  quien autoriza.
- Pruebas: `tests/unit/consentimiento-verificado.test.ts` y
  `tests/e2e/15-consentimiento-y-progreso.spec.ts`. Sin cambios de esquema.

## 75. «Quienes más progresan» en el ranking de la escuela (2026-12-21)

La escuela usa el ranking como control interno y solo veía quiénes tienen más OVR.

- `/escuela/ranking` (solo `ESCUELA_ADMIN`) muestra hasta 20 jugadores activos que
  subieron su OVR: primera contra última evaluación vigente de los últimos 6 meses, con
  el OVR guardado en cada una (sin bonus de asistencia). Indica cuántos quedan fuera por
  tener menos de 2 (`src/lib/progreso-ovr.ts`).
- La portada ya no dice «sin rankings entre niños»: dice que los niños y sus familias no
  ven comparaciones con otros niños.
- Pruebas: `tests/unit/progreso-ovr.test.ts` y
  `tests/e2e/15-consentimiento-y-progreso.spec.ts`.
- De paso: la matriz mensual de asistencia agrupaba con la hora del servidor, así que un
  entrenamiento de noche a fin de mes caía en el mes siguiente. Ahora usa el día de la
  escuela (`tests/unit/asistencia-mensual.test.ts`).

## 76. Estatura, peso, pie hábil y lesiones en la ficha del jugador (2026-12-21)

- **Pie hábil** (opcional, `Jugador.pieHabil`): en el alta, en la edición de la escuela
  y en la ficha del DT. Se ve en esas pantallas, en el perfil de la familia, en el
  encabezado del informe y como última columna del Excel de jugadores. No es dato de salud.
- **Estatura y peso** (`MedicionCorporal`): una fila por día de medición, con el último
  valor, el cambio desde el primero y el historial. Sin IMC ni interpretación médica.
  Los límites de digitación están en `src/lib/limites-medidas.ts`.
- **Lesiones** (`LesionJugador`): zona de una lista cerrada, descripción breve, inicio y
  regreso; separa activas y anteriores.
- Registran el DT, la escuela y la familia; la familia lo hace en «Perfil», con una
  tarjeta por cada hijo. Cada registro dice quién lo cargó; la familia solo corrige o
  elimina los suyos. Un registro erróneo se elimina y queda auditado.
- **La familia autoriza y carga los datos de salud.** En «Perfil» otorga (con correo
  verificado) o retira la autorización y edita la ficha médica y el contacto de
  emergencia. Solo la cuenta de familia puede otorgarla (ver §78); la escuela ve en la
  ficha si la familia decidió y no tiene casilla ni botón.
- Datos de salud: sin autorización de la familia no se registran ni se muestran, y no
  van en informes ni planillas. La política pasa a la versión 1.2 y nombra los datos de salud,
  que antes no figuraban en su listado.
- Migración aditiva `20261221120000_ficha_fisica_lesiones`, generada sin conexión.
- De paso: en el celular la barra de navegación inferior se pintaba sobre el borde de
  todos los modales (ambos en `z-50`); `Modal` queda por encima.
- Pruebas: `tests/unit/ficha-fisica-*.test.ts`, `tests/unit/salud-familia-servicio.test.ts`
  y `tests/e2e/16-ficha-fisica.spec.ts`.

## 77. Datos de salud: re-autorización, borrado, clave temporal, privacidad bloqueada y base local (2026-12-21)

- **Todas las familias vuelven a autorizar.** Una autorización solo vale si la decidió
  la familia (`src/lib/salud-autorizacion.ts`); lo que había declarado la escuela queda
  sin efecto y los datos se conservan ocultos. No hay migración que borre ni anule nada.
  La familia ve el aviso en Inicio y en Perfil.
- **Borrado del historial de salud** (solo `SUPER_ADMIN`, a pedido de la familia):
  ficha médica, mediciones y lesiones de un jugador, con sesión de soporte con
  escritura, motivo, confirmación explícita y auditoría sin contenidos.
- **Clave temporal de un solo uso** (`User.debeCambiarClave`, migración
  `20261221140000_clave_temporal`): quien la recibe (alta o restablecimiento) debe
  crear la suya en `/cambiar-clave` antes de ver nada; `/api` queda cerrado.
- **Cuenta bloqueada:** `/bloqueado/privacidad` permite retirar las autorizaciones
  de foto y salud, sin mostrar ningún otro dato.
- **Avisos en la app** a la dirección de la escuela y a los entrenadores de la
  categoría cuando la familia cambia la ficha médica o retira la autorización, sin
  datos de salud en el texto.
- **Base local.** Los E2E y QA ya no tocan la base de `.env`: usan un PostgreSQL
  propio (`.pg-local/`, solo `127.0.0.1`) y se niegan a correr contra otro host.
  `npm run dev:local` abre la app contra una base de desarrollo que conserva los
  datos y solo siembra cuando está vacía.
- **Respaldo:** `scripts/backup-db.ts` omitía `MedicionCorporal` y `LesionJugador`
  y fallaba justo cuando había migraciones pendientes. Ahora la lista sale del
  cliente generado (test guardián), lee con SQL dentro de una transacción de solo
  lectura e informa las tablas que todavía no existen.

---

## 78. Solo la familia autoriza, y la escuela confirma a quien se vincula (2026-12-21)

- **Autorización de salud solo desde la cuenta de familia.** Se quitó de la ficha
  médica de la escuela, del alta y de los servicios. El contacto de emergencia sigue sin
  necesitar autorización. La regla efectiva es `autorizaDatosSalud` **y**
  `saludDecididaPorFamiliaEn`, en un solo lugar; así no hizo falta una migración que
  anulara casillas mientras el código anterior seguía sirviendo (se eliminó la
  `20261221130000`, nunca aplicada en producción).
- **Vínculo por confirmar** (`Jugador.vinculoPorConfirmarDesde`): quien se vincula con
  el código a un jugador que ya existía no ve **nada** de él (carta, perfil, foto,
  estadísticas, informes, progreso, objetivos, asistencia, logros, agenda, mensajes,
  avisos, pagos, autorizaciones) hasta que la **dirección** de la escuela lo confirme;
  el entrenador no puede. La cuenta solo ve la espera (`/esperando-confirmacion`), su
  contraseña, la verificación de su correo y el cierre de sesión. La escuela recibe un
  aviso, ve la lista en Jugadores y en el panel, y confirma o rechaza con auditoría.
  Rechazar quita el vínculo; la cuenta se desactiva solo si no le queda otro jugador
  (no se borra). Los hijos ya confirmados siguen visibles. La regla está en
  `src/lib/vinculo.ts` y `tests/unit/vinculo-guardian.test.ts` falla si aparece un
  camino que no pase por ella.
- Solo se confirma una cuenta con el **correo verificado**. Una cuenta desactivada solo
  por un rechazo vuelve a intentarlo desde el registro, con su contraseña o recuperándola
  por correo (`User.desactivadaPorRechazoEn`, migración aditiva
  `20261221160000_vinculo_rechazado`); al ingresar se le explica el motivo. El reintento
  guarda la contraseña de nuevo, tiene un tope por cuenta y la marca del rechazo cae
  solo si la plataforma cambia `activo`.
- **Entrenador y cuentas de familia:** reinicia la contraseña solo si todos los hijos de
  la cuenta son de sus categorías, y ya no puede vincular jugadores a cuentas existentes.
  Si la administración suma un hijo a una cuenta con el correo sin verificar, la
  contraseña anterior, las sesiones y las solicitudes pendientes se anulan y se entrega
  una temporal nueva, con la auditoría en la misma transacción.
- **Declaración de acudiente** obligatoria en los dos registros de familia, además de la
  aceptación de condiciones y Política; se guarda con fecha y versión
  (`User.declaracionAcudienteEn/Version`). El texto es un borrador para revisión legal.
- Un formulario de ficha abierto antes de un cambio del otro lado ya no lo pisa: avisa
  que hay que reabrirlo.
- Con correo sin verificar, la cuenta de familia no ve ni edita datos de salud (retirar
  la autorización sí se puede).
- Borrado de salud y su auditoría en una transacción; los avisos a la escuela se
  escriben junto con el cambio de la familia.
- La base local nunca borra un cluster existente. La receta de restauración del respaldo
  nombra las columnas (con `SELECT *` fallaban las obligatorias nuevas).
- Migraciones aditivas: `20261221140000_clave_temporal` y
  `20261221150000_vinculo_y_declaracion`.
- **Verificar el correo de una familia crea una contraseña nueva** (servidor): rechaza
  si falta, es común o igual a la actual; transacción única con el gasto del código;
  cierra todas las sesiones y lleva a iniciar sesión con un mensaje. Cubre el aviso del
  panel, la cuenta, la foto y la espera; fijar la contraseña con el código (`/recuperar`)
  ya la creaba y verificaba, y el ingreso con código de un solo uso (`/codigo`) ni
  verifica ni cambia la contraseña. La cookie
  `ae_prueba_clave` quedó nombrada en la Política, que pasa a la versión 1.3. E2E
  nuevo `19-verificacion-clave-nueva` y `15` adaptado.
- **Cierre de la revisión final:** reactivar la cuenta rechazada exige el hash leído (no
  pisa una recuperación hecha en el medio); la cookie `ae_prueba_clave` queda descrita tal
  como se guarda; fijar la contraseña con el código rechaza la misma contraseña en una
  familia, corre en una transacción y no gasta los intentos de otro tipo de código; la
  plataforma solo borra la marca del rechazo cuando cambia `activo`, y reactivar una cuenta
  anula su contraseña (se restablece con el flujo de siempre).

## 79. Familias con más de un hijo: selector y sumar otro hijo (2026-12-21)

- **Selector de hijo** (`SelectorHijo`, en el layout de `/jugador`, solo con 2+ hijos
  confirmados): «Viendo a» + un botón por jugador. La elección se guarda en la cookie
  `jugador_activo` (HttpOnly, `/jugador`) y **se valida en cada página** con
  `resolverHijoActivo` contra los hijos confirmados de la sesión; un valor ajeno, viejo,
  inexistente o por confirmar cae al primer hijo sin error. La acción
  `elegirHijoActivoAction` aplica la misma regla y contesta igual en todos los casos
  inválidos. Una cuenta bloqueada por mora no lo ve (solo tiene Mensajes y Pagos).
- **El panel sigue al hijo elegido:** inicio, calendario y eventos (solo la categoría de
  ese hijo: `listarCalendarioJugador` y `listarEventosJugador` reciben el id), logros,
  fondos, progreso, perfil (foto y avatar; las tarjetas de salud siguen siendo una por
  hijo) e informe (parte del hijo elegido). Pagos, estado de cuenta, mensajes (con el
  nombre del jugador en cada hilo; la conversación nueva parte del elegido) y Mi cuenta
  son de la cuenta: muestran a todos y no llevan selector. Una cuenta con un solo hijo
  no ve nada distinto.
- **Sumar otro hijo** (`/jugador/cuenta`): `solicitarVinculoDeOtroHijo` crea un vínculo
  **por confirmar** sobre un jugador de la **propia escuela** de la cuenta. Exige el
  correo verificado y al menos un hijo confirmado como acudiente, admite hasta 3
  pendientes, guarda la declaración de acudiente (fecha y versión, ahora también en
  `Jugador.declaracionAcudienteEn/Version`, migración aditiva
  `20261221170000_vinculo_otro_hijo`), deja `SOLICITAR_VINCULO` en la auditoría y avisa
  a la dirección (no al entrenador). La lista de vínculos de la escuela marca «Cuenta
  existente» y muestra los hijos que ya tenía. Confirmar y rechazar son los de siempre:
  rechazar a una cuenta con hijos la deja activa y borra la declaración del jugador.
- **Código como secreto enumerable:** tope por cuenta (5 por hora, 15 por día) y por
  conexión (15 por hora), contado aunque acierte; respuesta única ante un código
  desconocido, de otra escuela o ya vinculado a otra cuenta; escritura con
  compare-and-set acotada a la escuela, que además revalida la cuenta y el tope dentro
  de la transacción.
- Pruebas: unit `hijo-activo`, `hijo-activo-accion`, `eventos-hijo-activo`,
  `sumar-hijo-servicio`, `sumar-hijo-repositorio`, `sumar-hijo-accion` y ajustes en
  `vinculo-servicio`, `vinculo-guardian` y `alta-jugador-servicio`; e2e nuevo
  `20-dos-hijos`.
- **Revisión posterior (7 ajustes):**
  - «Acudiente» exige un hijo ACTIVO con el vínculo confirmado (puerta del servicio,
    revalidación dentro de la transacción y marca «Cuenta existente» de la escuela).
  - El pedido toma el candado de la fila de la cuenta antes de contar pendientes, así el
    tope aguanta pedidos simultáneos (probado con un doble que serializa de verdad); el
    código desconocido y el ya vinculado hacen el mismo trabajo que el válido.
  - Informe: sin selector global (tiene sus fichas), muestra a quién; perfil rotula la
    foto/avatar del elegido y las tarjetas de salud de cada hijo; el detalle de un evento
    sigue al hijo elegido si es de esa categoría.
  - Datos inconsistentes: `resolverHijoActivo` ignora hijos de otra escuela y no lanza, el
    layout no se rompe y Mi cuenta siempre carga. Nueva acción para que la familia retire
    su propio pedido pendiente.
  - La cookie `jugador_activo` se borra al cerrar sesión (y al cambiar la clave) y su
    `Secure` sale del request/entorno (`conexion-segura.ts`).
  - Pendiente documentado: límites de intentos en memoria sin Upstash.
  - Corrección: la confirmación de «Cancelar solicitud» vivía en la fila del pedido, que
    desaparece al refrescarse la pantalla, y el mensaje se iba con ella. El resultado de
    cancelar y de pedir se guarda ahora a nivel de la tarjeta (`SumarOtroHijo`), que no se
    desmonta; la prueba e2e comprueba que el pedido salió de la lista y la confirmación
    sigue visible.

---

## 80. Las inscripciones de un entrenador las confirma la dirección (2026-12-21)

- **Vínculo por confirmar en el alta del DT:** `crearJugadorCompleto` pasa `porConfirmar` a
  `crearJugadorConFamilia` cuando el rol de la sesión es `DT`: la cuenta creada queda solo
  como acudiente (`padreUserId`, sin `cuentaUserId`) con `vinculoPorConfirmarDesde` y
  `vinculoInscritoPorId`, y los avisos a la dirección se crean en la misma transacción. La
  escuela y la plataforma en soporte siguen igual. Migración aditiva
  `20261221190000_vinculo_inscripcion_entrenador`.
- **Correo propio vetado:** `lib/correo-normalizado` (minúsculas, sin `+etiqueta`, puntos y
  `googlemail.com` de Gmail) y comparación con el correo del entrenador; mensaje neutro.
- **Lista de la dirección:** «Inscripción de un entrenador» con su nombre (sin datos de
  salud); confirmar sigue exigiendo el correo verificado y rechazar solo desactiva la cuenta
  si no le queda otro jugador. La familia no ve el código del jugador ni cancela ese vínculo.
- **Resultado del alta:** el entrenador ve que la dirección debe confirmar y que ya se le avisó.
- Pruebas: unit `correo-normalizado`, `alta-jugador-servicio` (vínculo por confirmar, aviso,
  correo propio), `vinculo-servicio` (inscriptor, espera sin código) y `sumar-hijo-repositorio`;
  e2e nuevo `21-inscripcion-entrenador`.

## 81. Hallazgos del recorrido de la plataforma (2026-12-22)

Se corrigen los 19 hallazgos del recorrido grabado para redes (tableta 820 px y celular 390 px).

- **Desborde horizontal (H1–H4):** causa raíz en `PanelShell`: el `<main>` era un hijo flex sin
  `min-w-0`, así que crecía hasta la tabla más ancha y desbordaba toda la página. Con `min-w-0`
  las tablas se desplazan DENTRO de su tarjeta. Medido (`scrollWidth`/`clientWidth`) a 390 y 820
  px: membresías, reportes, ranking, pagos, códigos, DTs, branding, morosos, plantilla, mensajes
  del DT y de la familia, ficha del jugador con 4+ evaluaciones, detalle de evento y pagos de la
  familia: todos sin desborde.
- **Encabezados que se pisaban (H5):** el bloque título + botones de plantilla, mensajes (DT y
  familia), códigos y DTs hace `flex-wrap`. **Registrar un pago (H6):** medio, monto y
  referencia en tres columnas iguales y el comprobante en su propia fila, con `aria-label`.
- **Modo Sesión:** al guardar una observación la hoja se cierra y aparece «Observación guardada
  para X» (región viva, 4 s) fuera de la hoja y ARRIBA, para no tapar el guardado de la
  siguiente observación; cada guardado reinicia el plazo (H10). El cronómetro ya no usa `Date.now()` en el
  inicializador de `useState`: el servidor y el navegador pintaban segundos distintos
  (hydration mismatch #418), React remontaba el árbol y se perdía `data-tema` del `<html>`,
  que explica el tema oscuro aislado (H7). Además muestra `h:mm:ss` desde la primera hora (H9).
  «Ajustar y arrancar» se reforzó (H8): revalida el detalle, «Hoy» y el calendario y, si el
  servidor falla o la red cae, deja el aviso abierto con el motivo y el botón libre. Lo mismo si
  falla el arranque automático del cronómetro: banner con «Reintentar». La causa raíz del
  hallazgo NO se reprodujo (con reloj real el ajuste ya funcionaba); queda en `PENDIENTES.md`
  como «sin reproducir».
- **Detalle del evento cerrado (H11):** nueva tarjeta «Resumen de la sesión» con presentes,
  justificados y ausentes (sobre la asistencia marcada, incluidos los sumados en cancha), la
  nota de cierre y las observaciones con su nombre y si eran visibles para la familia.
- **Re-evaluación (H12):** si el jugador ya tiene carta, el botón dice «actualizar carta» y el
  resultado «¡Carta actualizada!»; «¡La carta nació!» queda solo para la primera.
- **Pagos de la familia (H13, H14):** tras reportar la última cuota solo se ve la confirmación;
  el monto del medio único se llena con la suma de las cuotas marcadas (sin pisar lo que la
  familia ya escribió) y el desajuste dice cuánto falta o sobra.
- **Textos (H15–H17):** voseo y «acá/allá» pasados a «tú» y «aquí» en todo `src` (correos,
  Excel del simulador, avisos, vacíos), sin «(Sprint 4)» en códigos, sin «tenant» ni
  «white-label» en branding y descripción de la escuela demo sin «Córdoba» (solo la semilla).
- Pruebas: unit `cronometro` (formato y primer render `--:--` sin leer el reloj),
  `detalle-evento-dt` (resumen sobre asistencia marcada, observaciones por escuela y evento,
  evento ajeno = 404, la familia solo ve las visibles), `observacion-repositorio`,
  `monto-sugerido` (autollenado, redondeo a 2 decimales, monto escrito a mano intacto) y
  `evaluacion-textos`; e2e 05 exige (sin condicional) la confirmación de la observación.
- Sin cambio de código (registrados en `PENDIENTES.md`): H18 (la fórmula es la documentada) y
  H19 (calidad del recorte, es del archivo de la imagen).

---

## 82. Defectos vistos al grabar la aplicación (2026-12-22)

- **Fechas:** la lista de egresos mostraba un día menos (`FechaLocal` sobre un día de almanaque);
  era el único sitio donde se veía el error. De la misma familia se corrigieron: una celda de
  fecha de Excel se corría un día al importar en un servidor al oeste de UTC; el anuncio con
  vencimiento caducaba según la zona del servidor (19:00 de Colombia en producción); la ventana
  de un logro perdía su último día; y los filtros «desde/hasta» de eventos usaban la zona del
  proceso, igual que los de la auditoría.
- Efecto transitorio: los anuncios guardados antes del arreglo vencen a las 18:59 (Colombia) de su
  último día; no se hace backfill.
- **Contraste en tema claro:** las estadísticas de la carta grande salían casi blancas porque
  `text-base` no es un tamaño sino el color del fondo. Además, placa bajo las estadísticas
  (`src/lib/cartas/materiales.ts`) y todo `text-<nivel>` se oscurece en claro (ranking, «?» de
  la convocatoria, demás textos). Los rellenos y materiales conservan su color.
- **Cartas chicas y medianas:** la foto pasa de 30×40 a 54×72 px (104×139 en la mediana) y el
  avatar deja de salir recortado y de estirar la carta fuera de la proporción 3:4.
- **Ranking a 390 px:** categoría, nivel y evaluaciones bajan bajo el nombre; OVR y «Cambio»
  quedan a la vista. Egresos y staff caben sin desplazar: las columnas secundarias bajan bajo la principal.
- **Confirmaciones:** guardar o eliminar un egreso y agregar, editar o eliminar staff responden
  en pantalla.
- **Textos:** plurales (`src/lib/plural.ts`), «Semana del…» sin mayúsculas indebidas, «Héroe»
  con etiqueta central (historial, portada, Excel de evaluaciones) y «Cambiar: no asistirá».
- **Carta exportada:** la marca de agua mostraba un dominio que no es el del sitio (también
  corregido en HABEAS-DATA y DECISIONES) y ahora sale de `SITIO.dominio`; la foto ya no termina
  en borde recto: el mismo degradado de pantalla se hornea en la imagen al exportar.
- Un evento cancelado ya no se presenta como vigente: sale de «Próximo partido», la Agenda, el último partido y los
  próximos del calendario del DT. La familia lo sigue viendo marcado «Cancelado» en el calendario, el listado y el
  detalle. Tampoco admite respuesta a la convocatoria, lista, resultado, estadísticas ni Modo Sesión; abrir la sesión
  lleva al detalle y las marcas sin enviar se descartan con aviso.
- Un evento con resultado, estadísticas o lista registrada ya no se puede cancelar (la condición viaja en el mismo
  update). Los totales no cambian: lo registrado se sigue contando como antes (prueba: `eventos-cancelados`).
- La pantalla de la foto decía «Tu foto no sale del dispositivo», y no es cierto: en el dispositivo se recorta, se
  comprime y se quita el fondo, pero el resultado se sube y se guarda en privado aun sin autorización (el personal solo
  lo ve con ella). Texto corregido, y el aviso de fondo ya no dice que la foto se subió antes de confirmar.
- Pruebas unit: `carta-exportada`, `fecha-pantalla` (pantallas en zona de Colombia; límites de día con el servidor en
  UTC), `cableado-pantalla`, `textos-de-pantalla`, `contraste`.
- La exportación solo devuelve la foto anterior si nadie la cambió mientras tanto, y la carta del hub se monta de
  nuevo al cambiar de hijo (`key` por jugador).
- Revisión previa al commit: «Caducado» de un anuncio se decide en el servidor (`anuncios-vencidos`), la ventana de un
  logro se muestra con `FechaCalendario`, activar o desactivar un logro responde en pantalla y los símbolos sueltos
  (✓, ✗ y un emoji) pasan a íconos con texto para lectores de pantalla.
- Segunda pasada de la revisión (`revision-commit`): un `?page=` o un filtro inventado en la URL ya no rompe la
  página; cerrar dos veces una sesión no vuelve a avisar a las familias; guardar estadística sin jugadores válidos da
  error en vez de «guardada» (y en un partido sin convocatoria las correcciones del cierre ahora sí se guardan); las
  barras de bonus del perfil del DT llevan nombre y aguantan un tope 0; listas y estadísticas se guardan en una
  transacción.
- Si la foto de la carta no carga, descargar o compartir lo avisa; antes la carta salía sin la foto.
- Cerrar la sesión de un partido borraba los titulares ya marcados: un formulario
  que no envía la titularidad ahora la conserva. También: aviso al borrar un
  anuncio y tamaño de página fuera de las opciones en Usuarios.
- El personaje de marca de la landing pasa a llamarse siempre Matías García
  (decisión del dueño, anotada en `GUIA-DE-MARCA.md` §1).
- Una serie semanal perdía el último día elegido (desde las 19:00 en Colombia);
  ahora entra completo, con tope de 53 semanas. Además: `dt` antes de `dd` en tres
  resúmenes, siete títulos con `font-display` y `eventoId` validado con Zod.
- Quedó pendiente modificar la convocatoria después de crear el evento: resuelto en el hito 83.

---

## 83. Cambiar la convocatoria de un evento ya creado (2026-12-23)

- **Problema:** los convocados se elegían al crear el evento. Para sumar o quitar a alguien había
  que cancelarlo y crear otro, y todas las familias tenían que responder de nuevo.
- **«Editar convocatoria»** en el detalle del evento del DT (partidos y entrenamientos), hasta la
  hora de inicio y mientras no se haya abierto el Modo Sesión. Reglas en DECISIONES.md §128-130.
- El formulario envía solo lo que cambió, no la lista completa, y el repositorio
  (`editarConvocatoria`) escribe todo o nada con la fila del evento bloqueada: dos pantallas
  abiertas, una cancelación o el inicio de la sesión no se pisan. Sin cambios de base de datos.
- Al guardar, el DT ve qué cambió y qué jugadores no tienen una familia con cuenta, para avisarles
  él. La familia que abre un evento al que su hijo no está convocado ahora lo lee en pantalla.
- El contador de «Pasar lista» se calcula sobre la convocatoria actual.
- El panel de notificaciones se salía por la izquierda en el celular y cortaba el texto: ahora va
  de borde a borde. También se cierra con Escape y avisa si no pudo marcar como leída (antes el
  tilde volvía atrás sin explicación).
- **Sin señal la pantalla se perdía:** la campana refresca cada minuto en todos los paneles y, sin
  red, Next cae a una navegación del navegador, que deja la página de error. Ahora comprueba antes
  que el servidor responda (`src/lib/hay-conexion.ts`, DECISIONES §131) y las pestañas de fondo no
  refrescan hasta que se vuelven a ver.
- Pruebas: `editar-convocatoria` (unit) y `22-editar-convocatoria` (e2e).

## 84. Asistencia sin confirmar y detalles pendientes (2026-12-23)

- **La asistencia que nadie confirmó se perdía (grave).** El Modo Sesión mostraba a todos como
  presentes y el resumen del cierre los contaba así, pero solo se guardaba a quien el entrenador
  había tocado. Ahora se cuenta lo guardado, el cierre avisa a cuántos les falta y un botón los
  confirma de una vez (DECISIONES.md §132). Las sesiones ya cerradas no se corrigen solas.
- **Lista de asistencia:** ausente se marca con un toque, funciona con teclado (Enter y menú
  contextual) y explica que mantener presionado abre «llegó tarde» y «se retiró antes».
- **Sumar a un jugador en cancha** espera la respuesta: si el servidor lo rechaza o no hay señal, lo
  dice en la misma hoja. Antes aparecía en la lista aunque no se hubiera guardado.
- El cierre cuenta las llegadas tarde y los retiros marcados en la lista (mostraba cero hasta
  recargar).
- **Formulario de evaluación:** tocar el nombre de una medida lleva a su campo y cada grupo de notas
  se anuncia con su nombre. La plantilla distingue a la vista «Foto sin autorizar» de «Sin foto ni
  permiso», y la búsqueda de escuelas ya no distingue mayúsculas.
- **Carta:** el jugador ya no lee «Bajó a Plata» en rojo (§133). La ficha del entrenador explica por
  qué la familia ve otro OVR: su carta suma el MEN por asistir.
- **Jugador eliminado:** su ficha, sus observaciones y sus objetivos dejan de existir para el
  entrenador, aunque conozca la dirección (`esJugadorDelDt`).
- **«Empezar partido» o «Empezar entrenamiento»** en lugar de «Iniciar sesión», que se confundía con
  entrar a la cuenta. Con la sesión abierta dice «Continuar» también en el detalle del evento.
- **Montos con símbolo** («$250.000») en toda la aplicación, incluidos recibos y reportes.
- **Marcador invertido de visitante:** el detalle del evento (entrenador y familia) mostraba el
  resultado al revés que el listado: un partido ganado se leía como perdido. Ahora todas las
  pantallas usan `marcadorPropio` (`src/lib/eventos/localia.ts`), con el equipo propio primero.
- **Tarjetas en vivo:** si una tarjeta no se guarda, se deshace en pantalla y el motivo se ve dentro
  de la hoja del jugador (antes quedaba pintada y el error tapado).
- **Auditoría legible:** acción, persona, rol y escuela con su nombre (§134). El Excel respeta los
  filtros de la pantalla (antes descargaba todo). En la auditoría, una página que no
  existe muestra la última, y un filtro repetido o enorme en la URL ya no da error.
- «Volver a la plantilla», al terminar de evaluar, lleva a la plantilla. En el celular, el título de
  Plantilla queda separado de los botones y el buscador ocupa todo el ancho.
- Ya estaban resueltos desde el hito 82 y se quitaron de pendientes: confirmación al guardar una
  observación, resumen de la sesión cerrada, «Héroe» con tilde, insignia Plata y voseo.
- **Evaluar comprueba la escuela por dentro:** `evaluarJugadorCore` rechaza a un jugador o a un
  entrenador de otra escuela, sin depender de quien lo llama.
- «Editar evento» muestra el minuto real de inicio aunque no sea de 15 en 15 (una sesión reprogramada
  a las 18:37 dejaba el campo vacío).
- La transacción que crea la evaluación pasó del servicio al repositorio
  (`crearEvaluacionConStats`), sin cambios de comportamiento.
- Pruebas: `detalles-de-pantalla` y `auditoria-etiquetas` (unit); `05-sesion-entrenamiento`
  ampliada y `23-carta-y-ficha` (e2e).

## 85. Códigos por correo, cálculo diario y documentación al día (2026-12-23)

Salió de revisar los issues abiertos del repositorio (#32, #34, #35 y #41).

- **Códigos por correo:** un código se gasta en la misma escritura que comprueba si sigue vigente
  (`gastarCodigo`), dentro de la transacción que aplica su efecto (ingreso, contraseña,
  verificación o cambio de correo). Si no se pudo gastar, no se escribe nada (DECISIONES.md §137).
- Emitir un código nuevo y anular los anteriores es una sola transacción: un fallo a mitad ya no
  deja a la persona sin ningún código que sirva.
- El código de 6 dígitos sale de `randomInt` y los hashes se comparan en tiempo constante. El tope
  de 5 intentos vive en un solo lugar (`MAX_INTENTOS_CODIGO`).
- Si a alguien le toca un código que ya había recibido, la emisión ya no falla.
- **Usuarios (súper admin):** la búsqueda no distingue mayúsculas y un filtro repetido en la
  dirección ya no da error. Cambiar el correo de una cuenta anula sus códigos en la misma
  transacción.
- **Cálculo diario del MEN:** escribe por grupos de jugadores con el mismo bonus, no de a uno, y
  declara `maxDuration`. El resultado de cada jugador no cambia.
- **Documentación:** `ESTADO-DEL-PROYECTO.md` y `CURVA-DE-DESARROLLO.md` afirmaban cosas que ya no
  eran ciertas (el rendimiento «no alimenta nada», voseo pendiente, límites en memoria, versiones
  viejas). Se corrigieron y las cifras que envejecen se reemplazaron por dónde mirarlas.
- Pruebas: carreras en `consentimiento-verificado`, `curva-cron`, `usuarios-filtro` (unit) y
  `24-codigo-un-solo-uso` (e2e, contra PostgreSQL).

## 86. Build y pruebas de navegador en GitHub (2026-12-24)

Cierra el issue #42: hasta ahora los E2E dependían de que alguien los corriera a mano.

- Nueva tarea `navegador` en `.github/workflows/ci.yml`: compila en modo producción y corre los
  E2E contra un PostgreSQL 18 descartable, en cada push o pull request a `main` y cada lunes.
- **Sin secretos ni base real:** la base nace vacía con la tarea, `AUTH_SECRET` se genera en cada
  corrida, y sin claves los correos van a consola y los archivos al disco.
- Si una prueba falla, su recorrido queda guardado 7 días como archivo de la corrida. Un build roto
  ahora muestra su salida (antes solo decía que el servidor no arrancó).
- El workflow solo tiene permiso de lectura sobre el repositorio.
- **Primera falla que encontró:** con varios avisos importantes sin leer, la ventana «Avisos
  importantes» era más alta que la pantalla y «Aceptar» quedaba fuera. Ahora usa la ventana común
  (`Modal`, que además cierra con Escape) y se desplaza solo la lista. Si un aviso no se puede
  marcar como leído, lo dice en lugar de cerrarse en silencio. Prueba: `25-avisos-largos` (e2e).
- Queda pendiente que Vercel espere a las pruebas antes de publicar (`PENDIENTES.md`).

## 87. Avisos que sirven para niñas y niños (2026-12-24)

El aviso de convocatoria decía «Julieta fue convocado». El género es opcional en la ficha, así que
los textos dejan de depender de él:

- Convocatoria nueva o editada: «Julieta está en la convocatoria de …».
- Solicitud aprobada, en la pantalla del entrenador: «Se aprobó la solicitud de …. Ya está en la
  plantilla.»
- Las notificaciones que ya se enviaron conservan el texto anterior.

---

## 88. Cada evaluación guarda sus reglas y sus bonus (2026-12-24)

De cada carta se guardaba el resultado, el total de bonus y la versión de la fórmula. Si la escuela
cambiaba después una tabla de pruebas físicas, ya no se sabía con cuál se había calculado.

- `StatsCalculados` suma dos columnas opcionales: `reglas` (posición, tabla de pruebas físicas, peso
  de MEN, tope de bonus y cortes de nivel) y `bonusDetalle` (atributo, puntos y logro de cada bonus).
  Las devuelve el propio motor, así que no pueden diferir de lo calculado.
- La evaluación recién guardada y el informe dicen qué sumaron los logros: «Incluye +2 en PAS por
  logros».
- El informe avisa cuando entre las dos cartas cambió la tabla de pruebas físicas, la posición, el
  peso de la mentalidad o la fórmula: ahí los puntos no se comparan uno a uno, y no aparece «Donde
  más creció» ni la suba de la media.
- Las evaluaciones anteriores quedan sin registro y no se rellenan (DECISIONES §138).

---

## 89. Tanda de seguridad (2026-12-24)

Cierra los puntos de la auditoría #64 que se podían resolver en el código:

- **La sesión de soporte del súper admin dura 60 minutos.** Lo decide el servidor en cada petición;
  la pantalla muestra la hora de cierre y avisa cuando venció. Nace siempre en solo lectura: se quitó
  la casilla que permitía abrirla con escritura.
- **Las Server Actions no aceptan túneles de ngrok en producción,** solo en desarrollo.
- **Imágenes:** tope de 50 millones de píxeles (sharp permite 268) y un mensaje claro si la imagen no
  se puede leer. **Planillas:** se rechazan antes de abrirlas si se expanden a más de 30 MB, y se leen
  como mucho 100 columnas.
- **Sin `RESEND_API_KEY` en producción** ya no se escribe el correo (con su código) en el log, solo que
  faltó la clave. El entorno de QA lo pide a propósito con `EMAIL_EN_CONSOLA=1`.
- **Sin Upstash en producción** queda un error en el log. No se corta el arranque: el sitio funciona,
  pero los topes de intentos dejan de compartirse entre instancias.
- `PENDIENTES.md` se depuró: salieron los puntos ya resueltos y quedó un orden de trabajo.

---

## 90. Tanda de lo que la gente nota (2026-12-24)

- **Confirmaciones propias.** Los ocho `window.confirm` pasan a `useConfirmacion`
  (`src/components/ui/`): la pregunta dice qué se pierde, el botón dice el verbo, el foco arranca en
  la salida segura y Esc responde que no sin cerrar el formulario de atrás. Una regla de ESLint
  (`no-alert`) impide volver a usar las del navegador. Desactivar un precio o un descuento, que no
  se puede deshacer, y quitar el valor propio de una escuela ahora también preguntan.
- **Partido en vivo.** Cerrar la hoja de la asistencia guardaba el gol. Ahora lo descarta y lo dice;
  «Sin asistencia» quedó primero y a lo ancho.
- **Parámetros de la fórmula.** Una sola validación (`errorDeParametro`) para los valores globales y
  los de cada escuela: peso de la mentalidad de 0 a 1, umbrales de 1 a 99 y en orden, marcas dentro
  de lo físicamente posible y mínimo menor que máximo. Un campo vacío se rechaza (antes se guardaba
  como 0). Cada campo dice si se guardó, y todos se pueden editar aunque falte su fila en la base.
- **Simulador.** Una escuela sin categorías lo avisa y no ofrece una planilla con errores.
- **Fondos de carta.** Si el servidor rechaza un fondo (por ejemplo, un código repetido), el formulario
  conserva lo escrito.
- **«Reintentar» en las pantallas de error.** No respondía: Next 16.3 renombró la función que usa el
  botón. Se corrigió en las dos pantallas y una prueba avisa si vuelve a cambiar de nombre.
- **«Nuevo evento»** tiene cada etiqueta unida a su campo, y los títulos de página comparten la misma
  tipografía.

---

## 91. Tanda de velocidad (2026-12-25)

Medido antes y después en 25 pantallas de los cuatro paneles, con la app compilada, la base local y 20 ms
de demora por consulta para imitar la red:

| | Antes | Después |
|---|---|---|
| Consultas a la base (suma) | 636 | 478 |
| Consultas repetidas en una misma pantalla | 162 | 19 |
| Tiempo de respuesta (suma) | 6,6 s | 5,3 s |
| Inicio de la familia: tiempo | 455 ms | 293 ms |
| Inicio de la familia: JavaScript | 403 KB | 253 KB |

- **Una lectura por render.** Los hijos de la cuenta, la escuela, las categorías y la identidad de quien
  entró se leen una vez con `cache()` de React, y todos los componentes reciben el mismo `AuthContext`.
  Las acciones y las rutas de API siguen consultando siempre. Las dos consultas de `session.ts` pasaron a
  repositorios.
- **El menú ya no frena la página:** las notificaciones se piden en paralelo con el contenido.
- **Pantallas de carga.** Las secciones de cada panel viven en un grupo `(secciones)` (no cambia ninguna
  dirección) con un solo `loading.tsx`. Los detalles quedan fuera **a propósito**: con pantalla de carga, un
  recurso ajeno respondería 200 en vez de 404. Ahí avisa una barra fina (`BarraNavegacion`). Una prueba
  guardiana cuida la separación. Precargar los enlaces no suma consultas a la base.
- **Gráfico diferido:** su librería se descarga cuando el gráfico está por verse.
- **La carta ya no usa librería de animación:** la inclinación y el conteo son CSS y JavaScript propios.
- **29 formularios conservan lo escrito** cuando el servidor los rechaza (`sinReiniciar`), con una prueba
  que detecta los nuevos. «Entrar con código» ahora muestra el error si no se pudo pedir el código.

---

## 92. Primeros pasos de la escuela nueva (2026-12-25)

- **Guía en el inicio de la escuela:** seis pasos (categoría, entrenador, jugadores, primera lista, primera
  evaluación, primera familia que ve su carta). Muestra cuál sigue, cómo se hace y dónde; se marca sola con
  los datos reales y desaparece al completarse. Sin jugadores no se muestran los tableros en cero.
- **Inicio del entrenador:** quien nunca fue evaluado figuraba como «Evaluación vencida». Ahora va en
  «Primera evaluación» (los primeros cinco y un enlace al resto), y la plantilla tiene el filtro «Sin evaluar».
- **Aviso a la familia** cuando se guarda una evaluación, a mano o por Excel. Antes no recibía ninguno. Solo
  llega a cuentas confirmadas, no lleva puntajes y abre la carta de ese hijo aunque se esté mirando a otro.
  Si el aviso falla, la evaluación queda guardada igual.
- **Medición en el panel del súper admin:** escuelas nuevas que completan los pasos en siete días, más tarde,
  en curso o trabadas, y qué les falta. Solo conteos, sin nombres. Mide escuelas creadas desde esta fecha.
- **Migración aditiva** `20261225120000_primera_carta_vista`: `Escuela.primeraCartaVistaEn`.

## 93. Inicio del súper admin por prioridades (2026-12-26)

Antes eran 22 recuadros del mismo tamaño, muchos en cero, sin decir qué hacer primero.

- **Por atender**, arriba: leads sin contactar, pagos por confirmar, leads por recontactar y escuelas nuevas
  que pasaron los siete días sin terminar. Lo que está en cero no aparece y cada fila lleva a su lista.
- **Uso de la plataforma**: evaluaciones por semana de las últimas ocho y comparación de cuatro contra cuatro,
  junto a escuelas, jugadores, eventos y cuotas.
- **Primeros pasos** como recorrido: cuántas escuelas nuevas hay en cada paso y cuántas llegaron.
- **Leads en conversación** separados de los cerrados; cada etapa abre su lista.
- **Corregido:** «Morosidad» contaba también cuotas todavía a tiempo; ahora dice «Cuotas de este mes sin
  pagar». El mes se calculaba en UTC y la última noche del mes ya mostraba el siguiente.

## 94. Inicios de la escuela y del entrenador por prioridades (2026-12-26)

- **Escuela:** «Resumen» reemplaza a «Dashboard» y sus 21 recuadros. Primero «Por atender» (pagos, vínculos,
  solicitudes, cuotas sin generar, mora, cartas), después el plantel con la asistencia de ocho semanas y los
  niveles, y la cobranza del mes. Los accesos a configuración salen: ya están en el menú.
- **Entrenador:** en un día libre, «Hoy no tienes eventos» deja el primer lugar a solicitudes y evaluaciones.
  Las vencidas van de la más vieja a la más reciente, de a cinco. «Lo que viene» muestra los próximos cuatro
  eventos y avisa si un partido no tiene convocatoria.
- **Corregido:** «Evals vencidas» y «Sin evaluar» abrían la lista completa de jugadores; ahora Jugadores tiene
  filtro por evaluación. «Cuotas al día» sumaba todos los meses; ahora se mira el mes en curso. Los jugadores
  en mora del inicio son los mismos de la lista de morosos (solo activos).
- **Corregido:** restaurar un jugador eliminado (súper admin) no decía nada si fallaba; ahora muestra el error
  junto al botón y confirma arriba de la lista cuando sale bien.
- El marcador en vivo y los penales vuelven a comprobar la escuela del partido antes de escribir, además del
  control que ya hacía el servicio.
- El gráfico semanal, la lista de cifras y «Por atender» son compartidos por los inicios (`components/panel/`).
- **Manuales y videos (2026-12-27):** los capítulos de los tres inicios se reescribieron con capturas nuevas de la
  base de pruebas, y ocho videos que mostraban las pantallas anteriores se rehicieron con las actuales, sin grabar voz.

## 95. Barrido de pendientes (2026-12-28)

- **Seguridad:** un cambio de rol o de escuela cierra la sesión vigente; el ingreso tarda lo mismo exista o no
  la cuenta y deja rastro de los fallidos; se auditan las altas de DT y de personal, los códigos de invitación,
  el escudo, la marca, la landing, el antes y el después al editar un usuario y el tope de intentos de vincular
  un hijo; `/api/salir` redirige en relativo; una evaluación repetida del mismo jugador se frena; aviso si la
  cabecera de IP configurada no llega.
- **Lo que la gente nota:** un filtro repetido en la URL ya no da error; cada pantalla tiene su título; la
  bienvenida usa el mismo diálogo que el resto y no tapa los avisos; «Revisar pagos» llega a la lista; el menú
  «Más» cierra con Escape; el buscador de jugadores se puede usar con teclado; un comentario rechazado explica
  por qué; publicar un anuncio y agregar precio, concepto o descuento confirman el resultado; Morosos enlaza al
  contacto de cada familia.
- **Vínculos:** la familia recibe un correo al confirmarse (sin el nombre del niño) y la dirección se entera
  cuando quien pide un vínculo verifica su correo.
- **Carga por Excel:** admite pie hábil y escribe todo de una vez. Estatura y peso quedan fuera a propósito:
  son datos de salud y piden autorización de la familia.
- **Rendimiento:** índices para el historial de la plataforma y las cuotas por período (medidos en local: 41 ms
  a 0,3 ms y 16 ms a 6 ms), `sharp` se carga solo al procesar fotos y el cron de MEN lee las curvas en dos
  consultas.
- **Mantenibilidad:** el servicio de eventos (1.200 líneas) se dividió por caso de uso; las ocho descargas en
  Excel comparten una pieza; categorías y entrenadores escriben desde el repositorio; `resetPassword` pasa a
  «reiniciar»; los listados paginados usan `registros`, `pagina` y `totalPaginas`.
- **Documentación:** `VARIABLES-DE-ENTORNO.md` (con prueba que avisa si falta una), plan de salida de
  `unsafe-eval` en `SEGURIDAD.md` y manuales de reportes, recibos e informe; reescritos los de pagos de la
  familia y eventos del entrenador. Las 65 pantallas tienen ficha (los manuales todavía no se versionan).

---

## Observaciones abiertas (no bloquean, registradas para no perderlas)

> Sin observaciones abiertas. La de `auth.ts` (mover el provider Credentials a
> `buscarCredencialesPorEmail`) ya está resuelta en código (`src/auth.ts` usa el
> repositorio). Las de CSP (`cdn.jsdelivr.net`) y extender credenciales por link
> se resolvieron o se movieron a `PENDIENTES.md`. Este archivo registra lo hecho,
> no lo que falta.
