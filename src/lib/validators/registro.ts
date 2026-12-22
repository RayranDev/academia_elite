import { z } from "zod";
import { POSICIONES, GENEROS } from "@/types";
import { passwordSchema } from "@/lib/validators/auth";
import { textoSeguro } from "@/lib/validators/sanitizar";
import { formatearNombre } from "@/lib/texto/formatear-nombre";

// Aceptación obligatoria de la Política de Tratamiento de Datos (habeas data). El
// checkbox del formulario envía "on"; si falta, el registro se rechaza.
const aceptaTerminosSchema = z.literal("on", {
  error: "Debes aceptar la Política de Tratamiento de Datos para continuar.",
});

// Declaración de ser el acudiente del menor: otra casilla, obligatoria aparte.
const declaraAcudienteSchema = z.literal("on", {
  error: "Debes declarar que eres el padre, la madre o el representante legal del menor.",
});

/**
 * Auto-registro del padre con código de invitación. Crea su cuenta (rol JUGADOR,
 * gestionada por el padre) y el jugador en estado PENDIENTE hasta que el DT apruebe.
 */
export const registroSchema = z
  .object({
    codigo: z.string().trim().toUpperCase().min(4).max(12),
    // Cuenta del padre/tutor
    padreNombre: textoSeguro({ min: 2, max: 120, error: "Tu nombre es requerido." }).transform(formatearNombre),
    padreEmail: z.email({ error: "Email inválido." }).trim().toLowerCase(),
    password: passwordSchema,
    confirmacion: z.string(),
    // Datos del hijo/a
    jugadorNombre: textoSeguro({ min: 2, max: 60, error: "Nombre del jugador requerido." }).transform(formatearNombre),
    jugadorApellido: textoSeguro({ min: 2, max: 60, error: "Apellido requerido." }).transform(formatearNombre),
    fechaNacimiento: z.coerce.date({ error: "Fecha de nacimiento inválida." }),
    posicion: z.enum(POSICIONES),
    // Opcional: el select vacío llega como "" y se normaliza a undefined.
    genero: z
      .union([z.literal(""), z.enum(GENEROS)])
      .optional()
      .transform((v) => (v === "" ? undefined : v)),
    declaraAcudiente: declaraAcudienteSchema,
    aceptaTerminos: aceptaTerminosSchema,
  })
  .refine((d) => d.password === d.confirmacion, {
    error: "Las contraseñas no coinciden.",
    path: ["confirmacion"],
  });

export type RegistroInput = z.infer<typeof registroSchema>;

/**
 * Vinculación del padre con un hijo YA creado: el padre crea su cuenta e indica
 * el código de la escuela (slug o codigoRef "ESC-…") y el código del jugador. La
 * BD vincula su cuenta al perfil del hijo para que vea sus stats.
 */
export const vincularHijoSchema = z
  .object({
    // Sin lowercase: el codigoRef es en mayúsculas. El repo normaliza ambos casos.
    codigoEscuela: z.string().trim().min(2, { error: "Código de escuela requerido." }).max(60),
    codigoJugador: z.string().trim().toUpperCase().min(4, { error: "Código de jugador requerido." }).max(12),
    padreNombre: textoSeguro({ min: 2, max: 120, error: "Tu nombre es requerido." }).transform(formatearNombre),
    padreEmail: z.email({ error: "Email inválido." }).trim().toLowerCase(),
    password: passwordSchema,
    confirmacion: z.string(),
    declaraAcudiente: declaraAcudienteSchema,
    aceptaTerminos: aceptaTerminosSchema,
  })
  .refine((d) => d.password === d.confirmacion, {
    error: "Las contraseñas no coinciden.",
    path: ["confirmacion"],
  });

export type VincularHijoInput = z.infer<typeof vincularHijoSchema>;

/**
 * Una cuenta de familia ya registrada suma OTRO jugador de su escuela: solo el
 * código del jugador (la escuela es la de la cuenta) y la declaración de acudiente,
 * que se vuelve a firmar por cada hijo que se suma.
 */
const codigoJugadorSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(4, { error: "Escribe el código del jugador." })
  .max(12, { error: "Escribe el código del jugador." })
  // Un código, no texto libre: solo letras y números.
  .regex(/^[A-Z0-9]+$/, { error: "Escribe el código del jugador." });

export const sumarHijoSchema = z.object({
  codigoJugador: codigoJugadorSchema,
  declaraAcudiente: declaraAcudienteSchema,
});

/** Retirar una solicitud propia pendiente: solo el código que la familia escribió. */
export const cancelarSolicitudHijoSchema = z.object({ codigoJugador: codigoJugadorSchema });

export type SumarHijoInput = z.infer<typeof sumarHijoSchema>;
