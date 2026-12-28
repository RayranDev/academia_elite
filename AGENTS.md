<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

> Reglas para agentes que trabajan en **Fútbol Career Mode** (`academia_elite`).
> Esto es el contrato operativo. Para el estado integral del producto (qué hay,
> qué falta, fases) leé **[ESTADO-DEL-PROYECTO.md](docs/ESTADO-DEL-PROYECTO.md)**.
> `CLAUDE.md` solo reexporta este archivo (`@AGENTS.md`): editá AQUÍ.

---

## 1. Qué es esto

Plataforma web **multi-tenant** que gamifica el fútbol base: un DT evalúa
medidas físicas y técnicas reales → el motor calcula stats (RIT, TIR, PAS, REG,
DEF, FIS, MEN) y un OVR 1–99 → el jugador recibe una **carta** estilo EA FC
(Bronce / Plata / Oro / Héroe). Cuatro roles: `SUPER_ADMIN`, `ESCUELA_ADMIN`,
`DT`, `JUGADOR`.

**Datos sensibles de menores**. La seguridad no es opcional (ver §5).

---

## 2. Next.js 16 — lo que NO sabés de memoria

Esta versión rompe convenciones previas. **Antes de tocar nada de Next, leé la
guía puntual en `node_modules/next/dist/docs/`.** Cambios que te van a morder si
escribís desde memoria pre-16:

- **`middleware.ts` ya no existe → es `proxy.ts`** (`src/proxy.ts`). No crees un
  `middleware.ts`.
- **APIs de request son asíncronas**: `params`, `searchParams`, `cookies()`,
  `headers()` se `await`-ean. En páginas tipá `params: Promise<{ id: string }>`.
- **Turbopack es el default** de `next dev` y `next build`. No hay webpack custom.
- **`next lint` está deprecado**: el script `lint` invoca `eslint` directo.
- **`revalidateTag` requiere segundo argumento**; revisá la doc de caché antes de
  usar revalidación por tags / Cache Components.

Si dudás de una API de Next, la verdad está en `node_modules/next/dist/docs/`,
no en tu entrenamiento.

---

## 3. Comandos

Gestor de paquetes: **npm** (`package-lock.json`). Node **22+** (probado en 24).

```bash
npm install                 # postinstall corre `prisma generate`
npx prisma migrate deploy   # aplica migraciones
npm run db:seed             # datos demo — BORRA y vuelve a crear las tablas de la base de .env (solo contra una base de pruebas)
npm run dev                 # http://localhost:3000 (usa la base de .env)
npm run dev:local           # igual, con una base local de este equipo (db:local:iniciar | db:local:detener)

npm run typecheck           # tsc --noEmit  ── debe quedar LIMPIO
npm run lint                # eslint         ── debe quedar LIMPIO
npm run test                # vitest run (unit)
npm run test:e2e            # playwright (build + start:e2e en :3100)
npm run db:reset            # BORRA toda la base de .env: solo contra una base de pruebas (ver POLITICA-QA §2)
npm run qa:entorno            # entorno de pruebas aislado (base local, schema qa) para QA y manuales
npm run qa:detener             # lo apaga
```

Usuarios demo: ver `credenciales.md` (raíz del proyecto, local, no se sube al repo).

---

## 4. Arquitectura por capas (estricta, sin saltos)

```
app | components  →  actions  →  services  →  repositories  →  prisma
   (UI / RSC)        (use server)  (lógica)     (acceso datos)   (DB)
```

- **Nunca saltes capas.** Un componente no llama a un repositorio; una acción no
  arma queries Prisma. La lógica vive en `src/services/`, el acceso a datos en
  `src/repositories/`.
- **Server Components por defecto.** Marcá `"use client"` solo cuando haga falta
  (estado, eventos, framer-motion, APIs de browser).
- **Páginas de panel**: las secciones van en `src/app/<panel>/(secciones)/`, que trae la
  pantalla de carga. Una página que puede responder 404 (`notFound()`) va **fuera** de
  ese grupo: con pantalla de carga contestaría 200.
- **Lecturas que piden varios servicios en una misma pantalla**: `cache()` de React en
  el repositorio, con argumentos primitivos. Nadie modifica lo que devuelven.
- **DTOs planos siempre.** Nunca devuelvas modelos Prisma a la UI; convertí con
  los mappers de `src/lib/mappers/`. El tipo de un DTO vive junto al servicio que lo
  devuelve, y un componente puede traerlo con `import type` (se borra al compilar).
- **Motor de stats puro** (`src/lib/stats-engine/`): mismas entradas → mismas
  salidas, sin Prisma ni React. Lo reusan evaluaciones y simulador. No le metas
  efectos.
- **Alias de imports**: `@/*` → `src/*` (definido en `tsconfig.json`).
- **Cliente Prisma generado** en `src/generated/prisma/`: **es autogenerado, no
  lo edites**. Si cambiás el schema, corré `prisma generate` (lo hace el
  postinstall) y migrá.

---

## 5. Seguridad — reglas NO negociables

Son datos de menores. Esto manda sobre cualquier atajo de conveniencia.

- **Dos barreras.** `src/proxy.ts` es **solo UX** (redirige por rol, Barrera 1).
  La seguridad real vive en los **servicios** (Barrera 2). Nunca confíes en el
  proxy como control de acceso.
- **Toda Server Action / route handler / servicio** arranca construyendo el
  `AuthContext` desde la sesión (nunca del body) y aplicando los guards de
  `src/lib/auth/guards.ts`:
  - `requireRole(ctx, [roles])` — 403 si el rol no está permitido.
  - `assertTenant(ctx, recursoEscuelaId)` — cruce de tenant lanza
    `TenantMismatchError`. **El cruce de tenant devuelve 404, no 403**: no
    confirmamos la existencia del recurso. El `SUPER_ADMIN` **NO** tiene acceso
    ambiental: solo accede al detalle de un tenant a través de una **sesión de
    soporte** activa para esa escuela (M2). Sin sesión lanza `ForbiddenError`;
    contra otra escuela, `TenantMismatchError`. La sesión vence a los 60 minutos.
  - `assertSoportePuedeEscribir(ctx)` — la sesión de soporte nace en solo-lectura;
    escribir requiere habilitarla (acción consciente y auditada).
  - `assertMotivoSoporte(ctx, motivo)` — toda escritura del `SUPER_ADMIN` sobre
    datos de un tenant exige un `motivo` que va al `AuditLog` (M1).
  - **Excepción: administración de la plataforma** (`admin-usuarios.service.ts`:
    editar una cuenta, reiniciar su clave, activar o desactivar cuentas y escuelas).
    No pide sesión de soporte ni motivo; exige `requirePermiso(ctx,
    "GESTIONAR_ESCUELAS")` y queda en `AuditLog`. No muestra por sí misma datos
    deportivos, de salud ni fotos, aunque un reinicio de clave entrega la temporal a
    quien lo hace (DECISIONES.md §95). Cubre también, en `escuela.service.ts`, listar
    las escuelas (con sus conteos), ver su ficha básica (nombre, dirección, código,
    color y si está activa) y crearlas (§136). La excepción no se extiende a otros
    servicios ni a los datos de los jugadores.
  - `assertOwnPlayer(ctx, jugadorId, propios)` — el padre/jugador solo opera
    sobre sus jugadores.
  - `requireEscuela(ctx)` — devuelve el `escuelaId` garantizado para acotar
    queries de tenant.
- **Multi-tenant**: toda entidad lleva `escuelaId` y toda query de repositorio lo
  filtra. Las consultas legítimamente cross-tenant (crons, lookups por clave única,
  catálogos globales, métricas de plataforma) se marcan con `// tenant-global:` y su
  razón; un test guardián (`tests/unit/aislamiento-tenant.test.ts`) falla si una
  query sobre un modelo con `escuelaId` no filtra ni se justifica.
- **Texto libre sanitizado.** Todo campo de texto libre (nombres, títulos,
  mensajes, cuerpos, notas, motivos) pasa por `textoSeguro()`
  (`src/lib/validators/sanitizar.ts`) en su validador Zod: recorta, limita
  longitud y rechaza HTML/scripts/`javascript:`/`onXXX=`. React ya escapa al
  renderizar; esto es defensa en profundidad en el borde. Al agregar un campo de
  texto libre nuevo, usá `textoSeguro`, no `z.string()` pelado. Excepción
  consciente: el CSS crudo del catálogo de fondos (solo lo edita el SUPER_ADMIN).
- **Fotos de menores nunca públicas**: servidas por API protegida
  (`/api/archivos/foto/[jugadorId]`), validadas por magic bytes, EXIF stripped,
  recomprimidas a WebP, nombre UUID, `no-store`. Nunca las pongas en `public/`.
- **Avatares DiceBear** se generan **en proceso** (sin API externa).
- **`.env` jamás se commitea.** Contraseñas temporales son cripto-seguras, se
  muestran una sola vez, nunca se almacenan ni loguean en claro.
- **Contrato de Server Actions** (`src/lib/action-result.ts`): devolvé
  `ActionResult<T>` = `{ ok: true; data? }` | `{ ok: false; error }`. Envolvé
  con `mapError`, que **re-lanza las señales de control de Next** (`NEXT_REDIRECT`,
  `NEXT_NOT_FOUND`) — no las trates como error — y oculta errores inesperados
  tras un mensaje genérico. **Excepción acotada**: una action invocada por
  `<form action=…>` sin `useActionState` puede ser `Promise<void>` y lanzar
  directo (lo maneja el `error.tsx` del segmento) **solo si el resultado ya es
  visible por sí mismo** (un `redirect`, un cambio evidente en pantalla). Si el
  usuario podría preguntarse "¿pasó algo?" (§6 bis), devolvé `ActionResult` y
  confirmá con `MensajeAccion` (`src/components/ui/`).
  **Ojo**: React 19 reinicia el DOM de un `<form action>` al terminar la
  acción — borra lo escrito en campos no controlados ante un error y
  **desmarca visualmente** los checkbox controlados. En formularios de carga
  enviá con `onSubmit` + transición: `useEnvioAccion`, o `sinReiniciar(action)`
  con `useActionState` (`src/components/ui/`).
- **AuditLog** para acciones sensibles.

Detalle por endpoint en **[SEGURIDAD.md](docs/SEGURIDAD.md)** y **[HABEAS-DATA.md](docs/HABEAS-DATA.md)**.

---

## 6. Convenciones de código

- **Idioma del dominio: español.** Identificadores de negocio, campos de modelo,
  métodos de servicio, comentarios y copy de UI van en español (`jugador`,
  `escuela`, `evaluar`, `obtenerDetalleJugadorDt`, `requireEscuela`). Los
  términos de framework quedan en inglés (`async`, `export`, `interface`).
  **Extendé en español**, no mezcles inglés en el dominio.
- **Archivos**: `kebab-case` (`jugador.service.ts`, `action-result.ts`).
- **Hooks**: el archivo se llama como el hook, `useNombre.ts(x)` (`useEnvioAccion.ts`).
- **Componentes**: `PascalCase.tsx` (`PlayerCard.tsx`, `HubHero.tsx`).
- **Acciones**: `camelCase` + sufijo `Action` (`subirFotoAction`).
- **Servicios**: `camelCase` verbo primero (`obtenerDetalleJugadorDt`).
- **Constantes-unión**: `SCREAMING_SNAKE` (`ROLES`, `POSICIONES`, `NIVELES`).
- **Validación con Zod** (`src/lib/validators/`) en el borde (acciones/handlers).
- **Estilos**: Tailwind v4 vía `@theme` en `src/app/globals.css`. **No hay
  `tailwind.config.js`** ni CSS Modules. Usá tokens del tema, no valores
  hardcodeados. White-label por escuela vía variable CSS `--brand`.
- **Fechas: primero decidí si es un INSTANTE o un DÍA DE ALMANAQUE.** Son dos
  tipos distintos y confundirlos ya causó bugs reales (TRAZABILIDAD.md #51).
  - **Instante** (cuándo se creó un lead, cuándo empieza un evento, cuándo se
    escribió una observación) → `<FechaLocal iso={…} />`
    (`src/components/ui/FechaLocal.tsx`). Mostrar la hora del que mira es lo
    correcto. Nunca formatees con la zona del servidor (`toLocaleString`,
    `date-fns format()`) en un componente que se hidrata: el SSR corre en UTC
    (Vercel) y el cliente en la zona del usuario → hydration mismatch
    (React #418) que remonta el árbol.
  - **Día de almanaque** (cumpleaños, vencimiento del apto médico, fecha límite
    de un objetivo: todo lo que entra por un `<input type="date">`) →
    `<FechaCalendario iso={…} />` (`src/components/ui/FechaCalendario.tsx`).
    `z.coerce.date()` guarda esos valores como **medianoche UTC**, así que
    pasarlos por la zona del navegador los corre un día para atrás en Colombia
    y la pantalla termina mostrando un día menos del que se cargó.
  - Para **comparar** días (¿está vencido?) usá `src/lib/fecha-calendario.ts`,
    no `new Date()`: en el servidor eso da el día UTC, no el de la escuela.
- **Confirmar antes de borrar o descartar**: `useConfirmacion`
  (`src/components/ui/useConfirmacion.tsx`), nunca `window.confirm` ni `alert`.
- **Ojo con `new Date()` en el lazy initializer de un `useState`** de un client
  component: mismo modo de falla que formatear en el servidor.

---

## 6 bis. Estándar de calidad: no somos distintos, somos los mejores

Este producto busca la perfección, no lo "suficiente". Aplica a todo lo que se
haga, por pequeño que sea:

- **Nada se deja para después.** Un warning, un hallazgo del hook, un texto
  desalineado, un caso borde o un estado vacío sin resolver se cierran en la
  misma entrega. Si algo queda fuera de alcance de verdad, se dice de forma
  explícita y se registra en `docs/PENDIENTES.md`; nunca se omite en silencio.
- **Cada acción del usuario tiene respuesta visible.** Guardar, enviar o borrar
  siempre confirma el resultado (éxito, error, estado de carga). Si el usuario
  tiene que preguntarse "¿pasó algo?", el diseño falló.
- **Se cuestiona y se reinventa.** Antes de copiar el patrón existente, se
  pregunta si es el mejor posible. Si no lo es, se propone una versión mejor
  y se explica por qué. "Así estaba" nunca es una razón.
- **Sin romper nada.** Mejorar no autoriza a degradar: typecheck, lint, tests y
  e2e siguen verdes, y el cambio de comportamiento se prueba, no se asume.
- **Lo genérico se reemplaza por lo propio.** Emojis del sistema, íconos de
  relleno y textos de plantilla no son aceptables donde el producto tiene
  identidad propia.
- **El flujo del usuario manda.** Se diseña desde lo que el DT, la escuela o
  la familia necesitan hacer en ese momento (menos clics, menos pantallas), no
  desde cómo está organizado el código.

---

## 7. Antes de dar algo por terminado

1. `npm run typecheck` — limpio.
2. `npm run lint` — limpio.
3. `npm run test` — verde (los unit tests cubren guards, motor de stats, rangos,
   umbrales, fondos, progreso, xlsx, sanitización).
4. Si tocaste flujos de acceso/carta/semana/bloqueo: `npm run test:e2e`.
5. Si tocaste el schema: migración creada + `prisma generate` + seed sigue OK.
6. Commits: **conventional commits**, sin atribución de IA.

---

## 8. Mapa de documentación

`AGENTS.md`, `CLAUDE.md` y `README.md` están en la raíz; **todo lo demás, dentro de
`docs/`** (las rutas de la tabla son relativas a esa carpeta).

| Archivo | Para qué |
|---|---|
| `AGENTS.md` / `CLAUDE.md` | **Este contrato** para agentes (CLAUDE reexporta AGENTS). |
| `ESTADO-DEL-PROYECTO.md` | Estado integral: qué hay, qué falta, fases, stack. |
| `README.md` | Puesta en marcha rápida. |
| `MANUAL-DE-USO.md` | Guía de uso por rol. |
| `DECISIONES.md` | Registro de decisiones de arquitectura/producto. |
| `SEGURIDAD.md` | Checklist de seguridad por endpoint. |
| `VARIABLES-DE-ENTORNO.md` | Las variables que lee el código y qué pasa si faltan. |
| `HABEAS-DATA.md` | Tratamiento de datos personales de menores. |
| `CURVA-DE-DESARROLLO.md` | Diseño conceptual de la curva de desarrollo (MEN diario). |
| `GUIA-FONDOS.md` | Cómo funcionan los fondos y efectos de carta. |
| `GUIA-DE-MARCA.md` | Cómo se presenta la marca hacia afuera: nombre, voz, paleta, perfiles públicos y qué se puede mostrar (**cero caras de menores**, salvo el personaje de marca generado por IA). |
| `ACADEMIA-ELITE-DEMO.md` | Credenciales y resumen de la escuela demo curada. |
| `NGROK-PASO-A-PASO.md` | Exponer el dev local con ngrok (paso a paso). |
| `SEO.md` | Cómo se presenta el sitio a los buscadores, punto de partida y seguimiento mensual del posicionamiento. |
| `TRAZABILIDAD.md` | **Historial único** de todo lo hecho: sprints, correcciones, planes ejecutados. |
| `PENDIENTES.md` | **Lo que falta** por hacer (primer lugar donde buscar pendientes). |
| `politicas/POLITICA-QA.md` | **Cómo se audita la app a ciegas** (sin leer el código ni los docs): fases, matriz de cobertura, formato de hallazgos y desenmascarado. |
| `politicas/POLITICA-MANUALES.md` | **Cómo se escriben y verifican los manuales**: módulo por módulo, control por control, ficha obligatoria, frescura y privacidad de las capturas. |
| `prompts/README.md` | **Biblioteca de prompts** para pedir trabajo a un agente (QA a ciegas, manuales por módulo, verificación de reportes, cierre de pendientes, preparación de salida): índice y lanzadores. |
| `manuales/` | Manuales de usuario: fuentes por módulo (`fuentes/`), capturas (`img/`), `roles.json` e `INDICE.md` (generado). Los Word/PDF salen de `npm run manuales:build` a `salida/` (ignorada). Ver `politicas/POLITICA-MANUALES.md`. |

**Regla de documentación:** cuando un plan se ejecuta, su resumen va a
`TRAZABILIDAD.md` y el documento del plan **se elimina** — el detalle queda en el
historial de git. Nunca conviven dos versiones de la verdad. Por eso ya no
existen `PLAN-MAESTRO-v4.md`, `PLAN-UX-DT.md` ni `HOJA-DE-RUTA.md`; los
comentarios del código que citan `PLAN-UX-DT PR-n §x` refieren al hito 12 de
`TRAZABILIDAD.md`.

---

## 9. Dónde va cada cosa (y dónde no)

Varias sesiones de agentes escriben en este repositorio; sin una regla, cada una deja
sus propios scripts y archivos sueltos. Esta es la regla:

- **`scripts/`**: solo herramientas que se mantienen (backups, backfills, el generador
  de manuales en `scripts/manuales/`). Nada de uso único, y **nunca** claves ni
  correos reales dentro.
- **`scratch/`** (ignorada por git): scripts de depuración, volcados, borradores e
  informes de sesión. Si algo vale la pena, se **promueve** a su lugar y se versiona.
  Ver `scratch/README.md`.
- **`docs/manuales/salida/`** (ignorada): manuales generados (.docx/.pdf/.html).
  Pesan decenas de MB; no se versionan binarios así.
- **Una sola sesión escribe sobre un mismo módulo o archivo a la vez.** Si hay agentes
  corriendo, no se hace limpieza ni refactor del mismo árbol.
- Los informes de QA se guardan con la fecha y el entorno **realmente** auditado;
  producción no se audita (`docs/politicas/POLITICA-QA.md` §2).
