/**
 * `npm run db:local:iniciar` / `npm run db:local:detener`.
 *
 * Con `--si-hace-falta` (lo usa `test:e2e`) no hace nada cuando ya se indicó
 * otra base local en `E2E_DATABASE_URL`.
 */
import { LOG, PUERTO, detener, iniciar } from "./cluster";

async function main() {
  const [accion, ...flags] = process.argv.slice(2);
  if (accion === "detener") {
    console.log(detener() ? "Base local detenida." : "La base local no estaba encendida.");
    return;
  }
  if (accion !== "iniciar") throw new Error("Usa: iniciar | detener");
  if (flags.includes("--si-hace-falta") && process.env.E2E_DATABASE_URL) return;
  await iniciar();
  console.log(
    `Base local de pruebas lista en 127.0.0.1:${PUERTO} (log: ${LOG}). Se apaga con \`npm run db:local:detener\`.`,
  );
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
