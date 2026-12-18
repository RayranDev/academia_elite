import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { opcionesPgDesdeUrl } from "@/lib/db-schema";

/**
 * Numera los pagos aprobados o anulados que quedaron sin recibo: los que la
 * versión anterior de la app aprobó mientras se desplegaba la numeración.
 *
 * Idempotente: solo toca pagos con `numeroRecibo: null`.
 *
 * Uso:
 *   DIRECT_URL=<prod-directa> npx tsx scripts/backfill-recibos.ts --dry-run
 *   DIRECT_URL=<prod-directa> npx tsx scripts/backfill-recibos.ts
 */

const DRY_RUN = process.argv.includes("--dry-run");

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DIRECT_URL o DATABASE_URL requerida.");
}
const adapter = new PrismaPg({ connectionString }, opcionesPgDesdeUrl(connectionString));
const db = new PrismaClient({ adapter });

async function main() {
  const pendientes = await db.pago.findMany({
    where: { numeroRecibo: null, estado: { in: ["APROBADO", "ANULADO"] } },
    select: { id: true, escuelaId: true },
    orderBy: [{ revisadoEn: "asc" }, { createdAt: "asc" }],
  });
  console.log(`Pagos sin número de recibo: ${pendientes.length}`);
  if (DRY_RUN) return;

  for (const { id, escuelaId } of pendientes) {
    await db.$transaction(async (tx) => {
      // El incremento bloquea la fila de la escuela: no choca con un cobro en curso.
      const { ultimoRecibo } = await tx.escuela.update({
        where: { id: escuelaId },
        data: { ultimoRecibo: { increment: 1 } },
        select: { ultimoRecibo: true },
      });
      await tx.pago.update({ where: { id }, data: { numeroRecibo: ultimoRecibo } });
    });
  }
  console.log(`Recibos numerados: ${pendientes.length}`);
}

main()
  .catch((e) => {
    console.error("Backfill falló:", e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
