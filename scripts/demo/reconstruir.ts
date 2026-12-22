/**
 * Reconstruye la escuela demo (`/e/elite`) con las mismas cuentas y el mismo
 * enlace. Solo borra y vuelve a crear filas de ESA escuela, en una sola
 * transacción: si algo falla, no cambia nada.
 *
 * Uso:
 *   npx tsx scripts/demo/reconstruir.ts --esquema=qa              # qué haría
 *   npx tsx scripts/demo/reconstruir.ts --esquema=qa --ejecutar   # ensayo
 *   npx tsx scripts/demo/reconstruir.ts                           # qué haría en la base real
 *   npx tsx scripts/demo/reconstruir.ts --ejecutar --confirmar=elite
 *
 * Si alguien se sumó después a la escuela demo (p. ej. el personaje de los videos
 * y su familia), se frena: borrarlos exige además --borrar-cuentas-extra.
 *
 * No toca contraseñas, auditoría ni el catálogo global de logros y fondos.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";
import { opcionesPgDesdeUrl } from "../../src/lib/db-schema";
import { schemaDeUrl } from "../guardia-borrado.mjs";
import { construirDemo, motivoDeRechazo, CUENTAS, ENTRENADOR_ID, ESCUELA_ID } from "./datos-la-cantera";

const args = process.argv.slice(2);
const EJECUTAR = args.includes("--ejecutar");
const CONFIRMADO = args.includes("--confirmar=elite");
const BORRAR_EXTRAS = args.includes("--borrar-cuentas-extra");
const esquema = args.find((a) => a.startsWith("--esquema="))?.split("=")[1];
const desconocido = args.find(
  (a) =>
    !["--ejecutar", "--confirmar=elite", "--borrar-cuentas-extra"].includes(a) &&
    !a.startsWith("--esquema="),
);

function fallar(mensaje: string): never {
  console.error(`\n${mensaje}`);
  process.exit(1);
}

if (desconocido) fallar(`Opción desconocida: ${desconocido}`);
if (esquema !== undefined && esquema !== "qa" && esquema !== "e2e") {
  fallar("--esquema solo admite qa o e2e.");
}
const base = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!base) fallar("DIRECT_URL o DATABASE_URL requerida.");

const url = new URL(base);
if (esquema) url.searchParams.set("schema", esquema);
const conexion = url.toString();
const lectura = schemaDeUrl(conexion);
if (!lectura.ok) fallar("No se pudo interpretar la URL de la base.");
if (EJECUTAR && lectura.schema === "public" && !CONFIRMADO) {
  fallar("La base es la real (schema public). Agrega --confirmar=elite para escribir en ella.");
}

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: conexion }, opcionesPgDesdeUrl(conexion)),
});

async function main() {
  console.log(`Base: schema "${lectura.ok ? lectura.schema : "?"}"`);

  const escuela = await db.escuela.findUnique({ where: { slug: "elite" } });
  const cuentas = await db.user.findMany({
    where: { escuelaId: ESCUELA_ID },
    select: { id: true, email: true },
  });
  const rechazo = motivoDeRechazo(escuela, cuentas.map((c) => c.email));
  if (rechazo) fallar(rechazo);
  const faltan = Object.values(CUENTAS).filter((id) => !cuentas.some((c) => c.id === id));
  if (faltan.length > 0) fallar(`Faltan cuentas demo: ${faltan.join(", ")}`);
  const entrenador = await db.entrenador.findUnique({ where: { id: ENTRENADOR_ID } });
  if (entrenador?.escuelaId !== ESCUELA_ID) fallar("Falta el entrenador demo.");

  const escuelaId = ESCUELA_ID;
  const [jugadores, conFoto, eventos, pagos] = await Promise.all([
    db.jugador.count({ where: { escuelaId } }),
    db.jugador.count({ where: { escuelaId, fotoUrl: { not: null } } }),
    db.evento.count({ where: { escuelaId } }),
    db.pago.count({ where: { escuelaId } }),
  ]);
  const extras = cuentas.filter((c) => !(Object.values(CUENTAS) as string[]).includes(c.id));
  const datos = construirDemo(new Date());

  console.log(`\nSe borra de la escuela demo "${escuela!.nombre}":`);
  console.log(`  ${jugadores} jugadores (${conFoto} con foto), ${eventos} eventos, ${pagos} pagos`);
  console.log(`  ${extras.length} cuentas demo adicionales`);
  console.log(`Se crea "${datos.escuela.nombre}":`);
  console.log(
    `  ${datos.jugadores.length} jugadores, ${datos.evaluaciones.length} evaluaciones, ` +
      `${datos.eventos.length} eventos, ${datos.asistencias.length} asistencias`,
  );
  console.log(
    `  ${datos.membresias.length} cuotas, ${datos.pagos.length} pagos, ${datos.egresos.length} gastos`,
  );
  if (!EJECUTAR) {
    console.log("\nSimulación: no se escribió nada. Usa --ejecutar para aplicarlo.");
    return;
  }

  if (extras.length > 0 && !BORRAR_EXTRAS) {
    fallar(
      `Hay ${extras.length} cuenta(s) sumadas después de la siembra, con su avance. ` +
        "Para borrarlas agrega --borrar-cuentas-extra.",
    );
  }

  const catalogo = await db.logro.findMany({
    where: { escuelaId: null, codigo: { in: datos.logros.map((l) => l.codigo) } },
    select: { id: true, codigo: true },
  });
  const leyenda = await db.fondoCarta.findUnique({ where: { codigo: "LEYENDA" }, select: { id: true } });
  const logros = datos.logros.flatMap((l) => {
    const logroId = catalogo.find((c) => c.codigo === l.codigo)?.id;
    return logroId
      ? [{ escuelaId, jugadorId: l.jugadorId, logroId, otorgadoEn: l.otorgadoEn }]
      : [];
  });

  await db.$transaction(
    async (tx) => {
      // Borrado, en orden de llaves foráneas y SIEMPRE acotado a la escuela demo.
      const porJugador = { jugador: { escuelaId } };
      await tx.pagoAplicacion.deleteMany({ where: { pago: { escuelaId } } });
      await tx.pagoMedio.deleteMany({ where: { pago: { escuelaId } } });
      await tx.pago.deleteMany({ where: { escuelaId } });
      await tx.membresia.deleteMany({ where: { escuelaId } });
      await tx.jugadorDescuento.deleteMany({ where: porJugador });
      await tx.descuentoRegla.deleteMany({ where: { escuelaId } });
      await tx.arancel.deleteMany({ where: { escuelaId } });
      await tx.egreso.deleteMany({ where: { escuelaId } });
      await tx.staff.deleteMany({ where: { escuelaId } });
      await tx.conceptoCobro.deleteMany({ where: { escuelaId } });
      await tx.mensaje.deleteMany({ where: { conversacion: { escuelaId } } });
      await tx.conversacion.deleteMany({ where: { escuelaId } });
      await tx.anuncio.deleteMany({ where: { escuelaId } });
      await tx.notificacion.deleteMany({ where: { user: { escuelaId } } });
      await tx.observacionJugador.deleteMany({ where: { escuelaId } });
      await tx.progresoSemanal.deleteMany({ where: { escuelaId } });
      await tx.objetivoJugador.deleteMany({ where: { escuelaId } });
      await tx.logroJugador.deleteMany({ where: { escuelaId } });
      await tx.logroEscuela.deleteMany({ where: { escuelaId } });
      await tx.logro.deleteMany({ where: { escuelaId } });
      await tx.fondoDesbloqueado.deleteMany({ where: porJugador });
      await tx.statsCalculados.deleteMany({ where: { escuelaId } });
      await tx.evaluacion.deleteMany({ where: { escuelaId } });
      await tx.estadisticaPartido.deleteMany({ where: { escuelaId } });
      await tx.jugadorConvocado.deleteMany({ where: porJugador });
      await tx.asistencia.deleteMany({ where: { escuelaId } });
      await tx.evento.deleteMany({ where: { escuelaId } });
      await tx.codigoInvitacion.deleteMany({ where: { escuelaId } });
      await tx.medicionCorporal.deleteMany({ where: { escuelaId } });
      await tx.lesionJugador.deleteMany({ where: { escuelaId } });
      await tx.jugador.deleteMany({ where: { escuelaId } });
      await tx.categoriaRangoFisico.deleteMany({ where: { escuelaId } });
      await tx.entrenadorCategoria.deleteMany({ where: { entrenador: { escuelaId } } });
      await tx.categoria.deleteMany({ where: { escuelaId } });
      await tx.cancha.deleteMany({ where: { sede: { escuelaId } } });
      await tx.sede.deleteMany({ where: { escuelaId } });
      await tx.parametroEscuela.deleteMany({ where: { escuelaId } });
      await tx.entrenador.deleteMany({ where: { escuelaId, id: { not: ENTRENADOR_ID } } });
      await tx.user.deleteMany({ where: { escuelaId, id: { notIn: Object.values(CUENTAS) } } });

      // Creación.
      await tx.escuela.update({
        where: { id: escuelaId },
        data: { ...datos.escuela, ultimoRecibo: datos.ultimoRecibo },
      });
      for (const { id, ...usuario } of datos.usuarios) {
        await tx.user.update({ where: { id }, data: usuario });
      }
      await tx.sede.create({ data: datos.sede });
      await tx.cancha.createMany({ data: datos.canchas });
      await tx.categoria.createMany({ data: datos.categorias });
      await tx.categoriaRangoFisico.createMany({ data: datos.rangos });
      await tx.entrenadorCategoria.createMany({ data: datos.entrenadorCategorias });
      await tx.jugador.createMany({ data: datos.jugadores });
      await tx.evaluacion.createMany({ data: datos.evaluaciones });
      await tx.statsCalculados.createMany({ data: datos.stats });
      await tx.evento.createMany({ data: datos.eventos });
      await tx.asistencia.createMany({ data: datos.asistencias });
      await tx.jugadorConvocado.createMany({ data: datos.convocados });
      await tx.estadisticaPartido.createMany({ data: datos.estadisticas });
      await tx.conceptoCobro.createMany({ data: datos.conceptos });
      await tx.arancel.createMany({ data: datos.aranceles });
      await tx.descuentoRegla.create({ data: datos.descuentoRegla });
      await tx.jugadorDescuento.create({ data: datos.jugadorDescuento });
      await tx.membresia.createMany({ data: datos.membresias });
      await tx.pago.createMany({ data: datos.pagos });
      await tx.pagoMedio.createMany({ data: datos.medios });
      await tx.pagoAplicacion.createMany({ data: datos.aplicaciones });
      await tx.egreso.createMany({ data: datos.egresos });
      await tx.staff.createMany({ data: datos.staff });
      await tx.anuncio.createMany({ data: datos.anuncios });
      await tx.conversacion.create({ data: datos.conversacion });
      await tx.mensaje.createMany({ data: datos.mensajes });
      await tx.observacionJugador.createMany({ data: datos.observaciones });
      await tx.objetivoJugador.createMany({ data: datos.objetivos });
      await tx.progresoSemanal.createMany({ data: datos.progresos });
      await tx.logroJugador.createMany({ data: logros });
      if (leyenda) {
        await tx.fondoDesbloqueado.createMany({
          data: datos.heroes.map((jugadorId) => ({ jugadorId, fondoId: leyenda.id })),
        });
        await tx.jugador.updateMany({
          where: { escuelaId, id: { in: datos.heroes } },
          data: { fondoEquipadoId: leyenda.id },
        });
      }
      await tx.notificacion.createMany({ data: datos.notificaciones });
      await tx.auditLog.create({
        data: {
          actorId: "script:demo",
          actorRol: "SISTEMA",
          accion: "RECONSTRUIR_ESCUELA_DEMO",
          entidad: "Escuela",
          entidadId: escuelaId,
          escuelaId,
        },
      });
    },
    { maxWait: 20_000, timeout: 180_000 },
  );

  console.log("\nEscuela demo reconstruida.");
  if (logros.length < datos.logros.length) {
    console.log(`Aviso: ${datos.logros.length - logros.length} logros no están en el catálogo.`);
  }
}

main()
  .catch((e) => {
    console.error("Falló sin cambios (transacción revertida):", e instanceof Error ? e.message : e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
