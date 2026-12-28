# MANUAL DE USO — Fútbol Career Mode

Guía por rol. Las credenciales de las cuentas demo son de uso interno del
equipo y viven en [ACADEMIA-ELITE-DEMO.md](ACADEMIA-ELITE-DEMO.md), no acá.

> Si alguna vez ves una pantalla de sesión expirada, entra a `/api/salir` y
> vuelve a iniciar sesión.
>
> **La campana** 🔔 (arriba a la derecha, en todos los paneles) avisa
> convocatorias, mensajes nuevos, solicitudes y demás. Tocá un ítem para ir
> directo a esa sección; se marca como leído solo.

## Primer ingreso con contraseña temporal

Toda contraseña temporal (alta o restablecimiento) sirve solo para entrar: la app
pide crear una propia antes de mostrar cualquier pantalla. Además, cuando una
cuenta de familia verifica su correo (con el código que llega a su buzón) crea otra
contraseña nueva en ese mismo paso, se cierran sus demás sesiones y la anterior
deja de servir; después se inicia sesión de nuevo.

## 1. Súper Admin (`/admin`)

1. **Leads**: revisa el pipeline (Nuevo → Contactado → Convertido/Descartado).
   Para incorporar una escuela: abre el lead → **"Convertir → escuela"** →
   completa nombre, slug y email del administrador → el sistema crea la escuela
   y su cuenta admin con una **contraseña temporal** (comunícala por canal
   seguro; se muestra una sola vez).
2. **Escuelas**: listado global. Para ver el detalle de una escuela (jugadores,
   configuración) necesitás abrir una **sesión de soporte**: elegís un motivo
   (queda auditado) y arranca en **solo lectura**. Si necesitás escribir, la
   habilitás con otro motivo — no es un simple toggle, cada paso queda
   registrado. Se cierra sola a los **60 minutos**; el aviso de arriba muestra la
   hora. El Súper Admin **no** tiene acceso ambiental a los datos de un
   tenant fuera de esa sesión.
3. **Usuarios**: gestión global de cuentas (de cualquier escuela): edición,
   activar/desactivar, reiniciar contraseña.
4. **Parámetros**: ajusta el peso de MEN en el OVR y otros valores del motor de
   stats. Cada cambio queda **auditado** y solo afecta a evaluaciones futuras.
5. **Fondos**: administra el catálogo de fondos de carta (requisitos, disponi-
   bilidad) que las escuelas y jugadores desbloquean por mérito.
6. **Logros**: catálogo global de logros (además de los propios que cada DT
   puede crear para su escuela).
7. **Simulador**: probá combinaciones de medidas/fondo/foto y mirá el OVR y la
   carta resultante, sin guardar nada real.
8. **Auditoría**: consulta las acciones sensibles registradas, con filtros por
   entidad, acción, actor y rango de fechas.
9. **Borrar el historial de salud** (solo cuando la familia lo pida): con la
   sesión de soporte en modo escritura, en Jugadores → **"Borrar salud"**, escribe
   el motivo y confirma. Borra ficha médica, estatura, peso y lesiones de ese
   jugador. **No se puede deshacer.**

## 2. Administrador de Escuela (`/escuela`)

1. **Branding**: configura el color (white-label), nombre, logo y la frecuencia
   de evaluación. El color tiñe los acentos de todos los paneles de tu escuela.
2. **Categorías**: crea categorías (ej. Sub-12, años 2014–2015).
3. **Sedes**: registra sedes y sus canchas.
4. **DTs**: crea cuentas de director técnico asignándoles categorías (reciben
   una **contraseña temporal**).
5. **Jugadores**: gestión global de tu plantel, con botones para **descargar
   Excel** de jugadores, evaluaciones y contactos/nómina (útil para citar a
   las familias). **"+ Nuevo jugador"** abre el alta por pasos (jugador,
   emergencia, acudiente y confirmar): puedes cargar todo de una vez, y todo lo que
   no es identidad básica es opcional. El alta no pide datos de salud: los autoriza
   y carga la familia desde su cuenta. Si cargas al acudiente, se crea su cuenta
   con una **contraseña temporal que se muestra una sola vez**. El **pie hábil** se
   elige en el alta o en **"Editar"**. **"Físico"** registra estatura, peso y
   lesiones (solo si la familia autorizó los datos de salud); un registro
   equivocado se elimina y queda auditado. Recibes un aviso cuando una familia
   cambia la ficha médica o retira la autorización.
   **Vínculos por confirmar**: cuando alguien se vincula con los códigos a un
   jugador que ya tenías, o cuando un entrenador inscribe a un jugador y crea la cuenta de
   su familia, te llega un aviso y aparece arriba de la lista. Las de un entrenador dicen
   **«Inscripción de un entrenador»** y quién fue: la familia no pidió nada con el
   código, así que confirma solo si conoces a esa persona. Confirma
   solo si sabes que es su padre, madre o representante legal; hasta entonces esa
   cuenta no ve nada del jugador. **Solo puedes confirmar cuando la cuenta tiene el
   correo verificado** (la lista lo indica). Si la fila dice **«Cuenta existente»**, no es
   una cuenta nueva: es una familia que ya tiene hijos confirmados (la fila dice cuáles)
   y pide sumar a otro; si la rechazas, la cuenta sigue activa con los hijos que ya tenía.
   Si rechazas, se quita el vínculo y, si la
   cuenta no tiene otro jugador, se desactiva; la familia puede volver a registrarse
   con el mismo correo (si no recuerda la contraseña, la recupera con «¿Olvidaste tu
   contraseña?»). La plataforma también puede reactivarla, pero entonces queda sin contraseña y hay que restablecerla.
   Solo tú puedes dar de alta un jugador con el correo de una familia que ya tiene
   cuenta. Si esa cuenta **no ha verificado su correo**, al vincular se anula su
   contraseña, se quitan sus solicitudes sin confirmar (la app te avisa cuántas) y ves
   una temporal nueva (una sola vez): entrégasela a la familia.
6. **Asistencia**: matriz de evolución mensual por categoría (semáforo
   verde/ámbar/rojo) + exportar.
7. **Ranking**: top OVR y goleadores de la escuela + descargar resultados
   (partidos y estadística individual).
8. **Precios** (`/escuela/aranceles`): tu lista de precios. Cargá un monto por
   **categoría** y **concepto** (mensualidad, matrícula, indumentaria, torneo,
   transporte). Reglas útiles:
   - El precio de una categoría **gana** sobre el general ("todas las
     categorías"), así que podés tener un precio base y excepciones.
   - Si dejás la fecha vacía rige desde hoy. Si ponés una **fecha futura**, el
     aumento queda **programado** y no se aplica hasta entonces — podés cargar en
     enero el precio que arranca en marzo.
   - Los precios viejos no se borran: quedan como **historial**.
9. **Membresías**: la cobranza.
   - **"Generar cuotas del mes"** crea la cuota de **todos los jugadores
     activos** de un click, con el precio que corresponde a cada categoría. Podés
     repetirlo sin miedo: **las cuotas que ya existen no se tocan**, así que
     nunca pisa un pago ya registrado. Te dice exactamente qué pasó ("137
     creadas, 13 ya existían").
   - Si una categoría no tiene precio cargado, esas cuotas se crean **sin monto**
     y te avisa cuántas, para que las completes a mano.
   - **Cobrar** pide el **medio** (efectivo, transferencia, Nequi, Daviplata) y
     el **comprobante**, y deja un pago registrado en **Pagos**. No hay otro modo
     de marcar una cuota como pagada: toda la plata queda en el mismo historial.
     Una beca total (neto 0) se **da por saldada** sin pago.
   - Una cuota pagada o con un pago en revisión **no cambia de monto**: primero
     se anula el cobro.
   - **"Vencida" no se elige a mano**: una cuota pendiente se marca vencida sola
     cuando el mes cierra sin pago.
   - El **descuento** (beca, hermano) se resta del monto; el total y el export
     usan el **neto**.
   - Los filtros de arriba y los enlaces del dashboard te llevan directo a las
     vencidas o pendientes.
   - El bloqueo de acceso por mora se gestiona desde la **ficha del jugador**,
     no acá: la app te muestra la deuda, pero **no bloquea sola**.
   - En **Pagos**, escribí los **datos de pago para las familias** (cuenta, Nequi,
     dónde pagar en efectivo): es lo que ven antes de reportar un pago. Cada pago
     de la bandeja muestra de qué jugador es.
   - En **Egresos** podés elegir qué **mes** mirar.
   - **Reportes** es lo que se le entrega al contador. Los tres se bajan en
     **Excel** y se pueden **imprimir o guardar en PDF**:
     - **Libro de caja**: lo que entró y salió en un mes, por el día en que se
       movió la plata (no por el mes de la cuota), con saldo y total por medio
       de pago para cuadrar contra Nequi o el banco.
     - **Cartera por edades**: quién debe hoy, hace cuánto (1-30, 31-60, 61-90
       días o más), con teléfono y correo de la familia. Avisa si hay un pago en
       revisión, para no llamar a quien ya pagó.
     - **Estado de cuenta**: todas las cuotas de un jugador, con sus recibos.
   - **Recibos**: cada pago aprobado recibe un número consecutivo de tu escuela.
     No cambia nunca; si el cobro se anula, el recibo queda marcado **Anulado**.
     No es una factura electrónica: eso se ve con tu contador.
10. **Códigos**: genera códigos de invitación por categoría (usos + caducidad)
    y compártelos con las familias.
11. **Anuncios**: publica anuncios globales o por categoría; marca "mostrar al
    jugador" para que aparezcan como noticia del club.
12. **Informe de progreso**: en Jugadores → **"Informe"**, el recorrido de un
    jugador entre dos fechas, listo para imprimir o guardar en PDF (ver abajo).

> **Resumen** (`/escuela`) empieza por **"Por atender"**: pagos por revisar, familias por
> confirmar, jugadores en mora, cartas sin estrenar o vencidas. Cada renglón lleva a su lista
> ya filtrada y lo que está en cero no aparece. Después, el **plantel** (asistencia de las
> últimas ocho semanas, OVR promedio, cartas por nivel) y la **cobranza del mes**.
> En una escuela nueva, arriba aparece **"Pon en marcha tu escuela"**: qué paso
> sigue y dónde se hace. Se marca sola y desaparece al completar los seis.

## 3. DT / Entrenador (`/dt`)

1. **Hoy**: tu home. El o los eventos de hoy (con acceso directo a arrancar la
   sesión), los jugadores que esperan su primera evaluación, las evaluaciones
   vencidas (primero las más viejas), tus solicitudes pendientes y **"Lo que
   viene"**, que avisa si un partido no tiene convocatoria. Al guardar una
   evaluación, la familia recibe un aviso con enlace a la carta.
2. **Plantilla**: ves tus jugadores como mini-cartas; en rojo los que tienen la
   evaluación vencida. **"+ Nuevo jugador"** abre el alta por pasos; como DT
   cargas alergias, apto médico, contacto de emergencia y al acudiente (la
   escuela completa documento, EPS y RH). En la ficha del jugador, **"Físico y
   lesiones"** te deja cambiar el pie hábil y, con la autorización de salud,
   registrar estatura, peso y lesiones desde el celular. Si una familia de tu
   categoría cambia la ficha médica o retira la autorización, te llega un aviso.
   Si el correo del acudiente ya tiene cuenta, el alta la hace la administración. No puedes
   usar tu propio correo (ni una variante suya) como el del acudiente. **La cuenta que
   creas para la familia queda por confirmar:** la dirección de la escuela debe confirmar
   que es su acudiente, y hasta entonces la familia entra pero no ve nada del jugador.
   Puedes restablecer la contraseña de una familia solo si todos sus hijos son de
   tus categorías; si no, la restablece la administración.
3. **Solicitudes**: aprueba o rechaza a las familias que se registraron con un
   código. Al aprobar, el jugador pasa a ACTIVO.
4. **Evaluar**: abre un jugador → **"Evaluar ahora"** → carga 4 pruebas físicas
   (medidas reales), 4 técnicas y 4 de mentalidad (1–10) + observaciones
   privadas. Al guardar, **la carta nace/recalcula** con OVR y sello MEN. Las
   evaluaciones no se editan: si te equivocás, pedile al admin que la anule y
   creá una nueva.
   - **Si el jugador es portero, el bloque técnico cambia solo**: en vez de
     control, pase, tiro y regate te pide **blocaje/atajada**,
     **distribución/saque**, **juego aéreo** y **achique y 1v1**. Son las cuatro
     notas de su oficio, y el motor las usa con una fórmula propia — el DEF de un
     arquero lo manda su blocaje, no su resistencia.
   - Los arqueros evaluados **antes** de este cambio conservan su carta anterior
     hasta que los vuelvas a medir: una evaluación es la foto de un día y no se
     reescribe hacia atrás.
5. **Ficha del jugador**: además del historial de evaluaciones, ahí ves el
   **historial de observaciones** que cargaste sobre ese jugador (visibles a
   la familia o privadas), y podés fijarle un objetivo de desarrollo (stat +
   valor meta + fecha). Desde ahí también abrís su **Informe de progreso** y
   dejás un **comentario para la familia** que sale en ese informe.
6. **Calendario**: crea entrenamientos (con repetición semanal) y partidos; en
   PARTIDO elegís vos la convocatoria, en ENTRENAMIENTO se convoca automática-
   mente todo el plantel activo de la categoría. Si después cambia algo, abrí el
   evento y tocá **Editar convocatoria**: sumás o quitás jugadores hasta la hora
   de inicio, quienes siguen conservan su respuesta y solo se avisa a las
   familias de quienes entran o salen.
7. **Modo Sesión** (desde el evento del día): pasás lista (un toque
   confirma, la **X** marca ausente y **Confirmar los que faltan** guarda al
   resto; lo que no confirmes no queda registrado),
   registrás observaciones (marcalas "visible a la familia" si querés que las
   vea) y cerrás la sesión con una nota general.
   - **En un partido** además tenés: marcador en vivo, goles con anotador,
     tarjetas amarilla/roja/azul (podés sumar o quitar en cualquier momento;
     2 amarillas equivalen a roja automáticamente) y una tabla de estadística
     individual (minutos, goles, asistencias) que podés revisar o corregir
     antes de cerrar. El cierre difunde el resultado a las familias **una
     sola vez**.
8. **Progreso**: valida semanalmente los hábitos de tus jugadores (alimenta su
   Mentalidad/Disciplina). Si el responsable ya la validó, no se duplica.
9. **Logros**: otorgá logros a tus jugadores, programá ventanas de disponibi-
   lidad para tu escuela o creá logros propios.
10. **Mensajes**: hilos privados con cada familia sobre su hijo/a.
11. **Anuncios**: publicá anuncios para tus categorías (sección separada de
    Mensajes).

## 4. Familia (padre/tutor) (`/jugador`)

1. **Registro** (solo el padre, la madre o el representante legal): marca la
   declaración de acudiente y acepta las condiciones y la Política. Hay dos caminos:
   - Con un **código de invitación** (`/registro/CÓDIGO`): creas tu cuenta y los
     datos de tu hijo/a. Queda **pendiente** hasta que el DT apruebe.
   - Si la escuela ya lo registró (`/registro`, con el código de escuela y el del
     jugador): tu cuenta queda **esperando que la escuela te confirme**. Hasta
     entonces no ves nada del jugador; puedes cambiar tu contraseña, verificar tu
     correo y cerrar sesión. **Verifica tu correo:** sin eso la escuela no puede
     confirmarte. Al verificarlo creas una contraseña nueva (así solo tú entras a
     la cuenta) y la app te pide iniciar sesión de nuevo. Te avisa dentro de la app cuando te confirman. Si no la confirma
     (por ejemplo, por un código mal escrito), vuelve a registrarte con el mismo
     correo y contraseña.
2. **Inicio (hub)**: la carta de tu hijo/a con su OVR y nivel, próximos
   eventos, objetivos, último partido, noticias del club y la evolución
   histórica. **Si tienes más de un hijo** confirmado por la escuela, arriba
   aparece **«Viendo a»** con un botón por jugador: eliges a quién mirar y el
   panel entero (inicio, calendario, eventos, logros, fondos, progreso, perfil y
   foto, informe) sigue al jugador elegido; la app recuerda tu elección. Pagos,
   mensajes y Mi cuenta son de la cuenta y muestran a todos tus jugadores. Con un solo
   hijo no cambia nada.
   **Sumar otro hijo:** en **Mi cuenta → Sumar otro hijo** escribes el código del
   jugador (la escuela es la tuya) y vuelves a firmar la declaración de acudiente. Hace
   falta tener el correo verificado y al menos un hijo ya aprobado y confirmado por la
   escuela. Si cambias de idea, en la misma tarjeta puedes **cancelar** la solicitud
   mientras la escuela no la confirme. Mientras la
   escuela no confirme no ves nada de ese jugador y la app te lo dice; si la escuela no
   lo confirma, tu cuenta sigue activa. Puedes tener hasta 3 solicitudes esperando y los
   intentos con código son limitados. Si el código no sirve, la app no dice por qué.
3. **Convocatorias**: confirmá o rechazá la asistencia desde el inicio.
4. **Detalle de un evento**: si es un partido que todavía no arrancó, vas a ver
   un aviso de que la estadística se publica cuando arranque — no es que
   falte, todavía no existe. Una vez jugado, vas a ver minutos, goles,
   asistencias, amarillas/roja/azul y las observaciones del DT que marcó como
   visibles para la familia.
5. **Perfil → Foto**: subí una foto y otorgá el consentimiento. Podés
   **revocarlo cuando quieras**: la carta vuelve al avatar de inmediato.
   En **Perfil → Salud y físico** (una tarjeta por hijo) autorizas o retiras el
   uso de los datos de salud y, con la autorización, cargas la ficha médica, el
   contacto de emergencia, la estatura, el peso y las lesiones. Solo tú puedes
   autorizar. Para autorizar, ver o editar esos datos necesitas el correo
   verificado; retirar la autorización se puede siempre. Puedes corregir lo que
   cargaste tú; lo de la escuela lo corrige la escuela. Si tienes una autorización
   pendiente, verás un aviso en Inicio. Si alguien cambió la ficha mientras la
   editabas, la app te pide abrirla de nuevo.
6. **Progreso**: la validación semanal de hábitos de tu hijo/a (la carga el DT
   o el responsable) y cómo eso mueve Mentalidad/Disciplina.
7. **Fondos**: galería de fondos de carta desbloqueados por mérito (logro,
   nivel de carta, nivel personal) — equipá el que quieras.
8. **Mensajes**: comunicate con el DT en hilos privados sobre tu hijo/a.
9. **Logros**: vitrina de insignias y bonus (los bonus se aplican en la
   **siguiente** evaluación, con tope anti-inflación).
10. **Pagos**: cómo pagarle a la escuela, reportar un pago y, al final, el
    **estado de cuenta** de cada hijo con el recibo de cada pago (también los que
    registró la escuela). Sigue disponible aunque la cuenta esté bloqueada por mora.
    Desde la pantalla de cuenta bloqueada, **"Retirar mis autorizaciones
    (privacidad)"** permite retirar la de la foto y la de salud.
11. **Informe de progreso**: en Inicio → Evolución → **"Ver el informe de
    progreso para imprimir"**.

### El informe de progreso

Lo ven la escuela, el DT (de sus categorías) y la familia (de sus hijos). Por
defecto muestra los últimos 90 días; se puede elegir otro rango.

- Es un informe gráfico: la media y "donde más creció" arriba, las dos cartas, un
  radar (antes contra ahora), la curva de la media, las pruebas físicas, puntos
  "antes → ahora" para técnica y actitud, y barras de asistencia. Al imprimirlo,
  el informe habitual cabe en una hoja.
- La curva muestra hasta las últimas 8 evaluaciones (también las anteriores al
  rango, con el punto vacío). La línea de cada prueba física aparece desde la
  tercera evaluación, y en ella **más arriba es mejor**.
- Compara al jugador **solo consigo mismo**: no hay promedios ni rankings.
- Debajo de cada carta dice qué puntos vienen de logros ("Incluye +2 en PAS por
  logros"). Si no dice nada, la carta es solo lo medido.
- Si entre las dos evaluaciones cambió la forma de calcular (por ejemplo, al pasar
  de categoría), el informe lo avisa: ahí conviene mirar las pruebas y las notas.
- "Antes" es la última evaluación anterior al rango (o la primera dentro de él) y
  "Ahora", la última hasta la fecha final. Las mejoras van en verde; una baja no
  se pinta de rojo.
- Las cartas son las **medidas** en cada evaluación: no suman los puntos de MEN
  por asistencia que muestra la carta del inicio. Cada puntaje usa las exigencias
  de la categoría en la fecha de la prueba.
- Un objetivo figura cumplido solo si se alcanzó antes de su fecha límite, y un
  partido cuenta como jugado si no se lo marcó ausente.
- Trae asistencia, partidos, logros, objetivos cumplidos o en curso y los
  comentarios del DT marcados como visibles para la familia. Las observaciones
  privadas de la evaluación **no** salen.

## Preguntas frecuentes

- **¿Por qué la carta no cambió tras un logro?** Los bonus se aplican en la
  siguiente evaluación, con un máximo acumulado (+3 por defecto).
- **¿La carta se mueve entre evaluaciones?** Sí, por el **sello MEN**: cada
  entrenamiento al que tu hijo/a asiste suma, y cada partido suma más. Eso
  recalcula el OVR del hub todos los días. Si falta seguido, baja — pero se
  recupera volviendo. Lo que **no** se mueve sin una medición real son los stats
  físicos y técnicos (RIT, TIR, PAS, REG, DEF, FIS): esos solo cambian cuando el
  DT vuelve a medir. Es a propósito, y es lo que hace que el OVR signifique algo.
- **¿Puedo repetir "Generar cuotas del mes"?** Sí, sin riesgo: las que ya existen
  no se modifican. Sirve justamente para completar el mes cuando entró un jugador
  nuevo después de la primera corrida.
- **Cobré una cuota por error.** Usá **Anular cobro** y escribí el motivo: el
  pago queda como "Anulado" en el historial y la cuota vuelve a pendiente, lista
  para cobrarse de nuevo. Si ese pago cubría varias cuotas, se reabren todas.
- **¿Por qué veo un avatar y no la foto?** Falta el consentimiento o fue
  revocado.
- **¿Por qué no veo la estadística de un partido?** Todavía no arrancó — se
  publica cuando el DT inicia el Modo Sesión.
- **Olvidé mi contraseña**: en la pantalla de ingreso pulsa «¿Olvidaste tu
  contraseña?», escribe tu correo y usa el código de 6 dígitos que te llega para
  crear una nueva. Si no tienes acceso a ese correo, pide una temporal a la
  administración de tu escuela (o al entrenador, si eres familia y todos tus hijos
  están en sus categorías); queda auditado.
- **No hay rankings entre escuelas**: por privacidad de menores, la
  progresión de tu hijo/a solo se compara consigo mismo; el ranking de
  `/escuela` es interno a tu propia escuela.
