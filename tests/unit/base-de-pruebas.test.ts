import { describe, it, expect } from "vitest";
import {
  esBaseLocal,
  exigirBaseLocal,
  resolverUrlDePruebas,
  urlConSchema,
} from "../../scripts/db-local/url";

const LOCAL = "postgresql://postgres:x@127.0.0.1:54329/academia_pruebas";

describe("solo una base local sirve para pruebas", () => {
  it("acepta este equipo", () => {
    for (const host of ["127.0.0.1", "localhost", "[::1]"]) {
      expect(esBaseLocal(`postgresql://u:p@${host}:5432/x`)).toBe(true);
    }
  });

  it("rechaza cualquier otra, aunque el host se esconda en un parámetro", () => {
    for (const url of [
      "postgresql://u:p@aws-1-us-east-2.pooler.supabase.com:5432/postgres",
      "postgresql://u:p@192.168.1.10:5432/x",
      "postgresql://u:p@localhost.ejemplo.com:5432/x",
      // `pg` y Prisma dejan que `?host=` reemplace al de la URL.
      "postgresql://u:p@127.0.0.1:5432/x?host=db.remota.co",
      "postgresql://u:p@127.0.0.1:5432/x?hostaddr=10.0.0.1",
      "https://127.0.0.1/x",
      "no es una url",
      "",
      undefined,
    ]) {
      expect(esBaseLocal(url), String(url)).toBe(false);
    }
  });

  it("al rechazar no repite la URL (lleva la contraseña)", () => {
    expect(() => exigirBaseLocal("postgresql://u:secreto@db.remota.co/x")).toThrow(
      /db\.remota\.co/,
    );
    expect(() => exigirBaseLocal("postgresql://u:secreto@db.remota.co/x")).not.toThrow(
      /secreto/,
    );
  });
});

describe("de dónde sale la base de pruebas", () => {
  it("de E2E_DATABASE_URL si se define, y si no del cluster local", () => {
    const otra = "postgresql://ci:ci@localhost:5432/ci";
    expect(resolverUrlDePruebas({ E2E_DATABASE_URL: otra }, () => LOCAL)).toBe(otra);
    expect(resolverUrlDePruebas({}, () => LOCAL)).toBe(LOCAL);
  });

  it("nunca de DATABASE_URL o DIRECT_URL, que pueden venir del .env", () => {
    expect(() =>
      resolverUrlDePruebas({ DATABASE_URL: LOCAL, DIRECT_URL: LOCAL }, () => null),
    ).toThrow("db:local:iniciar");
  });

  it("una E2E_DATABASE_URL remota se rechaza, sin caer en la local", () => {
    expect(() =>
      resolverUrlDePruebas(
        { E2E_DATABASE_URL: "postgresql://u:p@db.remota.co/x" },
        () => LOCAL,
      ),
    ).toThrow("local");
  });

  it("apunta al schema pedido", () => {
    expect(new URL(urlConSchema(LOCAL, "e2e")).searchParams.get("schema")).toBe("e2e");
    expect(() => urlConSchema(LOCAL, "public")).toThrow();
  });
});
