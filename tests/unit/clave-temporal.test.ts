import { describe, it, expect, vi } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

/** Toda contraseña que ve otra persona obliga a cambiarla en el primer ingreso. */
const { db } = vi.hoisted(() => ({
  db: { user: { update: vi.fn(async (a: unknown) => a) } },
}));
vi.mock("@/lib/db", () => ({ db }));

import {
  actualizarPasswordUser,
  ponerPasswordTemporal,
  restablecerPasswordDeFamilia,
} from "@/repositories/user.repository";

const marca = () =>
  (db.user.update.mock.calls.at(-1)![0] as { data: Record<string, unknown> }).data
    .debeCambiarClave;

describe("quién queda obligado a cambiarla", () => {
  it("quien recibe una temporal del personal", async () => {
    await ponerPasswordTemporal("u1", "hash");
    expect(marca()).toBe(true);
    await restablecerPasswordDeFamilia("u1", "hash");
    expect(marca()).toBe(true);
  });

  it("no quien la puso por sí mismo (cambio propio o recuperación)", async () => {
    await actualizarPasswordUser("u1", "hash");
    expect(marca()).toBe(false);
  });
});

/**
 * Guardián: una cuenta nueva sale con contraseña temporal salvo en el registro,
 * donde la familia escribe la suya.
 */
describe("toda cuenta creada por el personal nace obligada a cambiarla", () => {
  const src = path.join(process.cwd(), "src");
  const archivos = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => {
      const p = path.join(dir, n);
      if (n === "generated") return [];
      return statSync(p).isDirectory() ? archivos(p) : p.endsWith(".ts") ? [p] : [];
    });
  const creadores = archivos(src).filter((f) => /\.user\.create\(/.test(readFileSync(f, "utf8")));

  it("encuentra los lugares que crean cuentas", () => {
    expect(creadores.length).toBeGreaterThanOrEqual(4);
  });

  it.each(creadores.filter((f) => !f.endsWith("registro.repository.ts")))("%s", (archivo) => {
    const codigo = readFileSync(archivo, "utf8");
    const creaciones = codigo.match(/\.user\.create\(/g)!.length;
    expect(codigo.match(/debeCambiarClave: true/g)?.length ?? 0).toBeGreaterThanOrEqual(creaciones);
  });
});
