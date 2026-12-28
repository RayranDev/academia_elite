import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";

import { plantillaJugadoresXlsx, plantillaXlsx } from "@/lib/xlsx";

async function filaDeEjemplo(buffer: Buffer): Promise<unknown> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as unknown as ExcelJS.Buffer);
  return wb.worksheets[0].getRow(2).getCell(1).value;
}

describe("template example rows are never formulas", () => {
  const peligroso = '=HYPERLINK("http://example.test","x")';

  it("neutralizes a category name in the player template", async () => {
    const buffer = await plantillaJugadoresXlsx({
      cabeceras: ["categoria"],
      ejemplo: [peligroso],
      escuelaNombre: "Escuela",
      categorias: [peligroso],
    });
    expect(await filaDeEjemplo(buffer)).toBe(`'${peligroso}`);
  });

  it("does the same in the generic template", async () => {
    const buffer = await plantillaXlsx({
      nombreHoja: "Hoja",
      cabeceras: ["categoria"],
      ejemplo: [peligroso],
      instrucciones: [],
    });
    expect(await filaDeEjemplo(buffer)).toBe(`'${peligroso}`);
  });
});
