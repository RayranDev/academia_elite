/**
 * Versión vigente de la Política de Tratamiento de Datos / Habeas Data. Se guarda
 * junto a la aceptación del usuario (User.terminosVersion) como prueba de a qué
 * texto consintió. Subir esta versión cuando cambie sustancialmente la política.
 */
export const TERMINOS_VERSION = "1.3";

/**
 * Declaración de quien registra o vincula a un menor. Se guarda con fecha y
 * versión (User.declaracionAcudienteVersion): si cambia el texto, sube la versión.
 *
 * BORRADOR: lo debe revisar un abogado antes del lanzamiento (PENDIENTES.md).
 */
export const DECLARACION_ACUDIENTE_VERSION = "1.0";

export const DECLARACION_ACUDIENTE =
  "Declaro que soy el padre, la madre o el representante legal del menor que registro o vinculo. Entiendo que declarar algo falso puede traerme consecuencias legales, que la escuela puede verificarlo y rechazar la solicitud, y que la cuenta puede ser desactivada.";
