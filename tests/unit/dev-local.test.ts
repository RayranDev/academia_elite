import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  BASE_DE_DESARROLLO,
  entornoDeDesarrollo,
  estaVacia,
  puertoPedido,
  urlDeDesarrollo,
} from "../../scripts/db-local/dev-env";

/** `npm run dev:local`: trabajar en este equipo sin tocar nunca Supabase. */
const CLUSTER = "postgresql://postgres:x@127.0.0.1:54329/academia_pruebas";
const URL_DEV = urlDeDesarrollo(CLUSTER);

describe("la base de desarrollo", () => {
  it("es otra base que la de pruebas, con su propio schema", () => {
    const u = new URL(URL_DEV);
    expect(u.pathname).toBe(`/${BASE_DE_DESARROLLO}`);
    expect(u.pathname).not.toBe("/academia_pruebas");
    // Con schema propio, el seed no necesita desbloquear la guardia de borrado.
    expect(u.searchParams.get("schema")).toBe("dev");
  });

  it("nunca apunta fuera de este equipo", () => {
    expect(() => urlDeDesarrollo("postgresql://u:p@db.supabase.co:5432/postgres")).toThrow(
      "local",
    );
    expect(() =>
      entornoDeDesarrollo({}, "postgresql://u:p@db.supabase.co/x", { uploads: "u", secreto: "s" }),
    ).toThrow("local");
  });
});

describe("el entorno de la app", () => {
  const env = entornoDeDesarrollo(
    {
      DATABASE_URL: "postgresql://u:p@remota.co/x",
      SUPABASE_URL: "https://x.supabase.co",
      RESEND_API_KEY: "re_real",
      OTRA: "se conserva",
    },
    URL_DEV,
    { uploads: "carpeta", secreto: "secreto-local" },
  );

  it("pisa las dos conexiones, aunque vinieran definidas", () => {
    expect(env.DATABASE_URL).toBe(URL_DEV);
    expect(env.DIRECT_URL).toBe(URL_DEV);
  });

  it("apaga todo lo que sale del equipo", () => {
    for (const clave of [
      "SUPABASE_URL",
      "SUPABASE_SERVICE_ROLE_KEY",
      "SUPABASE_SECRET_KEY",
      "RESEND_API_KEY",
      "UPSTASH_REDIS_REST_URL",
      "UPSTASH_REDIS_REST_TOKEN",
    ]) {
      // En blanco y DEFINIDA: así `.env` no la puede reponer.
      expect(env[clave], clave).toBe("");
    }
    expect(env.ALMACENAMIENTO_LOCAL_DIR).toBe("carpeta");
    expect(env.AUTH_SECRET).toBe("secreto-local");
    expect(env.AUTH_URL).toContain("localhost");
    expect(env.OTRA).toBe("se conserva");
  });
});

describe("el puerto", () => {
  it("es 3000 salvo que se pida otro, y la sesión apunta al mismo", () => {
    expect(puertoPedido([])).toBe(3000);
    expect(puertoPedido(["-p", "3005"])).toBe(3005);
    expect(puertoPedido(["--port", "3006"])).toBe(3006);
    expect(puertoPedido(["--port=3007"])).toBe(3007);
    const env = entornoDeDesarrollo({}, URL_DEV, { uploads: "u", secreto: "s", puerto: 3005 });
    expect(env.AUTH_URL).toBe("http://localhost:3005");
    expect(env.NEXTAUTH_URL).toBe("http://localhost:3005");
  });
});

describe("cuándo se cargan datos de demostración", () => {
  it("solo con la base completamente vacía", () => {
    expect(estaVacia({ usuarios: 0, escuelas: 0, jugadores: 0 })).toBe(true);
    expect(estaVacia({ usuarios: 1, escuelas: 0, jugadores: 0 })).toBe(false);
    expect(estaVacia({ usuarios: 0, escuelas: 1, jugadores: 0 })).toBe(false);
    expect(estaVacia({ usuarios: 0, escuelas: 0, jugadores: 1 })).toBe(false);
  });
});

describe("npm run dev no cambia", () => {
  it("sigue siendo `next dev`, y dev:local es un script aparte", () => {
    const { scripts } = JSON.parse(
      readFileSync(path.join(process.cwd(), "package.json"), "utf8"),
    ) as { scripts: Record<string, string> };
    expect(scripts.dev).toBe("next dev");
    expect(scripts["dev:local"]).toBe("tsx scripts/db-local/dev.ts");
  });

  it("el arranque nunca borra ni reinicia la base", () => {
    const script = readFileSync(
      path.join(process.cwd(), "scripts", "db-local", "dev.ts"),
      "utf8",
    );
    expect(script).not.toMatch(/migrate reset|db push|DROP (SCHEMA|DATABASE|TABLE)|PERMITIR_BORRADO/i);
  });
});
