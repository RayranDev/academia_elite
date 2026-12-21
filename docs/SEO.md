# SEO y posicionamiento

> Cómo se presenta el sitio a los buscadores, qué medir cada mes y dónde estaba
> al empezar. La voz y los límites de imagen salen de
> [GUIA-DE-MARCA.md](GUIA-DE-MARCA.md).

## Qué hay en el código

| Pieza | Dónde |
|---|---|
| Título, descripción y datos estructurados | `src/lib/seo.ts` |
| URL oficial de cada página (*canonical*) | `metadata` de `/`, `/legal` y `/e/[slug]` |
| Vista previa al compartir la portada | `src/app/opengraph-image.jpg` |
| Vista previa de cada escuela | `src/app/e/[slug]/opengraph-image.tsx` |
| Qué se rastrea | `src/app/robots.ts` y `src/app/sitemap.ts` |
| Dirección vieja de Vercel redirigida al dominio | `redirects()` en `next.config.ts` |
| Contenido que responde búsquedas | portada: características y preguntas frecuentes |

La URL base sale de `AUTH_URL` (Vercel, solo Production). Si cambia el dominio,
se cambia ahí y en el `destination` de la redirección.

La imagen de la portada usa el personaje de marca (generado con IA) y lo dice en
la propia imagen. Ninguna vista previa muestra fotos de jugadores ni escudos.

## Punto de partida (18-12-2026)

Lighthouse y traza de rendimiento en celular simulado (red 4G lenta, CPU 4×).

| Medida | Antes | Después |
|---|---|---|
| SEO técnico (Lighthouse) | 100 | 100 |
| Accesibilidad | 95 | 100 |
| Imagen principal visible (LCP) | 4,3 s | 1,9 s |
| Peso de la imagen de la carta | 160 KB | 34 KB |

Las dos columnas de LCP se midieron en producción; la accesibilidad de "después", en
el entorno local.

El 100 de Lighthouse solo dice que las etiquetas básicas están: **no** mide en qué
posición aparece el sitio.

## Google Search Console

Es la fuente real del posicionamiento. **Configurado el 18-12-2026**: dominio
verificado, sitemap enviado y correcto, e indexación de la portada solicitada. El
registro TXT `google-site-verification` de Namecheap no se borra: sin él se
pierde la verificación.

Se configura una sola vez (pasos para repetirlo si hiciera falta):

1. Entrar a <https://search.google.com/search-console> y agregar una propiedad de
   tipo **Dominio**: `academiaelite.co`.
2. Google entrega un registro TXT. En Namecheap → Advanced DNS → **Add New
   Record** → TXT, host `@`, con ese valor. **Es un registro nuevo**: el TXT que
   empieza con `v=spf1` es del correo y no se toca.
3. Verificar (puede tardar unos minutos).
4. En **Sitemaps**, enviar `https://www.academiaelite.co/sitemap.xml`.
5. En **Inspección de URLs**, pegar la portada y pedir la indexación.

Los datos empiezan a aparecer a los pocos días y son comparables a partir del
primer mes.

### Aviso «Página con redirección»: es lo esperado

Google avisó el 21-12-2026 que no indexa `http://academiaelite.co/` ni
`https://academiaelite.co/`. Es correcto: las dos responden 308 (redirección
permanente) hacia `https://www.academiaelite.co/`, que es la canónica y la que se
indexa. No hay nada que corregir ni se pulsa **Validar corrección**: esas direcciones
tienen que seguir redirigiendo. Solo merece revisión si el informe incluye una
dirección que empiece por `https://www.academiaelite.co/`.

## Seguimiento mensual

En Search Console → **Rendimiento**, últimos 28 días.

| Mes | Impresiones | Clics | CTR | Posición media | Búsqueda principal |
|---|---|---|---|---|---|
| | | | | | |

Búsquedas a seguir (hipótesis de partida; Search Console dirá cuáles son las
reales):

- plataforma para escuelas de fútbol
- software para escuelas de fútbol
- programa para academia de fútbol
- evaluación de jugadores fútbol base
- academia élite (ambigua: compite con escuelas que se llaman así)

Qué hacer con los números:

- **Muchas impresiones y pocos clics** → mejorar título y descripción.
- **Posición 8 a 20** → ampliar el contenido sobre esa búsqueda.
- **Sin impresiones** → falta contenido que la mencione o enlaces hacia el sitio.

## Lo que más mueve y no es código

1. **Enlaces hacia el sitio**: el perfil de Instagram, y que cada escuela cliente
   enlace su página `/e/…` desde sus redes.
2. **Contenido nuevo** que responda preguntas reales de directores y entrenadores
   (cómo evaluar fútbol base, cómo llevar las mensualidades).
3. **Perfil de Empresa de Google**, cuando exista la empresa y una dirección.

Posicionar lleva semanas o meses; nada de esto garantiza un puesto.
