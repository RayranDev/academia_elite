import { primerValor, type Parametro } from "@/lib/parametros-url";

/**
 * Filtros de la auditoría escritos en la URL. Los leen la pantalla y su Excel, así
 * que lo que se descarga es lo que se está viendo.
 */
export function leerFiltrosAuditoria(leer: (clave: string) => Parametro) {
  return {
    accion: primerValor(leer("accion")),
    entidad: primerValor(leer("entidad")),
    actorRol: primerValor(leer("actor")),
    desde: primerValor(leer("desde")),
    hasta: primerValor(leer("hasta")),
  };
}

/**
 * Cómo se leen en pantalla los códigos del AuditLog. En la base se guardan los
 * códigos (son estables y el Excel los conserva); aquí vive su nombre visible.
 * `tests/unit/auditoria-etiquetas.test.ts` falla si una acción nueva no tiene el suyo.
 */
const ACCIONES: Record<string, string> = {
  ACTIVAR_LOGRO: "Activó un logro",
  ACTUALIZAR_LEAD: "Actualizó un contacto comercial",
  ANULAR_EVALUACION: "Anuló una evaluación",
  APROBAR_SOLICITUD: "Aprobó una solicitud",
  ARANCEL_CREAR: "Creó una tarifa",
  ARANCEL_DESACTIVAR: "Desactivó una tarifa",
  ARANCEL_EDITAR: "Editó una tarifa",
  BLOQUEAR_ACCESO: "Bloqueó un acceso",
  CAMBIAR_EMAIL: "Cambió su correo",
  CAMBIAR_PASSWORD: "Cambió su contraseña",
  CAMBIO_PARAMETRO_ESCUELA: "Cambió un parámetro de la escuela",
  CAMBIO_PARAMETRO_FORMULA: "Cambió un parámetro de la fórmula",
  CANCELAR_VINCULO: "Canceló un vínculo familiar",
  CATEGORIA_RANGO_EDITAR: "Editó los rangos de una categoría",
  CONCEPTO_COBRO_BORRAR: "Borró un concepto de cobro",
  CONCEPTO_COBRO_CREAR: "Creó un concepto de cobro",
  CONCEPTO_COBRO_EDITAR: "Editó un concepto de cobro",
  CONFIGURAR_LOGRO_ESCUELA: "Configuró un logro de la escuela",
  CONFIRMAR_VINCULO: "Confirmó un vínculo familiar",
  CONVERTIR_LEAD: "Convirtió un contacto en escuela",
  CREAR_CODIGO_INVITACION: "Creó un código de invitación",
  CREAR_CUENTA_FAMILIA: "Creó una cuenta de familia",
  CREAR_DT: "Creó un entrenador",
  CREAR_ESCUELA: "Creó una escuela",
  CREAR_JUGADOR: "Creó un jugador",
  CREAR_LOGRO: "Creó un logro",
  CREAR_STAFF: "Agregó una persona al staff",
  DESACTIVAR_CODIGO_INVITACION: "Desactivó un código de invitación",
  DESACTIVAR_LOGRO: "Desactivó un logro",
  DESBLOQUEAR_ACCESO: "Desbloqueó un acceso",
  DESCARTAR_VINCULO: "Descartó un vínculo familiar",
  DESCUENTO_ASIGNAR_JUGADORES: "Asignó jugadores a un descuento",
  DESCUENTO_CREAR: "Creó un descuento",
  DESCUENTO_DESACTIVAR: "Desactivó un descuento",
  DESCUENTO_EDITAR: "Editó un descuento",
  EDITAR_DATOS_JUGADOR: "Editó los datos de un jugador",
  EDITAR_DT: "Editó un entrenador",
  EDITAR_ESCUELA: "Editó una escuela",
  EDITAR_FICHA_MEDICA: "Editó una ficha médica",
  EDITAR_JUGADOR: "Editó un jugador",
  EDITAR_LOGRO: "Editó un logro",
  EDITAR_MARCA: "Editó la marca de la escuela",
  EDITAR_PAGINA_PUBLICA: "Editó la página pública",
  EDITAR_MI_CUENTA: "Editó su cuenta",
  EDITAR_PIE_HABIL: "Editó el pie hábil",
  EDITAR_STAFF: "Editó una persona del staff",
  EDITAR_USUARIO: "Editó una cuenta",
  EGRESO_ELIMINAR: "Eliminó un egreso",
  EGRESO_REGISTRAR: "Registró un egreso",
  ELIMINAR_ANUNCIO: "Eliminó un anuncio",
  ELIMINAR_HISTORIAL_SALUD: "Eliminó un historial de salud",
  ELIMINAR_JUGADOR: "Eliminó un jugador",
  ELIMINAR_LESION: "Eliminó una lesión",
  ELIMINAR_MEDICION: "Eliminó una medición",
  ELIMINAR_STAFF: "Quitó una persona del staff",
  ENVIAR_CODIGO_INVITACION: "Envió un código de invitación",
  ESCUELA_DATOS_PAGO: "Cambió los datos de pago",
  EXPORT_ASISTENCIA: "Descargó la asistencia",
  EXPORT_AUDITORIA: "Descargó la auditoría",
  EXPORT_CONTACTOS: "Descargó los contactos",
  EXPORT_EVALUACIONES: "Descargó las evaluaciones",
  EXPORT_JUGADORES: "Descargó los jugadores",
  EXPORT_MEMBRESIAS: "Descargó las cuotas",
  EXPORT_PLANTILLA_EVALUACIONES: "Descargó la planilla de evaluaciones",
  EXPORT_PLANTILLA_SIMULADOR: "Descargó la planilla del simulador",
  EXPORT_REPORTE: "Descargó un reporte",
  EXPORT_RESULTADOS: "Descargó los resultados",
  FIJAR_PASSWORD: "Definió su contraseña",
  FINALIZAR_SOPORTE: "Terminó una sesión de soporte",
  FONDO_CREAR: "Creó un fondo de carta",
  FONDO_EDITAR: "Editó un fondo de carta",
  FONDO_ELIMINAR: "Eliminó un fondo de carta",
  IMPORTAR_EVALUACIONES: "Importó evaluaciones",
  IMPORTAR_JUGADORES: "Importó jugadores",
  INACTIVAR_JUGADOR: "Inactivó un jugador",
  INGRESO_CORRECTO: "Inició sesión",
  INGRESO_FALLIDO: "Falló al iniciar sesión",
  INICIAR_SOPORTE: "Abrió una sesión de soporte",
  LEER_FICHA_MEDICA: "Consultó una ficha médica",
  LEER_SALUD_JUGADOR: "Consultó la salud de un jugador",
  MEMBRESIA_ANULAR_COBRO: "Anuló un cobro",
  MEMBRESIA_GENERAR_PERIODO: "Generó las cuotas de un período",
  MEMBRESIA_REGISTRAR: "Registró una cuota",
  MEMBRESIA_SALDAR_SIN_COSTO: "Saldó una cuota sin costo",
  OTORGAR_AUTORIZACION_SALUD: "Autorizó los datos de salud",
  OTORGAR_CONSENTIMIENTO: "Autorizó la foto",
  OTORGAR_LOGRO: "Otorgó un logro",
  PAGO_ANULAR: "Anuló un pago",
  PAGO_APROBAR: "Aprobó un pago",
  PAGO_APROBAR_LOTE: "Aprobó varios pagos",
  PAGO_RECHAZAR: "Rechazó un pago",
  PAGO_REGISTRAR_ESCUELA: "Registró un pago",
  PAGO_REPORTAR: "Reportó un pago",
  POLITICA_ACEPTADA: "Aceptó la política de datos",
  QUITAR_PARAMETRO_ESCUELA: "Quitó un parámetro de la escuela",
  REACTIVAR_JUGADOR: "Reactivó un jugador",
  RECHAZAR_SOLICITUD: "Rechazó una solicitud",
  RECHAZAR_VINCULO: "Rechazó un vínculo familiar",
  REGISTRAR_LESION: "Registró una lesión",
  REGISTRAR_MEDICION: "Registró una medición",
  REGISTRAR_REGRESO_LESION: "Registró el regreso de una lesión",
  RESET_PASSWORD_DT: "Reinició la clave de un entrenador",
  RESET_PASSWORD_FAMILIA: "Reinició la clave de una familia",
  RESET_PASSWORD_USUARIO: "Reinició la clave de una cuenta",
  RESTAURAR_JUGADOR: "Restauró un jugador",
  REVOCAR_AUTORIZACION_SALUD: "Retiró la autorización de salud",
  REVOCAR_CONSENTIMIENTO: "Retiró la autorización de la foto",
  SOLICITAR_CAMBIO_EMAIL: "Pidió cambiar su correo",
  SOLICITAR_VINCULO: "Pidió vincularse a un jugador",
  SOPORTE_HABILITA_ESCRITURA: "Habilitó la escritura en soporte",
  SUBIR_ESCUDO: "Cambió el escudo",
  TOPE_DE_INTENTOS_VINCULO: "Llegó al tope de intentos de vínculo",
  VALIDAR_PROGRESO_SEMANAL: "Validó el progreso semanal",
  VERIFICAR_EMAIL: "Verificó su correo",
};

const ENTIDADES: Record<string, string> = {
  Anuncio: "Anuncio",
  Arancel: "Tarifa",
  Asistencia: "Asistencia",
  AuditLog: "Auditoría",
  CategoriaRangoFisico: "Rangos de la categoría",
  CodigoInvitacion: "Código de invitación",
  ConceptoCobro: "Concepto de cobro",
  DescuentoRegla: "Descuento",
  Egreso: "Egreso",
  Entrenador: "Entrenador",
  Escuela: "Escuela",
  Evaluacion: "Evaluación",
  Evento: "Evento",
  FondoCarta: "Fondo de carta",
  Jugador: "Jugador",
  Lead: "Contacto comercial",
  Logro: "Logro",
  LogroJugador: "Logro de un jugador",
  Membresia: "Cuota",
  Pago: "Pago",
  ParametroEscuela: "Parámetro de la escuela",
  ParametroFormula: "Parámetro de la fórmula",
  ProgresoSemanal: "Progreso semanal",
  SoporteSesion: "Sesión de soporte",
  Staff: "Staff",
  User: "Cuenta",
};

const ROLES_VISIBLES: Record<string, string> = {
  SUPER_ADMIN: "Súper admin",
  ESCUELA_ADMIN: "Dirección",
  DT: "Entrenador",
  JUGADOR: "Familia",
};

/** Un código sin nombre (viejo o nuevo) se muestra legible, nunca vacío. */
function legible(codigo: string): string {
  const texto = codigo.replace(/_/g, " ").toLowerCase();
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export function tieneEtiquetaAccion(codigo: string): boolean {
  return Object.hasOwn(ACCIONES, codigo);
}

export function tieneEtiquetaEntidad(codigo: string): boolean {
  return Object.hasOwn(ENTIDADES, codigo);
}

export const etiquetaAccion = (codigo: string) => ACCIONES[codigo] ?? legible(codigo);
export const etiquetaEntidad = (codigo: string) => ENTIDADES[codigo] ?? legible(codigo);
export const etiquetaRol = (codigo: string) => ROLES_VISIBLES[codigo] ?? legible(codigo);
