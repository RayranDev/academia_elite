import { describe, expect, it } from "vitest";
import {
  dominioMedia,
  escalar,
  mayoresSubas,
  poligonoRadar,
  puntoRadar,
} from "@/lib/informe-graficos";

const centro = { x: 100, y: 100 };

describe("escalar", () => {
  it("lleva el valor al rango de destino", () => {
    expect(escalar(5, 1, 9, 0, 100)).toBe(50);
  });

  it("no se sale de los extremos", () => {
    expect(escalar(-3, 0, 10, 0, 100)).toBe(0);
    expect(escalar(30, 0, 10, 0, 100)).toBe(100);
  });

  it("admite un destino invertido (arriba es mejor)", () => {
    expect(escalar(10, 0, 10, 40, 4)).toBe(4);
  });

  it("centra cuando todos los valores son iguales", () => {
    expect(escalar(7, 7, 7, 0, 100)).toBe(50);
  });
});

describe("radar", () => {
  it("pone el primer eje arriba y gira como un reloj", () => {
    expect(puntoRadar(0, 4, 10, centro)).toEqual({ x: 100, y: 90 });
    expect(puntoRadar(1, 4, 10, centro)).toEqual({ x: 110, y: 100 });
  });

  it("arma un polígono proporcional al puntaje", () => {
    expect(poligonoRadar([99, 0, 99, 0], 99, 10, centro)).toBe(
      "100,90 100,100 100,110 100,100",
    );
  });
});

describe("dominioMedia", () => {
  it("usa límites de a 5 alrededor de los valores", () => {
    expect(dominioMedia([62, 68])).toEqual({ min: 55, max: 75 });
  });

  it("no pasa de 0 ni de 100", () => {
    expect(dominioMedia([2, 99])).toEqual({ min: 0, max: 100 });
  });
});

describe("mayoresSubas", () => {
  it("ordena de mayor a menor y descarta bajas, iguales y sin punto de partida", () => {
    const filas = [
      { e: "a", cambio: 2 },
      { e: "b", cambio: -5 },
      { e: "c", cambio: 8 },
      { e: "d", cambio: 0 },
      { e: "e", cambio: null },
      { e: "f", cambio: 5 },
      { e: "g", cambio: 1 },
    ];
    expect(mayoresSubas(filas).map((f) => f.e)).toEqual(["c", "f", "a"]);
  });
});
