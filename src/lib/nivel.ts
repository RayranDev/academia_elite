/**
 * Token de color Tailwind por nivel de carta (BRONCE/PLATA/ORO/HÉROE). Punto
 * único de la convención de color por nivel, reusado por landing, ranking y
 * cualquier vista que muestre el nivel.
 */
export function colorNivel(nivel: string): string {
  switch (nivel?.toUpperCase()) {
    case "HEROE":
      return "text-heroe";
    case "ORO":
      return "text-oro";
    case "PLATA":
      return "text-plata";
    case "BRONCE":
      return "text-bronce";
    default:
      return "text-muted";
  }
}

const ETIQUETA_NIVEL: Record<string, string> = {
  BRONCE: "Bronce",
  PLATA: "Plata",
  ORO: "Oro",
  HEROE: "Héroe",
};

/** Nombre visible del nivel de carta: la clave interna (`HEROE`) nunca se pinta. */
export function etiquetaNivel(nivel: string): string {
  return ETIQUETA_NIVEL[nivel?.toUpperCase()] ?? nivel;
}
