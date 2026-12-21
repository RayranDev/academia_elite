/**
 * Decisiones de `npm run dev:local`, sin efectos: a qué base va, con qué entorno
 * corre la app y cuándo se cargan datos de demostración.
 */
import { exigirBaseLocal, urlConSchema } from "./url";

/** Aparte de la base de pruebas: los E2E y QA nunca tocan lo que creas aquí. */
export const BASE_DE_DESARROLLO = "academia_desarrollo";
const SCHEMA = "dev";

/** La base de desarrollo en el mismo cluster local. */
export function urlDeDesarrollo(urlDelCluster: string): string {
  const u = new URL(exigirBaseLocal(urlDelCluster));
  u.pathname = `/${BASE_DE_DESARROLLO}`;
  return urlConSchema(u.toString(), SCHEMA);
}

/** El puerto de `next dev`: el pedido con `-p`/`--port`, o 3000. */
export function puertoPedido(args: string[]): number {
  const texto = args.join(" ").match(/(?:^| )(?:-p|--port)[ =](\d+)/)?.[1];
  return texto ? Number(texto) : 3000;
}

/**
 * Todo lo que podría salir del equipo queda en blanco y DEFINIDO: Next, Prisma y
 * dotenv no reemplazan una variable que ya existe, así que `.env` no la repone.
 */
export function entornoDeDesarrollo(
  base: Record<string, string | undefined>,
  url: string,
  { uploads, secreto, puerto = 3000 }: { uploads: string; secreto: string; puerto?: number },
): Record<string, string | undefined> {
  const local = exigirBaseLocal(url);
  return {
    ...base,
    DATABASE_URL: local,
    DIRECT_URL: local,
    AUTH_URL: `http://localhost:${puerto}`,
    NEXTAUTH_URL: `http://localhost:${puerto}`,
    AUTH_SECRET: secreto,
    NEXTAUTH_SECRET: secreto,
    // Correo en modo consola: los códigos de verificación salen en la terminal.
    RESEND_API_KEY: "",
    EMAIL_DEV_TO: "",
    EMAIL_EQUIPO: "",
    UPSTASH_REDIS_REST_URL: "",
    UPSTASH_REDIS_REST_TOKEN: "",
    SUPABASE_URL: "",
    SUPABASE_SERVICE_ROLE_KEY: "",
    SUPABASE_SECRET_KEY: "",
    ALMACENAMIENTO_LOCAL_DIR: uploads,
  };
}

export function estaVacia(filas: { usuarios: number; escuelas: number; jugadores: number }) {
  return filas.usuarios === 0 && filas.escuelas === 0 && filas.jugadores === 0;
}
