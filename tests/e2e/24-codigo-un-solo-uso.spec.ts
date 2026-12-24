import { createHash } from "node:crypto";
import { test, expect } from "@playwright/test";
import { Client } from "pg";

// Un código de ingreso sirve una sola vez aunque lleguen varios pedidos juntos. Va
// contra Postgres de verdad porque es la base la que decide quién lo gasta. El
// código se siembra directo en el schema aislado `e2e` (nombrado en la consulta: no
// puede tocar `public`), ya que el original solo viaja por correo.
const EMAIL = "elite-admin@demo.app";
const CODIGO = "482915";
const ID = "e2e-codigo-un-solo-uso";
const INTENTOS_A_LA_VEZ = 4;

async function enBase<T>(tarea: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({
    connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  });
  await client.connect();
  try {
    return await tarea(client);
  } finally {
    await client.end();
  }
}

const borrarCodigo = () =>
  enBase((c) => c.query(`DELETE FROM "e2e"."TokenAuth" WHERE "id" = $1`, [ID]));

test("varios ingresos a la vez con el mismo código: entra uno solo", async ({
  playwright,
  baseURL,
}) => {
  await borrarCodigo();
  await enBase(async (c) => {
    const { rows } = await c.query(`SELECT "id" FROM "e2e"."User" WHERE "email" = $1`, [EMAIL]);
    expect(rows).toHaveLength(1);
    const userId = rows[0].id as string;
    await c.query(
      `INSERT INTO "e2e"."TokenAuth" ("id", "userId", "tipo", "tokenHash", "expiraEn")
       VALUES ($1, $2, 'OTP', $3, now() AT TIME ZONE 'utc' + interval '10 minutes')`,
      [ID, userId, createHash("sha256").update(`${userId}:${CODIGO}`).digest("hex")],
    );
  });

  const navegadores = await Promise.all(
    Array.from({ length: INTENTOS_A_LA_VEZ }, (_, i) =>
      playwright.request.newContext({
        baseURL,
        extraHTTPHeaders: { "x-forwarded-for": `10.24.0.${i + 1}` },
      }),
    ),
  );
  try {
    const csrf = await Promise.all(
      navegadores.map(async (n) => (await (await n.get("/api/auth/csrf")).json()).csrfToken),
    );
    await Promise.all(
      navegadores.map((n, i) =>
        n.post("/api/auth/callback/otp", {
          form: { email: EMAIL, codigo: CODIGO, csrfToken: csrf[i] },
          maxRedirects: 0,
        }),
      ),
    );
    const sesiones = await Promise.all(
      navegadores.map(async (n) => (await (await n.get("/api/auth/session")).json())?.user),
    );
    expect(sesiones.filter(Boolean)).toHaveLength(1);
  } finally {
    await Promise.all(navegadores.map((n) => n.dispose()));
    await borrarCodigo();
  }
});
