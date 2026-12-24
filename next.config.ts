import type { NextConfig } from "next";
import os from "os";
import { readFileSync } from "node:fs";

const isDev = process.env.NODE_ENV !== "production";

// Versión visible en la app (perfil de admin): número de package.json + commit
// corto + fecha de build. Sirve para que al reportar un bug se sepa EXACTAMENTE
// qué versión estaba corriendo. En Vercel el sha llega por VERCEL_GIT_COMMIT_SHA.
const pkg = JSON.parse(readFileSync("./package.json", "utf8")) as { version: string };
const commitSha = (
  process.env.VERCEL_GIT_COMMIT_SHA ?? "local"
).slice(0, 7);
const buildDate = new Date().toISOString().slice(0, 10);

function getLocalIPs(): string[] {
  const interfaces = os.networkInterfaces();
  const ips: string[] = [];
  for (const name of Object.keys(interfaces)) {
    const iface = interfaces[name];
    if (iface) {
      for (const alias of iface) {
        if (alias.family === "IPv4" && !alias.internal) {
          ips.push(alias.address);
        }
      }
    }
  }
  return ips;
}

/**
 * Cabeceras de seguridad NO-CSP (Sección 6.6), globales para todo el sitio.
 *
 * La Content-Security-Policy NO se define acá: `headers()` de next.config sólo
 * ACUMULA cabeceras (no reemplaza), así que dos reglas que se solapan emiten dos
 * CSP y el navegador se queda con la intersección (la más restrictiva). Eso
 * rompía el 'unsafe-eval' que @imgly necesita en /jugador/perfil. La CSP se
 * emite en UN solo lugar y por-ruta desde `src/proxy.ts` (ver ahí).
 */
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(self), microphone=(), geolocation=(), interest-cohort=()",
  },
  ...(!isDev
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        },
      ]
    : []),
];

const nextConfig: NextConfig = {
  // Solo lo define `npm run qa:entorno` (scripts/qa): el build del entorno QA
  // vive en su propia carpeta para que un `npm run build` / la suite e2e (que
  // reescriben `.next`) no le rompan el servidor a mitad de una auditoría.
  // Sin la variable, el comportamiento es el de siempre (`.next`). Los tipos de
  // esa carpeta ya están en `tsconfig.json` (`include`): si faltaran, Next
  // reescribiría el archivo en cada build QA.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Estas quedan inlineadas en el bundle (NEXT_PUBLIC_*): las lee `VersionInfo`.
  env: {
    NEXT_PUBLIC_APP_VERSION: pkg.version,
    NEXT_PUBLIC_GIT_SHA: commitSha,
    NEXT_PUBLIC_BUILD_DATE: buildDate,
  },
  // `sharp` es un módulo NATIVO: si Next lo bundlea, su binario rompe en el
  // runtime serverless de Vercel (500 en toda función que lo importe vía
  // escuela.service/foto.service — layouts dt/escuela/jugador y admin). Marcarlo
  // como external hace que se cargue desde node_modules con su binario correcto.
  serverExternalPackages: ["sharp"],
  // El `.node` de sharp carga libvips-cpp.so con dlopen en runtime; el análisis
  // estático de Next NO lo ve y NO lo copia a la función serverless (ERR_DLOPEN
  // en Vercel). Forzamos la inclusión de TODO el scope @img (binarios + libvips)
  // en cada función para que el .so esté presente.
  outputFileTracingIncludes: {
    "/**": ["./node_modules/@img/**/*"],
  },
  allowedDevOrigins: ["localhost", "127.0.0.1", "*.ngrok-free.dev", "*.ngrok.io", ...getLocalIPs()],
  experimental: {
    // El límite por defecto de body de las Server Actions es 1 MB y lo lanza
    // Next ANTES de ejecutar la acción. Lo subimos para cubrir la importación
    // de jugadores (.xlsx) y la subida de foto (el cliente recorta a ≤800px,
    // así que el body real es chico). Tope en 4mb: Vercel rechaza cualquier
    // request de más de 4.5 MB a nivel plataforma — ofrecer más sería mentir.
    serverActions: {
      bodySizeLimit: "4mb",
      // Solo en desarrollo: cualquiera puede abrir un túnel en esos dominios.
      allowedOrigins: isDev ? ["*.ngrok-free.dev", "*.ngrok.io"] : [],
    },
  },
  // La dirección vieja de Vercel servía el mismo sitio y Google lo veía
  // duplicado. `/api` queda fuera: los crons de Vercel no siguen redirecciones.
  // Solo ese host exacto: los despliegues de prueba no se redirigen.
  async redirects() {
    return [
      {
        source: "/:ruta((?!api(?:/|$)).*)",
        has: [{ type: "host", value: "academia-elite.vercel.app" }],
        destination: "https://www.academiaelite.co/:ruta",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        // Cabeceras de seguridad no-CSP para todo el sitio (incluidas rutas
        // /api y estáticos). La CSP se emite aparte desde src/proxy.ts.
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
