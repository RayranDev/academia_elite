# Variables de entorno

Las que el código lee de verdad. `tests/unit/variables-de-entorno.test.ts` falla si
aparece una nueva que no esté en esta tabla. Los valores **nunca** se escriben aquí.

## Necesarias en producción

| Variable | Para qué | Si falta |
|---|---|---|
| `DATABASE_URL` | Base de datos (pooler de Supabase, puerto 6543) | La aplicación no arranca |
| `DIRECT_URL` | Conexión directa para migraciones y scripts | No se pueden aplicar migraciones |
| `AUTH_SECRET` | Firma de las sesiones | No hay inicio de sesión |
| `AUTH_URL` | Dirección pública del sitio (`NEXTAUTH_URL` sirve igual) | En Vercel se deduce del despliegue |
| `SUPABASE_URL` | Almacenamiento de fotos, escudos y comprobantes | No se guardan archivos |
| `SUPABASE_SECRET_KEY` | Clave del almacenamiento (`SUPABASE_SERVICE_ROLE_KEY` sirve igual) | No se guardan archivos |
| `UPSTASH_REDIS_REST_URL` | Límites de intentos compartidos | Cada instancia cuenta por su lado: el tope deja de ser real |
| `UPSTASH_REDIS_REST_TOKEN` | Igual que la anterior | Igual |
| `RESEND_API_KEY` | Envío de correo | No sale ningún correo |
| `EMAIL_FROM` | Remitente de los correos | Se usa el remitente de prueba |
| `EMAIL_EQUIPO` | A quién llega el formulario de contacto | No llega aviso de contactos nuevos |
| `CRON_SECRET` | Autoriza las tareas programadas | Las tareas responden 401 |

## Según dónde corra

| Variable | Para qué |
|---|---|
| `IP_CLIENTE_HEADER` | **Obligatoria fuera de Vercel**: cabecera en la que el proxy de confianza deja la IP real (p. ej. `cf-connecting-ip`). El servidor solo debe aceptar tráfico de ese proxy. |
| `VERCEL_ENV`, `VERCEL_GIT_COMMIT_SHA`, `VERCEL_PROJECT_PRODUCTION_URL` | Las define Vercel. |
| `NODE_ENV`, `CI` | Las define la herramienta que ejecuta. |
| `NEXT_DIST_DIR` | Carpeta de compilación alternativa (pruebas). |
| `NEXT_PUBLIC_APP_VERSION`, `NEXT_PUBLIC_BUILD_DATE`, `NEXT_PUBLIC_GIT_SHA` | Datos de la versión que se muestran en el panel de plataforma; las llena `next.config.ts`. |

## Solo desarrollo y herramientas

| Variable | Para qué |
|---|---|
| `EMAIL_DEV_TO` | Redirige todo el correo a una sola casilla. |
| `ALMACENAMIENTO_LOCAL_DIR` | Guarda los archivos en disco en los entornos de prueba aislados. |
| `E2E_DATABASE_URL` | Base para las pruebas de navegador; solo acepta una de este equipo. |
| `PG_BIN` | Carpeta de los ejecutables de PostgreSQL para la base local. |
| `BACKUP_DIR` | Destino de `scripts/backup-db.ts`. |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | Cuenta inicial que crea la siembra de producción. |
| `PERMITIR_BORRADO_DE_BASE` | Desbloquea, solo para un comando, el borrado de la base. Nunca se deja fija. |
