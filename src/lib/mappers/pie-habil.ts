import { PIES_HABILES, type PieHabil } from "@/types";

/** El pie hábil se guarda como texto: al salir hacia un DTO se valida, no se castea. */
export function aPieHabil(valor: string | null | undefined): PieHabil | null {
  return typeof valor === "string" && (PIES_HABILES as readonly string[]).includes(valor)
    ? (valor as PieHabil)
    : null;
}
