import { deflateSync } from "node:zlib";
import ExcelJS from "exceljs";
import { describe, expect, it, vi } from "vitest";
import { procesarComprobante, procesarEscudo, procesarFoto } from "@/lib/foto/process";
import { parseXlsx, tamanoDescomprimido } from "@/lib/xlsx";

function crc32(b: Buffer): number {
  let c = ~0;
  for (const x of b) {
    c ^= x;
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  }
  return ~c >>> 0;
}
/** PNG de 1 bit por píxel: pesa poco aunque declare medidas enormes. */
function png(ancho: number, alto: number): Buffer {
  const trozo = (tipo: string, datos: Buffer) => {
    const cuerpo = Buffer.concat([Buffer.from(tipo), datos]);
    const largo = Buffer.alloc(4);
    largo.writeUInt32BE(datos.length);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(cuerpo));
    return Buffer.concat([largo, cuerpo, crc]);
  };
  const cabecera = Buffer.alloc(13);
  cabecera.writeUInt32BE(ancho, 0);
  cabecera.writeUInt32BE(alto, 4);
  cabecera[8] = 1;
  const filas = Buffer.alloc((Math.ceil(ancho / 8) + 1) * alto);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    trozo("IHDR", cabecera),
    trozo("IDAT", deflateSync(filas)),
    trozo("IEND", Buffer.alloc(0)),
  ]);
}

describe("imágenes", () => {
  it("rechaza con un mensaje claro una imagen liviana de medidas enormes", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const bomba = png(10_000, 6_000);
    expect(bomba.length).toBeLessThan(100_000);
    for (const procesar of [procesarFoto, procesarComprobante, procesarEscudo]) {
      await expect(procesar(bomba)).rejects.toThrow("demasiado grande");
    }
  });

  it("una foto grande de celular (48 MP) sigue entrando", async () => {
    const salida = await procesarFoto(png(8_000, 6_000));
    expect(salida.toString("ascii", 8, 12)).toBe("WEBP");
  });
});

describe("planillas", () => {
  const libro = async (llenar: (ws: ExcelJS.Worksheet) => void) => {
    const wb = new ExcelJS.Workbook();
    llenar(wb.addWorksheet("Hoja"));
    return Buffer.from(await wb.xlsx.writeBuffer());
  };

  it("lee del índice lo que ocupa el archivo descomprimido", async () => {
    const buf = await libro((ws) => ws.addRow(["a", "b"]));
    expect(tamanoDescomprimido(buf)).toBeGreaterThan(buf.length);
    expect(tamanoDescomprimido(Buffer.from("no es un zip"))).toBe(0);
  });

  it("rechaza sin abrirlo un archivo que se expande demasiado", async () => {
    const buf = await libro((ws) => ws.addRow(["a"]));
    // El primer archivo del índice declara 200 MB.
    const indice = buf.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
    buf.writeUInt32LE(200 * 1024 * 1024, indice + 24);
    await expect(parseXlsx(buf)).rejects.toThrow("demasiado grande");
  });

  it("una celda perdida en la última columna no multiplica cada fila", async () => {
    const filas = await parseXlsx(
      await libro((ws) => {
        ws.addRow(["nombre"]);
        ws.getCell("XFD1").value = "x";
      }),
    );
    expect(filas[0]).toHaveLength(100);
  });
});
