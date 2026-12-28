import ExcelJS from "exceljs";
import { ValidationError } from "@/lib/errors";

/**
 * Lectura/escritura de Excel (.xlsx) con exceljs, en servidor. Se usa para la
 * importación masiva de jugadores y su plantilla. Sustituye al CSV anterior
 * (Excel tradicional facilita el llenado a las escuelas).
 */

/** Convierte el valor de una celda a texto plano (fechas → AAAA-MM-DD). */
function celdaTexto(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return "";
  // Excel guarda un día como medianoche UTC: leerlo con la zona del proceso lo
  // corre un día atrás en Colombia.
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    const o = v as unknown as Record<string, unknown>;
    if (typeof o.text === "string") return o.text.trim();
    if ("result" in o) return String(o.result ?? "").trim();
    if (Array.isArray(o.richText)) {
      return (o.richText as { text?: string }[]).map((t) => t.text ?? "").join("").trim();
    }
    if (o.hyperlink && typeof o.text === "string") return o.text.trim();
    return String(v).trim();
  }
  return String(v).trim();
}

/**
 * Anti "CSV/Excel formula injection": una celda que empiece por = + - @ (o tab/
 * CR) puede ejecutarse como fórmula al abrir el archivo. Se le antepone un
 * apóstrofo para forzar que Excel la trate como texto. Usar al EXPORTAR datos
 * de usuario.
 */
export function protegerCelda(valor: string): string {
  return /^[=+\-@\t\r]/.test(valor) ? `'${valor}` : valor;
}

/** Tope del contenido ya descomprimido; una importación real no llega a 1 MB. */
const MAX_DESCOMPRIMIDO = 30 * 1024 * 1024;
/** Ninguna plantilla se acerca; Excel admite 16.384 y se leerían en cada fila. */
const MAX_COLUMNAS = 100;

/**
 * Suma lo que el índice del .zip declara que ocupa cada archivo descomprimido
 * (un .xlsx es un .zip). Sirve para rechazar un archivo chico que se expande a
 * cientos de MB antes de abrirlo. Sin índice devuelve 0: exceljs dirá que está roto.
 */
export function tamanoDescomprimido(zip: Buffer): number {
  const fin = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (fin < 0 || fin + 20 > zip.length) return 0;
  let pos = zip.readUInt32LE(fin + 16);
  let total = 0;
  while (pos + 46 <= zip.length && zip.readUInt32LE(pos) === 0x02014b50) {
    total += zip.readUInt32LE(pos + 24);
    pos +=
      46 + zip.readUInt16LE(pos + 28) + zip.readUInt16LE(pos + 30) + zip.readUInt16LE(pos + 32);
  }
  return total;
}

/** Lee la primera hoja de un .xlsx como matriz de filas/columnas (texto). */
export async function parseXlsx(buffer: Buffer): Promise<string[][]> {
  if (tamanoDescomprimido(buffer) > MAX_DESCOMPRIMIDO) {
    throw new ValidationError("El archivo es demasiado grande. Usa la plantilla y vuelve a intentar.");
  }
  const wb = new ExcelJS.Workbook();
  // exceljs tipa su propio Buffer; el Buffer de Node encaja en runtime.
  await wb.xlsx.load(buffer as unknown as Parameters<typeof wb.xlsx.load>[0]);
  const ws = wb.worksheets[0];
  if (!ws) return [];

  const colCount = Math.min(Math.max(ws.columnCount, 1), MAX_COLUMNAS);
  const filas: string[][] = [];
  ws.eachRow({ includeEmpty: false }, (row) => {
    const cols: string[] = [];
    for (let c = 1; c <= colCount; c += 1) {
      cols.push(celdaTexto(row.getCell(c).value));
    }
    filas.push(cols);
  });
  // Descarta filas totalmente vacías.
  return filas.filter((f) => f.some((c) => c.trim() !== ""));
}

/**
 * Descarta las celdas vacías del FINAL de una fila. `parseXlsx` rellena cada
 * fila hasta `columnCount`, así que una hoja con columnas de más (formato
 * heredado, una columna que alguien tocó y borró) devuelve celdas vacías de
 * cola que no son datos. Importa al validar cabeceras por posición: sin esto,
 * una columna fantasma se compara contra una cabecera real y el archivo se
 * rechaza sin motivo.
 */
export function sinVaciosAlFinal(fila: string[]): string[] {
  let fin = fila.length;
  while (fin > 0 && fila[fin - 1] === "") fin -= 1;
  return fila.slice(0, fin);
}

/** Genera la plantilla .xlsx de jugadores (cabeceras + ejemplo + instrucciones). */
export async function plantillaJugadoresXlsx(opts: {
  cabeceras: string[];
  ejemplo: string[];
  escuelaNombre: string;
  categorias: string[];
}): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Academia Élite";
  wb.created = new Date();

  const ws = wb.addWorksheet("Jugadores");
  ws.addRow(opts.cabeceras);
  ws.getRow(1).font = { bold: true };
  // El ejemplo puede traer texto de la escuela (nombre de categoría).
  ws.addRow(opts.ejemplo.map(protegerCelda));
  ws.columns.forEach((col) => {
    col.width = 18;
  });

  const guia = wb.addWorksheet("Instrucciones");
  guia.getColumn(1).width = 60;
  guia.addRow(["Cómo llenar la plantilla"]).font = { bold: true };
  guia.addRow(["1) La fila 1 (cabeceras) no se modifica."]);
  guia.addRow(["2) Posiciones válidas: POR, DEF, MED, DEL."]);
  guia.addRow(["3) Fecha de nacimiento en formato AAAA-MM-DD."]);
  guia.addRow(["4) Dorsal es opcional."]);
  guia.addRow([
    "5) Género es OPCIONAL: M = masculino, F = femenino, X = prefiere no decirlo. Déjalo vacío si no se declara.",
  ]);
  guia.addRow(["6) Pie hábil es OPCIONAL: DERECHO, IZQUIERDO o AMBOS."]);
  guia.addRow([`7) Categorías válidas de ${opts.escuelaNombre}:`]);
  for (const c of opts.categorias) guia.addRow([`    • ${c}`]);

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

/** Plantilla .xlsx genérica: cabeceras (negrita) + ejemplo + hoja de ayuda. */
export async function plantillaXlsx(opts: {
  nombreHoja: string;
  cabeceras: string[];
  ejemplo: string[];
  instrucciones: string[];
}): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Academia Élite";
  wb.created = new Date();

  const ws = wb.addWorksheet(opts.nombreHoja);
  ws.addRow(opts.cabeceras);
  ws.getRow(1).font = { bold: true };
  // El ejemplo puede traer texto de la escuela (nombre de categoría).
  ws.addRow(opts.ejemplo.map(protegerCelda));
  ws.columns.forEach((col) => {
    col.width = 16;
  });

  const guia = wb.addWorksheet("Instrucciones");
  guia.getColumn(1).width = 80;
  for (const linea of opts.instrucciones) guia.addRow([linea]);

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

/** MIME y extensión del Excel moderno. */
export const XLSX_MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
