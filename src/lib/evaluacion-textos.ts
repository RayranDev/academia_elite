/**
 * Textos de la evaluación según el jugador ya tenga carta o no: la primera
 * evaluación "genera" la carta; las siguientes la "actualizan".
 */
export function textosEvaluacion(tieneCarta: boolean): {
  titulo: string;
  boton: string;
} {
  return tieneCarta
    ? {
        titulo: "¡Carta actualizada!",
        boton: "Guardar evaluación y actualizar carta",
      }
    : {
        titulo: "¡La carta nació!",
        boton: "Guardar evaluación y generar carta",
      };
}
