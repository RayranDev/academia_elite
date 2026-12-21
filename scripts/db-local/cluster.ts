/**
 * Cluster PostgreSQL propio para pruebas y para `dev:local`, en `.pg-local/`
 * (ignorada por git; NO en `scratch/`, que se puede borrar en cualquier momento
 * y aquí viven tus datos locales). Escucha solo en 127.0.0.1, en un puerto distinto al del servicio
 * instalado, y no toca ese servicio ni sus datos. Usa los binarios ya
 * instalados (`PG_BIN`); no descarga nada.
 */
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import net from "node:net";
import path from "node:path";

export const PUERTO = 54329;
const BASE = "academia_pruebas";
const USUARIO = "postgres";

export const DIR = path.resolve(__dirname, "..", "..", ".pg-local");
const DATOS = path.join(DIR, "data");
/** Contraseña aleatoria de este cluster: no va al repo (que es público). */
const CLAVE = path.join(DIR, "clave.txt");
export const LOG = path.join(DIR, "servidor.log");

const PG_BIN =
  process.env.PG_BIN ??
  (process.platform === "win32" ? "C:\\Program Files\\PostgreSQL\\18\\bin" : "");

const binario = (nombre: string) => (PG_BIN ? path.join(PG_BIN, nombre) : nombre);

/** URL de conexión, o `null` si el cluster todavía no se creó. */
export function urlDelCluster(): string | null {
  if (!existsSync(CLAVE) || !existsSync(path.join(DATOS, "PG_VERSION"))) return null;
  const clave = readFileSync(CLAVE, "utf8").trim();
  return `postgresql://${USUARIO}:${clave}@127.0.0.1:${PUERTO}/${BASE}`;
}

function pgCtl(args: string[]): number {
  // `stdio: ignore`: si no, el servidor hereda las tuberías y el comando no termina.
  const r = spawnSync(binario("pg_ctl"), args, { stdio: "ignore", windowsHide: true });
  if (r.error) throw new Error(`No se pudo ejecutar pg_ctl (define PG_BIN): ${r.error.message}`);
  return r.status ?? 1;
}

export const corriendo = () => existsSync(DATOS) && pgCtl(["status", "-D", DATOS]) === 0;

const puertoLibre = () =>
  new Promise<boolean>((resolve) => {
    const srv = net.createServer();
    srv.once("error", () => resolve(false));
    srv.once("listening", () => srv.close(() => resolve(true)));
    srv.listen(PUERTO, "127.0.0.1");
  });

/**
 * Crea el cluster en una carpeta sin datos. Si `data/` ya tiene algo (un cluster
 * sin su `clave.txt`, o uno a medias) NO se toca: ahí pueden estar los datos de
 * desarrollo y la decisión de descartarlos es de la persona.
 */
export function crear(dir: string = DIR) {
  const datos = path.join(dir, "data");
  const archivoClave = path.join(dir, "clave.txt");
  if (existsSync(datos) && readdirSync(datos).length > 0) {
    throw new Error(
      [
        `Ya hay datos en ${datos} y falta ${archivoClave} (o el cluster está incompleto). No se borra nada.`,
        "Opciones:",
        `  1. Recupera clave.txt (de una copia) y déjalo en ${dir}.`,
        "  2. Si no la tienes, con el servidor apagado cambia en data/pg_hba.conf 'scram-sha-256' por 'trust',",
        "     arráncalo con pg_ctl, pon una clave nueva (ALTER USER postgres PASSWORD '...'), escríbela en",
        "     clave.txt y vuelve a dejar 'scram-sha-256'.",
        `  3. Para empezar de cero sin perder nada, renombra la carpeta ${dir} y vuelve a ejecutar.`,
      ].join("\n"),
    );
  }
  mkdirSync(dir, { recursive: true });
  writeFileSync(archivoClave, randomBytes(24).toString("hex"), { mode: 0o600 });
  const r = spawnSync(
    binario("initdb"),
    ["-D", datos, "-U", USUARIO, "-E", "UTF8", "--locale=C", "--auth=scram-sha-256", `--pwfile=${archivoClave}`],
    { encoding: "utf8", windowsHide: true },
  );
  if (r.status !== 0) {
    throw new Error(`initdb falló (define PG_BIN si no encuentra PostgreSQL): ${r.stderr ?? r.error?.message}`);
  }
  appendFileSync(
    path.join(datos, "postgresql.conf"),
    [
      "",
      "# Cluster de pruebas: solo este equipo, y en UTC como la base real.",
      "listen_addresses = '127.0.0.1'",
      `port = ${PUERTO}`,
      "unix_socket_directories = ''",
      "timezone = 'UTC'",
      "log_timezone = 'UTC'",
      "",
    ].join("\n"),
  );
}

/** Crea la base en el cluster (ya encendido) si todavía no existe. Nunca borra. */
export async function crearBaseSiFalta(nombre: string): Promise<void> {
  const { Client } = await import("pg");
  const url = new URL(urlDelCluster()!);
  url.pathname = "/postgres";
  const cliente = new Client({ connectionString: url.toString() });
  await cliente.connect();
  try {
    const r = await cliente.query("SELECT 1 FROM pg_database WHERE datname = $1", [nombre]);
    if (r.rowCount === 0) await cliente.query(`CREATE DATABASE "${nombre}"`);
  } finally {
    await cliente.end();
  }
}

/** Idempotente: crea el cluster la primera vez y lo arranca si está apagado. */
export async function iniciar(): Promise<void> {
  if (!urlDelCluster()) crear();
  if (!corriendo()) {
    if (!(await puertoLibre())) {
      throw new Error(`El puerto ${PUERTO} está ocupado por otro programa.`);
    }
    if (pgCtl(["start", "-D", DATOS, "-l", LOG, "-w"]) !== 0) {
      throw new Error(`PostgreSQL no arrancó. Revisa ${LOG}.`);
    }
  }
  await crearBaseSiFalta(BASE);
}

export function detener(): boolean {
  if (!corriendo()) return false;
  if (pgCtl(["stop", "-D", DATOS, "-m", "fast", "-w"]) !== 0) {
    throw new Error(`PostgreSQL no se detuvo. Revisa ${LOG}.`);
  }
  return true;
}
