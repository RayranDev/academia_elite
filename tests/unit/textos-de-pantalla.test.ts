import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { etiquetaNivel } from "@/lib/nivel";
import { cartaDemo, NIVELES_ORDEN } from "@/lib/carta-demo";
import { contar, plural } from "@/lib/plural";
import { NIVELES } from "@/types";

describe("concordancia de número", () => {
  it("usa el singular solo con 1", () => {
    expect(contar(1, "partido", "partidos")).toBe("1 partido");
    expect(contar(0, "partido", "partidos")).toBe("0 partidos");
    expect(contar(2, "partido", "partidos")).toBe("2 partidos");
    expect(plural(1, "entrenamiento", "entrenamientos")).toBe("entrenamiento");
  });
});

describe("etiqueta de nivel", () => {
  it("nunca muestra la clave interna", () => {
    expect(NIVELES.map(etiquetaNivel)).toEqual(["Bronce", "Plata", "Oro", "Héroe"]);
  });
});

describe("lo que se promete sobre la foto de un menor", () => {
  const pantalla = readFileSync("src/components/jugador/FotoConsentimiento.tsx", "utf8").replace(
    /\s+/g,
    " ",
  );

  it("no dice que la foto se queda en el dispositivo: se sube y se guarda", () => {
    expect(pantalla).not.toMatch(/no sale del dispositivo/i);
    expect(pantalla).toContain("la foto se sube y se guarda en privado, aunque todavía no la hayas");
    expect(pantalla).toContain("el personal de la escuela solo puede verla si das tu autorización");
  });

  it("el aviso del fondo no da por subida una foto sin confirmar", () => {
    expect(pantalla).not.toContain("se subió igual");
  });
});

describe("personaje de marca", () => {
  it("se llama igual en los cuatro niveles de la carta demo", () => {
    expect(new Set(NIVELES_ORDEN.map((n) => cartaDemo(n).nombre))).toEqual(new Set(["Matías García"]));
  });
});
