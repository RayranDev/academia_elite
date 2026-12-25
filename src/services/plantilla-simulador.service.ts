import type { AuthContext } from "@/lib/auth/context";
import { requirePermiso } from "@/lib/auth/guards";
import { ValidationError } from "@/lib/errors";
import { format } from "date-fns";
import ExcelJS from "exceljs";
import {
  obtenerConfigSimulador,
  obtenerConfigSimuladorCategoria,
} from "@/services/parametro.service";
import { obtenerEscuela } from "@/repositories/escuela.repository";
import { registrarAuditoria } from "@/services/audit.service";
import {
  PESOS_POSICION,
  COEF_CAMPO,
  COEF_PORTERO,
  type Coeficientes,
  type StatDerivado,
  type MedidasNormalizadas,
  type RangosFisicos,
  type UmbralesNivel,
} from "@/lib/stats-engine";
import { POSICIONES } from "@/types";
import {
  GRUPOS,
  construirLayoutParametros,
  type LayoutParametros,
} from "@/lib/plantilla-simulador-layout";

/** Una "fila de grupo" de la hoja Parametros: grupo de edad (global) o categoría real (escuela). */
interface FilaGrupoPlantilla {
  etiqueta: string;
  rangos: RangosFisicos;
}

/**
 * Columna auxiliar (oculta) donde vive cada medida normalizada en la hoja
 * "Jugadores". Es el puente entre los coeficientes del motor y las celdas del
 * Excel: los pesos salen de `COEF_*`, las direcciones de acá.
 */
// Tipado contra `keyof MedidasNormalizadas` y NO con una union copiada a mano:
// si el motor suma una medida, esto deja de compilar acá, que es donde hay que
// decidir en qué columna vive. Con la unión transcrita, el Excel emitía
// `undefined2*0.3` y la planilla salía rota en silencio.
const COLUMNA_MEDIDA: Record<keyof MedidasNormalizadas, string> = {
  vel: "AA",
  pot: "AB",
  agi: "AC",
  res: "AD",
  ctrl: "AE",
  pasT: "AF",
  tirT: "AG",
  regT: "AH",
};

/**
 * Genera una planilla Excel que replica el motor de stats con FÓRMULAS nativas:
 * al cargar las 12 medidas (+ posición y grupo de edad) calcula RIT…FIS, MEN,
 * OVR y Nivel sola, usando los parámetros elegidos (globales o de una escuela).
 * Solo SUPER_ADMIN. `XLSX_MIME` es el content-type del route.
 */

// Hoja "Jugadores": A nombre, B Posición, C GrupoEdad, D..O las 12 medidas,
// P..U los 6 stats, V MEN, W OVR, X Nivel. Helpers ocultos AA..AR.
const CABECERAS = [
  "Nombre",
  "Posición",
  "GrupoEdad",
  "Sprint 30m (s)",
  "Salto (cm)",
  "Agilidad (s)",
  "Yo-Yo (nivel)",
  // Para POR estas cuatro columnas se leen como blocaje / distribución /
  // juego aéreo / achique: el motor las deriva con `derivaStatsPortero`.
  "Control (POR: blocaje)",
  "Pase (POR: distribución)",
  "Tiro (POR: juego aéreo)",
  "Regate (POR: achique 1v1)",
  "Actitud",
  "Concentración",
  "Trabajo equipo",
  "Resiliencia",
  "RIT",
  "TIR",
  "PAS",
  "REG",
  "DEF",
  "FIS",
  "MEN",
  "OVR",
  "Nivel",
];

export async function generarPlantillaSimulador(
  ctx: AuthContext,
  escuelaId?: string,
): Promise<{ filename: string; buffer: Buffer }> {
  // El permiso que corresponde a lo que este servicio LEE (rangos, umbrales,
  // peso de MEN), no `EDITAR_CATALOGOS`: hoy da igual porque el SA los tiene
  // todos, pero `guards.ts` anticipa partir el rol y ahí importa.
  requirePermiso(ctx, "EDITAR_PARAMETROS_GLOBALES");
  // El guard de tenant vive en `obtenerConfigSimuladorCategoria` (el punto de
  // paso de TODOS los llamadores), no acá.
  //
  // Sin escuela: modo global, columna "GrupoEdad" (franja etaria fija). Con
  // escuela: modo categoría (Fase B), columna "Categoria" con los nombres
  // reales de la escuela — mismo criterio que el simulador interactivo
  // (`SimuladorCarta`, `FuenteRangos`).
  let filasGrupo: FilaGrupoPlantilla[];
  let pesoMen: number;
  let umbrales: UmbralesNivel;
  let columnaCabecera: string;
  if (escuelaId) {
    const config = await obtenerConfigSimuladorCategoria(ctx, escuelaId);
    // Sin filas de grupo, cada fórmula de la planilla saldría con error.
    if (config.categorias.length === 0) {
      throw new ValidationError("La escuela todavía no tiene categorías con rangos.");
    }
    filasGrupo = config.categorias.map((c) => ({ etiqueta: c.nombre, rangos: c.rangos }));
    pesoMen = config.pesoMen;
    umbrales = config.umbrales;
    columnaCabecera = "Categoria";
  } else {
    const config = await obtenerConfigSimulador(ctx);
    filasGrupo = GRUPOS.map((g) => ({ etiqueta: g, rangos: config.rangosPorGrupo[g] }));
    pesoMen = config.pesoMen;
    umbrales = config.umbrales;
    columnaCabecera = "GrupoEdad";
  }
  const layout: LayoutParametros = construirLayoutParametros(filasGrupo);

  const escuela = escuelaId ? await obtenerEscuela(escuelaId) : null;
  // Extraer la configuración de un tenant ajeno queda en el AuditLog, igual que
  // su hermana `generarPlantillaEvaluaciones`: cerrar el guard de tenant sin
  // auditar deja la mitad del problema abierta.
  if (escuelaId) {
    await registrarAuditoria(ctx, {
      accion: "EXPORT_PLANTILLA_SIMULADOR",
      entidad: "Escuela",
      entidadId: escuelaId,
      escuelaId,
    });
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = "Academia Élite";
  wb.created = new Date();

  // --- Hoja Parametros (fuente de los lookups de las fórmulas) ---
  // Filas derivadas del `layout` calculado arriba, no escritas a mano.
  const wp = wb.addWorksheet("Parametros");
  wp.getRow(1).values = ["Grupo", "sprintMin", "sprintMax", "saltoMin", "saltoMax", "agiMin", "agiMax", "yoyoMin", "yoyoMax"];
  filasGrupo.forEach((f, i) => {
    const r = f.rangos;
    wp.getRow(layout.filaGruposDesde + i).values = [
      f.etiqueta,
      r.sprint30mSeg.min, r.sprint30mSeg.max,
      r.saltoVerticalCm.min, r.saltoVerticalCm.max,
      r.agilidadIllinoisSeg.min, r.agilidadIllinoisSeg.max,
      r.resistenciaYoyoNivel.min, r.resistenciaYoyoNivel.max,
    ];
  });
  wp.getRow(layout.filaPosTitulo).values = ["Pesos por posición"];
  wp.getRow(layout.filaPosCabecera).values = ["Pos", "wRit", "wTir", "wPas", "wReg", "wDef", "wFis"];
  POSICIONES.forEach((p, i) => {
    const w = PESOS_POSICION[p];
    wp.getRow(layout.filaPosicionesDesde + i).values = [p, w.rit, w.tir, w.pas, w.reg, w.def, w.fis];
  });
  wp.getRow(layout.filaEscalaresDesde).values = ["pesoMen", pesoMen];
  wp.getRow(layout.filaEscalaresDesde + 1).values = ["umbralPlata", umbrales.plata];
  wp.getRow(layout.filaEscalaresDesde + 2).values = ["umbralOro", umbrales.oro];
  wp.getRow(layout.filaEscalaresDesde + 3).values = ["umbralHeroe", umbrales.heroe];
  wp.getColumn(1).width = 18;

  // --- Hoja Jugadores ---
  const ws = wb.addWorksheet("Jugadores");
  const cabeceras = [...CABECERAS];
  cabeceras[2] = columnaCabecera;
  ws.addRow(cabeceras);
  ws.getRow(1).font = { bold: true };

  // Fila de ejemplo (2): inputs realistas + fórmulas. Copiar hacia abajo.
  ws.getCell("A2").value = "Ejemplo (copia esta fila)";
  ws.getCell("B2").value = "DEL";
  ws.getCell("C2").value = filasGrupo[0]?.etiqueta ?? "";
  // Medidas de ejemplo (mismas que la carga masiva).
  const ejemplo: Record<string, number> = {
    D2: 5.2, E2: 34, F2: 17.5, G2: 12, H2: 7, I2: 6, J2: 6, K2: 7, L2: 7, M2: 6, N2: 7, O2: 6,
  };
  for (const [c, v] of Object.entries(ejemplo)) ws.getCell(c).value = v;

  escribirFormulasFila(ws, 2, layout);

  // Anchos.
  ws.columns.forEach((c) => { c.width = 13; });
  ws.getColumn(1).width = 22;
  // Ocultar columnas auxiliares (AA..AR).
  for (let col = 27; col <= 44; col++) ws.getColumn(col).hidden = true;

  // --- Hoja Instrucciones ---
  const wi = wb.addWorksheet("Instrucciones");
  wi.getColumn(1).width = 90;
  const objetivo = escuela ? `escuela "${escuela.nombre}"` : "parámetros predeterminados (global)";
  const listaGrupos = filasGrupo.map((f) => f.etiqueta).join("/");
  [
    `Planilla de simulación — ${objetivo}.`,
    "",
    "1. Completa una fila por jugador en la hoja 'Jugadores'.",
    "2. Copia la fila de ejemplo (fila 2) hacia abajo para que las fórmulas se repliquen.",
    `3. Carga: Posición (POR/DEF/MED/DEL), ${columnaCabecera} (${listaGrupos}) y las 12 medidas.`,
    "4. Las columnas RIT, TIR, PAS, REG, DEF, FIS, MEN, OVR y Nivel se calculan SOLAS.",
    "5. Los parámetros (rangos por grupo o categoría, pesos por posición, peso de MEN y umbrales) viven en la hoja 'Parametros'.",
    "",
    "PORTEROS — las cuatro notas técnicas miden otro oficio. Si la Posición es POR, carga:",
    "   Control → BLOCAJE / ATAJADA",
    "   Pase → DISTRIBUCIÓN / SAQUE",
    "   Tiro → JUEGO AÉREO",
    "   Regate → ACHIQUE Y 1v1",
    "Las fórmulas ya lo tienen en cuenta: para POR el DEF sale del blocaje, no de la resistencia.",
    "",
    "Nota: es el MISMO motor del simulador. Si abres el archivo y no recalcula, fuerza el recálculo (F9).",
  ].forEach((t) => wi.addRow([t]));

  const buf = await wb.xlsx.writeBuffer();
  const fecha = format(new Date(), "yyyyMMdd");
  const sufijo = escuela ? escuela.slug : "global";
  return {
    filename: `simulador-${sufijo}-${fecha}.xlsx`,
    buffer: Buffer.from(buf),
  };
}

/** Escribe en la fila `r` las fórmulas (helpers AA..AR + stats P..X). */
function escribirFormulasFila(ws: ExcelJS.Worksheet, r: number, layout: LayoutParametros): void {
  const f = (addr: string, formula: string) => {
    ws.getCell(addr).value = { formula, result: 0 };
  };
  // Lookups en Parametros. Rangos derivados de `layout` (parámetro), no literales.
  const m = `MATCH($C${r},Parametros!$A$${layout.filaGruposDesde}:$A$${layout.filaGruposHasta},0)`; // fila del grupo/categoría
  const idx = (col: string) =>
    `INDEX(Parametros!$${col}$${layout.filaGruposDesde}:$${col}$${layout.filaGruposHasta},${m})`;
  const mp = `MATCH($B${r},Parametros!$A$${layout.filaPosicionesDesde}:$A$${layout.filaPosicionesHasta},0)`; // fila de la posición
  const wcol = (col: string) =>
    `INDEX(Parametros!$${col}$${layout.filaPosicionesDesde}:$${col}$${layout.filaPosicionesHasta},${mp})`;

  // Normalización física: normal (val-min)/(max-min); inversa (max-val)/(max-min).
  // `max - min || 1` replica la guarda de `normalizaFisica`: si una escuela deja
  // min == max, la app devuelve un número y sin esto el Excel daba #DIV/0!.
  const amplitud = (minC: string, maxC: string) =>
    `IF(${idx(maxC)}-${idx(minC)}=0,1,${idx(maxC)}-${idx(minC)})`;
  const fisN = (val: string, minC: string, maxC: string) =>
    `ROUND(40+MIN(MAX((${val}-${idx(minC)})/${amplitud(minC, maxC)},0),1)*59,0)`;
  const fisInv = (val: string, minC: string, maxC: string) =>
    `ROUND(40+MIN(MAX((${idx(maxC)}-${val})/${amplitud(minC, maxC)},0),1)*59,0)`;
  const nota = (cell: string) => `MIN(MAX(ROUND(${cell}*9.9,0),1),99)`;
  const clampStat = (expr: string) => `MIN(MAX(ROUND(${expr},0),1),99)`;

  // Helpers ocultos: AA vel, AB pot, AC agi, AD res, AE ctrl, AF pasT, AG tirT,
  // AH regT, AI actN, AJ concN, AK trabN, AL resiN, AM..AR pesos por posición.
  f(`AA${r}`, fisInv(`D${r}`, "B", "C")); // vel (sprint, inverso)
  f(`AB${r}`, fisN(`E${r}`, "D", "E")); // pot (salto)
  f(`AC${r}`, fisInv(`F${r}`, "F", "G")); // agi (agilidad, inverso)
  f(`AD${r}`, fisN(`G${r}`, "H", "I")); // res (yoyo)
  f(`AE${r}`, nota(`H${r}`)); // ctrl
  f(`AF${r}`, nota(`I${r}`)); // pasT
  f(`AG${r}`, nota(`J${r}`)); // tirT
  f(`AH${r}`, nota(`K${r}`)); // regT
  f(`AI${r}`, nota(`L${r}`)); // actitud
  f(`AJ${r}`, nota(`M${r}`)); // concentración
  f(`AK${r}`, nota(`N${r}`)); // trabajo equipo
  f(`AL${r}`, nota(`O${r}`)); // resiliencia
  f(`AM${r}`, wcol("B")); // wRit
  f(`AN${r}`, wcol("C")); // wTir
  f(`AO${r}`, wcol("D")); // wPas
  f(`AP${r}`, wcol("E")); // wReg
  f(`AQ${r}`, wcol("F")); // wDef
  f(`AR${r}`, wcol("G")); // wFis

  // Stats base. Las fórmulas se ARMAN desde los mismos coeficientes que usa el
  // motor (`COEF_CAMPO` / `COEF_PORTERO`), no se transcriben: así no pueden
  // divergir. Antes estaban escritas dos veces y cambiar una dejaba a la otra
  // mintiendo en silencio — y una planilla que miente es peor que ninguna,
  // porque el número se cree.
  //
  // El portero ramifica porque sus cuatro notas técnicas miden otro oficio
  // (blocaje / distribución / juego aéreo / achique).
  const formula = (coef: Coeficientes, stat: StatDerivado) =>
    Object.entries(coef[stat])
      .map(([medida, peso]) => `${COLUMNA_MEDIDA[medida as keyof MedidasNormalizadas]}${r}*${peso}`)
      .join("+");

  const celdaStat = (columna: string, stat: StatDerivado) => {
    const campo = formula(COEF_CAMPO, stat);
    const portero = formula(COEF_PORTERO, stat);
    // Si ambas derivaciones coinciden (FIS), no hace falta el IF. Se comparan los
    // COEFICIENTES y no las cadenas generadas: reordenar las claves de un objeto
    // da la misma matemática pero otro string, y colaba un IF inútil.
    const mismosCoeficientes =
      Object.keys(COEF_CAMPO[stat]).length === Object.keys(COEF_PORTERO[stat]).length &&
      Object.entries(COEF_CAMPO[stat]).every(
        ([medida, peso]) => COEF_PORTERO[stat][medida as keyof MedidasNormalizadas] === peso,
      );
    f(
      `${columna}${r}`,
      clampStat(mismosCoeficientes ? campo : `IF($B${r}="POR",${portero},${campo})`),
    );
  };

  celdaStat("P", "rit");
  celdaStat("Q", "tir");
  celdaStat("R", "pas");
  celdaStat("S", "reg");
  celdaStat("T", "def");
  celdaStat("U", "fis");
  // MEN = promedio de las 4 notas de mentalidad normalizadas.
  f(`V${r}`, clampStat(`(AI${r}+AJ${r}+AK${r}+AL${r})/4`));
  // OVR = (1-pesoMen)*Σ(stat×wPos) + pesoMen*MEN.
  const pm = `Parametros!$B$${layout.filaEscalaresDesde}`;
  const sumaPos = `P${r}*AM${r}+Q${r}*AN${r}+R${r}*AO${r}+S${r}*AP${r}+T${r}*AQ${r}+U${r}*AR${r}`;
  f(`W${r}`, clampStat(`(1-${pm})*(${sumaPos})+${pm}*V${r}`));
  // Nivel por umbrales.
  const umbral = (offset: number) => `Parametros!$B$${layout.filaEscalaresDesde + offset}`;
  f(
    `X${r}`,
    `IF(W${r}>=${umbral(3)},"HEROE",IF(W${r}>=${umbral(2)},"ORO",IF(W${r}>=${umbral(1)},"PLATA","BRONCE")))`,
  );
}
