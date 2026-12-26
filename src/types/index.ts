// Union types que reemplazan a los enums (SQLite no soporta enums nativos).
// Estos son la fuente de verdad para validación Zod y tipado en toda la app.

import type { AvatarConfigV2 } from "@/lib/avatar/toon-head";

export const ROLES = ["SUPER_ADMIN", "ESCUELA_ADMIN", "DT", "JUGADOR"] as const;
export type Rol = (typeof ROLES)[number];

// Permisos (ROL-SUPER-ADMIN.md M4): la indirección "acción → permiso requerido"
// evita atar cada guard al string "SUPER_ADMIN". Hoy el SUPER_ADMIN tiene TODOS;
// mañana se pueden crear roles acotados (p. ej. SOPORTE, FACTURACION) con un
// subconjunto, sin tocar la lógica de cada acción.
export const PERMISOS = [
  "GESTIONAR_ESCUELAS", // crear/editar/suspender escuelas, categorías, usuarios admin
  "EDITAR_PARAMETROS_GLOBALES", // parámetros de fórmula (globales y por escuela)
  "EDITAR_CATALOGOS", // fondos, logros, simulador de carta
  "GESTIONAR_LEADS", // pipeline comercial
  "VER_FACTURACION", // membresías / morosidad
  "SOPORTE_TENANT", // sesión de soporte y operaciones destructivas de tenant
  "VER_AUDITORIA", // leer / exportar el AuditLog y el dashboard de plataforma
] as const;
export type Permiso = (typeof PERMISOS)[number];

// Prioridad de una notificación: gobierna el destaque visual en la campana.
export const PRIORIDADES = ["baja", "media", "alta", "critica"] as const;
export type Prioridad = (typeof PRIORIDADES)[number];

export const POSICIONES = ["POR", "DEF", "MED", "DEL"] as const;
export type Posicion = (typeof POSICIONES)[number];

// Género declarado del jugador. El campo es OPCIONAL en el modelo: la finalidad
// es la organización deportiva (hay categorías femeninas) y el avatar por
// defecto, no clasificar a nadie. "X" existe para que la familia pueda no
// responder sin que eso se confunda con "todavía no lo cargamos" (NULL).
export const GENEROS = ["M", "F", "X"] as const;
export type Genero = (typeof GENEROS)[number];

export const ETIQUETA_GENERO: Record<Genero, string> = {
  M: "Masculino",
  F: "Femenino",
  X: "Prefiero no decirlo",
};

// Pie hábil: dato deportivo, opcional (NULL = sin declarar).
export const PIES_HABILES = ["DERECHO", "IZQUIERDO", "AMBOS"] as const;
export type PieHabil = (typeof PIES_HABILES)[number];

export const ETIQUETA_PIE_HABIL: Record<PieHabil, string> = {
  DERECHO: "Derecho",
  IZQUIERDO: "Izquierdo",
  AMBOS: "Ambos",
};

// Zonas del cuerpo para el historial de lesiones: lista cerrada a propósito, para
// que no se escriban diagnósticos donde va un lugar.
export const ZONAS_LESION = [
  "CABEZA",
  "CUELLO",
  "HOMBRO",
  "BRAZO_CODO",
  "MUNECA_MANO",
  "TORSO",
  "ESPALDA",
  "CADERA_INGLE",
  "MUSLO",
  "RODILLA",
  "PIERNA",
  "TOBILLO",
  "PIE",
  "OTRA",
] as const;
export type ZonaLesion = (typeof ZONAS_LESION)[number];

export const ETIQUETA_ZONA_LESION: Record<ZonaLesion, string> = {
  CABEZA: "Cabeza",
  CUELLO: "Cuello",
  HOMBRO: "Hombro",
  BRAZO_CODO: "Brazo o codo",
  MUNECA_MANO: "Muñeca o mano",
  TORSO: "Pecho o abdomen",
  ESPALDA: "Espalda",
  CADERA_INGLE: "Cadera o ingle",
  MUSLO: "Muslo",
  RODILLA: "Rodilla",
  PIERNA: "Pierna",
  TOBILLO: "Tobillo",
  PIE: "Pie",
  OTRA: "Otra zona",
};

export const ESTADOS_JUGADOR = [
  "PENDIENTE",
  "ACTIVO",
  "INACTIVO",
  "ELIMINADO", // lógico, reversible, solo Súper Admin
] as const;
export type EstadoJugador = (typeof ESTADOS_JUGADOR)[number];

export const TIPOS_BLOQUEO = [
  "PAGO",
  "COMPORTAMIENTO",
  "CONTACTA_DT",
  "PERSONALIZADO",
] as const;
export type TipoBloqueo = (typeof TIPOS_BLOQUEO)[number];

export const NIVELES = ["BRONCE", "PLATA", "ORO", "HEROE"] as const;
export type Nivel = (typeof NIVELES)[number];

export const TIPOS_EVENTO = [
  "PARTIDO",
  "ENTRENAMIENTO",
  "EVALUACION",
  "OTRO",
] as const;
export type TipoEvento = (typeof TIPOS_EVENTO)[number];

export const CONFIRMACIONES = ["PENDIENTE", "CONFIRMADO", "RECHAZADO"] as const;
export type Confirmacion = (typeof CONFIRMACIONES)[number];

// Estado unificado del evento: hoy se infería combinando por separado
// `cancelado`, fechas vs. "ahora", `periodo` (solo PARTIDO) y `sesionCerradaAt`/
// resultado, sin un criterio único — ver estadoDeEvento() en
// src/lib/eventos/estado.ts, que es la única fuente de verdad para derivarlo.
export const ESTADOS_EVENTO = [
  "PROGRAMADO",
  "EN_CURSO",
  "FINALIZADO",
  "CANCELADO",
] as const;
export type EstadoEvento = (typeof ESTADOS_EVENTO)[number];

export const TIPOS_NOTIFICACION = [
  "EVALUACION_VENCIDA",
  "CONVOCATORIA",
  "MENSAJE",
  "LOGRO",
  "ANUNCIO",
  "SISTEMA",
  "NUEVO_LEAD",
  "CARTA_LISTA",
] as const;
export type TipoNotificacion = (typeof TIPOS_NOTIFICACION)[number];

export const TIPOS_LOGRO = ["INSIGNIA", "BONUS"] as const;
export type TipoLogro = (typeof TIPOS_LOGRO)[number];

export const STATS_CARTA = ["RIT", "TIR", "PAS", "REG", "DEF", "FIS"] as const;
export type StatCarta = (typeof STATS_CARTA)[number];

// MEN y OVR son objetivos válidos para ObjetivoJugador además de los stats base.
export const STATS_OBJETIVO = [...STATS_CARTA, "MEN", "OVR"] as const;
export type StatObjetivo = (typeof STATS_OBJETIVO)[number];

export const ESTADOS_OBJETIVO = ["ACTIVO", "CUMPLIDO", "VENCIDO"] as const;
export type EstadoObjetivo = (typeof ESTADOS_OBJETIVO)[number];

// Funnel comercial del lead (mini-CRM). CONVERTIDO y DESCARTADO conservan su
// semántica/lógica previa; el resto son etapas intermedias del seguimiento.
export const ESTADOS_LEAD = [
  "NUEVO",
  "CONTACTADO",
  "EN_SEGUIMIENTO",
  "RECONTACTAR",
  "NEGOCIACION",
  "PRUEBA_GRATUITA",
  "PENDIENTE_PAGO",
  "CONVERTIDO",
  "DESCARTADO",
  "NO_INTERESADO",
] as const;
export type EstadoLead = (typeof ESTADOS_LEAD)[number];

// --- Motor de efectos de fondo de carta ---
// El fondo equipado puede declarar un efecto que apila capas visuales sobre el
// `estilo` base (grano metálico, escarcha de hielo, trama, holográfico). Los
// tipos viven acá (no en `@/lib/cartas/efectos`) para que la capa de datos
// (schema, DTOs, validadores) no dependa del registro visual.
export const EFECTOS_CARTA = ["NINGUNO", "METALICO", "HIELO", "TRAMA", "HOLOGRAFICO"] as const;
export type EfectoCarta = (typeof EFECTOS_CARTA)[number];

// Tinte del efecto metálico (sesga la paleta de reflejos).
export const TINTAS_METAL = ["acero", "oro", "cobre", "titanio"] as const;
export type TintaMetal = (typeof TINTAS_METAL)[number];

// Patrón del efecto trama (cada uno es un SVG que tilea).
export const TRAMAS_PATRON = ["carbono", "espiga", "puntos", "rombos", "lineas", "hexagonos"] as const;
export type TramaPatron = (typeof TRAMAS_PATRON)[number];

// Parámetros que afinan un efecto. Todos opcionales: el motor aplica defaults.
export interface EfectoParams {
  intensidad?: number; // 0..1 — multiplica la opacidad de las capas
  tinte?: TintaMetal; // solo METALICO
  tramaPatron?: TramaPatron; // requerido si efecto === "TRAMA"
  velocidad?: number; // segundos del ciclo de animación (solo en hero)
}

// DTO plano de la carta del jugador (nunca se expone el modelo Prisma a la UI).
export interface PlayerCardData {
  nombre: string;
  apellido?: string; // en la carta se muestra en línea propia, nunca truncado
  posicion: Posicion;
  ovr: number;
  nivel: Nivel;
  stats: {
    rit: number;
    tir: number;
    pas: number;
    reg: number;
    def: number;
    fis: number;
  };
  men: number;
  fotoUrl: string | null;
  escudoEscuelaUrl?: string;
  dorsal?: number;
  /** Solo alimenta el avatar por defecto (cuando no hay `avatarConfig` editada). */
  genero?: Genero | null;
  avatarConfig?: AvatarConfigV2 | null;
  fondoEstilo?: string | null; // CSS del fondo equipado: ES el fondo/estilo de TODA la carta
  fondoTexto?: string | null; // color de texto para contraste sobre el fondo equipado
  fondoEfecto?: EfectoCarta | null; // pack de efecto del fondo equipado (capas sobre el estilo base)
  fondoEfectoParams?: EfectoParams | null; // afina el efecto (tinte/intensidad/tramaPatron/velocidad)
  heroeEquipado?: boolean; // el marco Héroe (morado) solo aplica si está desbloqueado y equipado
}

// --- Avatar SVG editable (jugador) ---
// Config v2 (DiceBear v10 "toon-head"). La v1 vive en `@/lib/avatar/config`
// solo para migrar avatares antiguos.
export type AvatarConfig = AvatarConfigV2;
export type { AvatarConfigV2 };

