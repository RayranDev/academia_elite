import { describe, expect, it } from "vitest";
import { vaciarCola, type ResultadoEnvio } from "@/lib/cola-sincronizacion";

function armar(inicial: string[], responder: (item: string) => ResultadoEnvio) {
  const estado = { cola: [...inicial], enviados: [] as string[] };
  const correr = (alEnviar?: (item: string) => void) =>
    vaciarCola<string>({
      leer: () => estado.cola,
      quitar: (item) => {
        estado.cola = estado.cola.filter((i) => i !== item);
      },
      enviar: async (item) => {
        estado.enviados.push(item);
        alEnviar?.(item);
        return responder(item);
      },
      esperar: async () => {},
    });
  return { estado, correr };
}

describe("vaciarCola", () => {
  it("envía todo en orden y deja la cola vacía", async () => {
    const { estado, correr } = armar(["a", "b"], () => "ENVIADO");
    await correr();
    expect(estado.enviados).toEqual(["a", "b"]);
    expect(estado.cola).toEqual([]);
  });

  it("sin conexión conserva todo y no sigue con los demás", async () => {
    const { estado, correr } = armar(["a", "b"], () => "SIN_CONEXION");
    await correr();
    expect(estado.cola).toEqual(["a", "b"]);
    expect(estado.enviados).not.toContain("b");
  });

  it("un rechazado queda pendiente sin trabar al siguiente", async () => {
    const { estado, correr } = armar(["a", "b"], (i) =>
      i === "a" ? "RECHAZADO" : "ENVIADO",
    );
    await correr();
    expect(estado.cola).toEqual(["a"]);
    expect(estado.enviados).toContain("b");
  });

  it("reintenta y envía cuando vuelve la señal", async () => {
    let intentos = 0;
    const { estado, correr } = armar(["a"], () =>
      ++intentos < 3 ? "SIN_CONEXION" : "ENVIADO",
    );
    await correr();
    expect(estado.enviados).toEqual(["a", "a", "a"]);
    expect(estado.cola).toEqual([]);
  });

  it("si se reemplaza mientras espera el reintento, no manda el viejo", async () => {
    const { estado, correr } = armar(["a1"], (i) =>
      i === "a1" ? "SIN_CONEXION" : "ENVIADO",
    );
    await correr((item) => {
      if (item === "a1") estado.cola = ["a2"];
    });
    expect(estado.enviados).toEqual(["a1", "a2"]);
    expect(estado.cola).toEqual([]);
  });

  it("si se reemplaza mientras se envía, no borra a otro", async () => {
    const { estado, correr } = armar(["a1", "b"], () => "ENVIADO");
    await correr((item) => {
      // El usuario vuelve a tocar al mismo jugador con el envío en vuelo.
      if (item === "a1") estado.cola = ["b", "a2"];
    });
    expect(estado.enviados).toEqual(["a1", "b", "a2"]);
    expect(estado.cola).toEqual([]);
  });
});
