# ⚽ Fútbol Career Mode

**ERP para escuelas de fútbol base**, con una vuelta de tuerca: el DT toma
medidas reales de cada chico y el motor las convierte en una carta estilo Modo
Carrera con stats, nivel y evolución.

La carta es lo que engancha a la familia; la **administración** —plantel,
asistencia, cobranza— es lo que sostiene a la escuela. La app cubre las dos.

El contexto del proyecto (visión, arquitectura, estado) está en
[docs/ESTADO-DEL-PROYECTO.md](docs/ESTADO-DEL-PROYECTO.md); las reglas para
trabajar en el repo, en [AGENTS.md](AGENTS.md).

## Stack
Next.js 16 (App Router) · TypeScript estricto · Tailwind v4 · Prisma 7 +
**Supabase PostgreSQL** (driver adapter) · Supabase Storage · Upstash Redis ·
Auth.js v5 (Credentials + JWT) · Zod v4 · Vitest + Playwright. Desplegado en
Vercel.

## Probar en tu equipo, sin tocar Supabase

```bash
npm install
npm run dev:local           # http://localhost:3000
```

`dev:local` levanta una base PostgreSQL propia de este repo, aplica las
migraciones pendientes, carga datos de demostración (sintéticos) **solo si la base
está vacía** y arranca la app apuntando a ella. Lo que crees se conserva entre una
vez y otra.

- **Requisito**: PostgreSQL 18 instalado (solo se usan sus binarios; el servicio y
  sus datos no se tocan). Fuera de Windows, o en otra ruta, indica `PG_BIN`.
- **Qué queda aislado**: base, fotos y sesión son locales; el correo no se envía
  (los códigos salen en la terminal) y no se usa Supabase ni Upstash, aunque
  `.env` los tenga. Se niega a arrancar contra un host que no sea este equipo.
- **Dónde vive**: en `.pg-local/` (ignorada por git), en `127.0.0.1:54329`.
  Borrar esa carpeta borra tus datos locales.
- Cierra antes un `npm run dev` abierto en esta carpeta: Next admite uno a la vez.
  Para otro puerto: `npm run dev:local -- -p 3001`.
- La base queda encendida al cerrar la app; se apaga con
  `npm run db:local:detener`.

### De tu equipo a producción

1. **Probar en local**: `npm run dev:local`. Si cambiaste `prisma/schema.prisma`,
   crea la migración; al reiniciar `dev:local` se aplica a tu base local.
2. **Comprobar**: `npm run typecheck`, `npm run lint`, `npm test` y
   `npm run test:e2e` (usa otra base del mismo cluster local).
3. **Respaldar la base real** antes de publicar si hay migraciones nuevas:
   `npx tsx scripts/backup-db.ts`. Usa la conexión de `.env`, solo lee y deja los
   archivos fuera del repo. Contienen datos personales: bórralos al terminar.
4. **Publicar** (commit y push). Vercel aplica las migraciones antes de construir
   (`vercel-build`): la base real solo recibe los cambios de estructura, no tus
   datos locales, y conserva los suyos.
5. **Después de publicar la versión con vínculos por confirmar** (`20261221150000` y
   `20261221160000`): revisa los vínculos de familia creados mientras se desplegaba.
   **Antes de volver a una versión anterior**, confirma o rechaza todos los pendientes:
   esa versión no contempla la confirmación. El detalle está en `docs/PENDIENTES.md`.

## Trabajar contra la base de `.env`

`npm run dev` usa la base de `DATABASE_URL` y `DIRECT_URL` de `.env` (un proyecto
Supabase). Si tu rama trae migraciones que esa base todavía no tiene, las
pantallas que usan esas columnas fallan hasta que se apliquen.

```bash
npm run dev                 # http://localhost:3000
```

> `.env` puede apuntar a la base real. `npx prisma migrate deploy` la modifica y
> `npm run db:seed` / `db:reset` la **borran**: solo contra una base de pruebas.
> Si el puerto 3000 está ocupado, Next usará el 3001 (lo indica en consola).

## Usuarios demo

Las credenciales de las cuentas demo son de **uso interno del equipo** y viven
en [docs/ACADEMIA-ELITE-DEMO.md](docs/ACADEMIA-ELITE-DEMO.md), fuera de este
README. No se documentan cuentas de acceso en la portada pública del repo.

## Scripts

| Comando             | Qué hace                                  |
|---------------------|-------------------------------------------|
| `npm run dev:local` | App en tu equipo contra una base local    |
| `npm run dev`       | Servidor de desarrollo (base de `.env`)   |
| `npm run build`     | Build de producción                       |
| `npm run typecheck` | TypeScript sin emitir                     |
| `npm test`          | Tests unitarios (Vitest)                  |
| `npm run test:e2e`  | E2E con Playwright (build + flujos críticos, base local) |
| `npm run db:local:iniciar` / `detener` | Enciende o apaga la base local |
| `npm run db:seed`   | Borra y re-siembra la base de `.env` (solo pruebas) |
| `npm run db:reset`  | Resetea la BD y vuelve a migrar+sembrar   |

## Arquitectura (capas, dependencias solo hacia abajo)

`app | components → actions → services → repositories → prisma`

- **Presentación** (`src/app`, `src/components`): renderiza, sin lógica ni BD.
- **Aplicación** (`src/actions`): autentica, valida (Zod), autoriza (RBAC).
- **Dominio** (`src/services`, `src/lib/stats-engine`): reglas de negocio puras.
- **Datos** (`src/repositories`, `prisma`): acceso a datos con `escuelaId`.

Seguridad: ver §5 de [AGENTS.md](AGENTS.md), `SEGURIDAD.md`, `HABEAS-DATA.md` y
`DECISIONES.md`.

## Estado

En producción (Supabase + Vercel): landing con captación de leads, panel por
rol (SUPER_ADMIN / ESCUELA_ADMIN / DT / JUGADOR), evaluaciones → carta con
stats/nivel/evolución, eventos + calendario + Modo Sesión (entrenamiento y
partido en vivo), mensajería y anuncios, notificaciones in-app, **curva de
desarrollo** (la asistencia mueve el MEN a diario vía cron) y el módulo de
**cobranza**: lista de precios por categoría, generación de las cuotas del mes de
un click, registro del pago y deuda derivada.

Mercado objetivo: **Colombia**.

Para no tener dos versiones de la verdad, la historia y el estado no se narran
acá:

- **Estado integral** (qué hay, qué falta, fases): [docs/ESTADO-DEL-PROYECTO.md](docs/ESTADO-DEL-PROYECTO.md)
- **Historial completo** de lo hecho: [docs/TRAZABILIDAD.md](docs/TRAZABILIDAD.md)
- **Pendientes**: [docs/PENDIENTES.md](docs/PENDIENTES.md)
