import { beforeEach, describe, expect, it, vi } from "vitest";

const { notificar } = vi.hoisted(() => ({ notificar: vi.fn(async (..._args: unknown[]) => undefined) }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/services/notificacion.service", () => ({ notificar }));

import { avisarCartaLista } from "@/services/evaluacion.service";

type Jugador = Parameters<typeof avisarCartaLista>[0];
const jugador = (datos: object = {}) =>
  ({
    id: "j1",
    nombre: "Matías",
    padreUserId: "familia",
    cuentaUserId: null,
    vinculoPorConfirmarDesde: null,
    stats: [],
    ...datos,
  }) as unknown as Jugador;

beforeEach(() => notificar.mockClear());

describe("aviso de carta lista", () => {
  it("llega a la familia, abre la carta de ese hijo y no lleva puntajes", async () => {
    await avisarCartaLista(jugador());
    const [cuentas, aviso] = notificar.mock.calls[0] as [string[], { titulo: string; cuerpo: string; url: string }];
    expect(cuentas).toEqual(["familia"]);
    expect(aviso.titulo).toBe("La carta de Matías ya está lista");
    expect(aviso.url).toBe("/jugador?hijo=j1");
    expect(`${aviso.titulo} ${aviso.cuerpo}`).not.toMatch(/\d/);
  });

  it("dice que se actualizó si ya tenía carta", async () => {
    await avisarCartaLista(jugador({ stats: [{ ovr: 70 }] }));
    expect(notificar.mock.calls[0][1]).toMatchObject({ titulo: "La carta de Matías se actualizó" });
  });

  it("no avisa a una cuenta que la escuela todavía no confirmó", async () => {
    await avisarCartaLista(jugador({ vinculoPorConfirmarDesde: new Date() }));
    expect(notificar.mock.calls[0][0]).toEqual([]);
  });

  it("si el aviso falla, la evaluación guardada no se da por fallida", async () => {
    const consola = vi.spyOn(console, "error").mockImplementation(() => undefined);
    notificar.mockRejectedValueOnce(new Error("sin base"));
    await expect(avisarCartaLista(jugador())).resolves.toBeUndefined();
    consola.mockRestore();
  });
});
