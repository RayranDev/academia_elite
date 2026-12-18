/**
 * Datos de la escuela demo "Club Deportivo La Cantera" (slug `elite`): unas diez
 * semanas de trabajo de una escuela colombiana. Puro: recibe la fecha de hoy y
 * devuelve filas listas para `createMany`, sin tocar la base. Todas las fechas
 * son relativas a ese "hoy", así que volver a correrlo deja la escuela al día.
 *
 * Todos los nombres, cifras y mensajes son ficticios.
 */
import {
  computeStats,
  edadEnAnios,
  filaDesdeRangos,
  grupoEdadPorEdad,
  grupoEdadSemilla,
  RANGOS_POR_GRUPO,
  type MedidasEvaluacion,
} from "@/lib/stats-engine";
import { diaEscuelaDe } from "@/lib/fecha-calendario";
import { periodoDe } from "@/lib/cobranza";
import { CONCEPTOS_SISTEMA } from "@/lib/validators/concepto-cobro";
import { TERMINOS_VERSION } from "@/lib/legal";
import { generarCodigoInvitacion, generarCodigoRef } from "@/lib/codes";
import { aHoraEscuela } from "../../prisma/seed-utils";
import type { Posicion } from "@/types";

export const ESCUELA_ID = "elite-escuela";
export const CUENTAS = {
  admin: "elite-user-admin",
  dt: "elite-user-dt",
  familia: "elite-user-familia",
} as const;
export const ENTRENADOR_ID = "elite-entrenador";

const DIA = 24 * 60 * 60 * 1000;
const HORA = 60 * 60 * 1000;
const SEMANAS = 10;

type Categoria = "sub8" | "sub10" | "sub12" | "sub14";
type Trayectoria = "sube" | "estable" | "salto" | "bajon";

const CATEGORIAS: Record<
  Categoria,
  { nombre: string; desde: number; hasta: number; dias: number[]; hora: number; asistencia: number }
> = {
  sub8: { nombre: "Sub-8", desde: 2018, hasta: 2019, dias: [2, 4], hora: 15, asistencia: 76 },
  sub10: { nombre: "Sub-10", desde: 2016, hasta: 2017, dias: [2, 4], hora: 16, asistencia: 82 },
  sub12: { nombre: "Sub-12", desde: 2014, hasta: 2015, dias: [1, 3], hora: 16, asistencia: 88 },
  sub14: { nombre: "Sub-14", desde: 2012, hasta: 2013, dias: [1, 3], hora: 18, asistencia: 93 },
};
const CLAVES = Object.keys(CATEGORIAS) as Categoria[];

type FilaPlantel = [string, string, Categoria, Posicion, number, Trayectoria, number];

// nombre, apellido, categoría, posición, nivel final (0..1), trayectoria, año.
const PLANTEL: FilaPlantel[] = [
  ["Samuel", "Ramírez", "sub14", "DEL", 0.9, "sube", 2012],
  ["Juan José", "Cárdenas", "sub14", "MED", 0.82, "sube", 2012],
  ["Sebastián", "Rincón", "sub14", "DEF", 0.7, "estable", 2013],
  ["Andrés Felipe", "Mosquera", "sub14", "POR", 0.64, "sube", 2013],
  ["Kevin", "Arboleda", "sub14", "DEL", 0.74, "bajon", 2012],
  ["David", "Quintero", "sub14", "MED", 0.6, "sube", 2013],
  ["Santiago", "Londoño", "sub12", "MED", 0.86, "sube", 2014],
  ["Mateo", "Valencia", "sub12", "DEL", 0.76, "salto", 2014],
  ["Emiliano", "Castaño", "sub12", "DEF", 0.56, "estable", 2015],
  ["Tomás", "Bermúdez", "sub12", "POR", 0.62, "sube", 2015],
  ["Isabella", "Ospina", "sub12", "MED", 0.72, "sube", 2014],
  ["Jerónimo", "Salazar", "sub12", "DEF", 0.48, "sube", 2015],
  ["Martín", "Gaviria", "sub10", "DEL", 0.66, "sube", 2016],
  ["Samuel David", "Palacios", "sub10", "MED", 0.5, "salto", 2016],
  ["Valeria", "Montoya", "sub10", "DEL", 0.58, "sube", 2017],
  ["Nicolás", "Herrera", "sub10", "DEF", 0.34, "estable", 2017],
  ["Alejandro", "Peña", "sub10", "POR", 0.42, "sube", 2016],
  ["Dylan", "Murillo", "sub10", "MED", 0.3, "sube", 2017],
  ["Emmanuel", "Zapata", "sub8", "MED", 0.3, "sube", 2018],
  ["Luciana", "Rojas", "sub8", "DEL", 0.26, "salto", 2018],
  ["Matías", "Córdoba", "sub8", "DEF", 0.2, "sube", 2019],
  ["Thiago", "Restrepo", "sub8", "DEL", 0.36, "sube", 2018],
  ["Gabriel", "Niño", "sub8", "POR", 0.18, "estable", 2019],
  ["Juan Pablo", "Ávila", "sub8", "MED", 0.24, "sube", 2019],
];

const NINAS = new Set(["Isabella", "Valeria", "Luciana"]);

const RIVALES = [
  "Atlético Chapinero",
  "Deportivo Suba",
  "Real Fontibón",
  "Talentos del Norte",
  "Escuela Los Cerezos",
];
// [a favor, en contra], del partido más antiguo al más reciente.
const MARCADORES: [number, number][] = [
  [1, 2],
  [2, 2],
  [3, 1],
  [2, 0],
  [4, 2],
];

/** Número "al azar" pero repetible, 0..99. */
const azar = (a: number, b: number) => (a * 37 + b * 61 + 13) % 100;

const id = (prefijo: string, ...partes: (string | number)[]) => ["elite", prefijo, ...partes].join("-");

function medidas(nivel: number): MedidasEvaluacion {
  const n = Math.min(0.98, Math.max(0.05, nivel));
  const t = (base: number, max: number) => Math.round((base + (max - base) * n) * 10) / 10;
  return {
    sprint30mSeg: Math.round((6.5 - 2 * n) * 100) / 100,
    saltoVerticalCm: t(16, 50),
    agilidadIllinoisSeg: t(21, 16),
    resistenciaYoyoNivel: t(4, 16),
    controlBalon: t(4, 9),
    pase: t(4, 9),
    tiro: t(3, 9),
    regate: t(4, 9),
    actitud: t(5, 9),
    concentracion: t(4, 9),
    trabajoEquipo: t(5, 10),
    resiliencia: t(4, 9),
  };
}

const CURVA: Record<Trayectoria, [number, number, number]> = {
  sube: [-0.16, -0.07, 0],
  estable: [-0.02, 0, -0.01],
  salto: [-0.3, -0.14, 0],
  bajon: [-0.04, -0.15, 0],
};

export function construirDemo(ahora: Date) {
  const hoy = diaEscuelaDe(ahora);
  const en = (dias: number) => new Date(ahora.getTime() + dias * DIA);
  const aLas = (dias: number, hora: number, min = 0) => aHoraEscuela(en(dias), hora, min);
  const diaSemana = (dias: number) => new Date(`${diaEscuelaDe(en(dias))}T12:00:00.000Z`).getUTCDay();

  const escuela = {
    nombre: "Club Deportivo La Cantera",
    colorPrimario: "#3B82F6",
    frecuenciaEvaluacionDias: 35,
    landingPublicada: true,
    landingTitular: "Formamos jugadores, formamos personas",
    landingDescripcion:
      "Escuela de demostración de Academia Élite, con datos ficticios. Fútbol formativo en Bogotá para categorías Sub-8 a Sub-14: evaluamos, registramos la asistencia y compartimos el avance con cada familia.",
    landingHeroId: "cancha-verde",
    contactoWhatsapp: null,
    contactoEmail: null,
    contactoInstagram: null,
    datosPago: "Escuela de demostración: no realices pagos reales. Nequi 300 000 0000 (ficticio).",
  };

  const usuarios = [
    { id: CUENTAS.admin, nombre: "Dirección La Cantera", telefono: "+57 300 000 0001" },
    { id: CUENTAS.dt, nombre: "Profe Camilo Vargas", telefono: "+57 300 000 0002" },
    {
      id: CUENTAS.familia,
      nombre: "Familia Ramírez",
      telefono: "+57 300 000 0003",
      terminosAceptadosEn: ahora,
      terminosVersion: TERMINOS_VERSION,
    },
  ];

  const sede = {
    id: id("sede"),
    escuelaId: ESCUELA_ID,
    nombre: "Sede La Cantera",
    direccion: "Localidad de Suba, Bogotá",
  };
  const canchas = [
    { id: id("cancha", 1), sedeId: sede.id, nombre: "Cancha principal" },
    { id: id("cancha", 2), sedeId: sede.id, nombre: "Cancha sintética" },
  ];

  const categorias = CLAVES.map((c) => ({
    id: id("cat", c),
    escuelaId: ESCUELA_ID,
    nombre: CATEGORIAS[c].nombre,
    anioDesde: CATEGORIAS[c].desde,
    anioHasta: CATEGORIAS[c].hasta,
  }));
  const rangos = CLAVES.map((c) => ({
    escuelaId: ESCUELA_ID,
    categoriaId: id("cat", c),
    ...filaDesdeRangos(
      RANGOS_POR_GRUPO[grupoEdadSemilla(CATEGORIAS[c].desde, CATEGORIAS[c].hasta, ahora.getFullYear())],
    ),
  }));
  const entrenadorCategorias = categorias.map((c) => ({ entrenadorId: ENTRENADOR_ID, categoriaId: c.id }));

  // ── Plantel ──
  const plantel = PLANTEL.map(([nombre, apellido, cat, posicion, nivel, trayectoria, anio], i) => ({
    id: id("jug", String(i + 1).padStart(2, "0")),
    i,
    nombre,
    apellido,
    cat,
    posicion,
    nivel,
    trayectoria,
    nacimiento: new Date(Date.UTC(anio, (i * 5) % 12, 3 + ((i * 7) % 24))),
  }));
  const estrella = plantel[0];
  const jugadores = plantel.map((p) => ({
    id: p.id,
    escuelaId: ESCUELA_ID,
    categoriaId: id("cat", p.cat),
    codigoJugador: generarCodigoInvitacion(),
    codigoRef: generarCodigoRef("JUG"),
    nombre: p.nombre,
    apellido: p.apellido,
    fechaNacimiento: p.nacimiento,
    posicion: p.posicion,
    genero: NINAS.has(p.nombre) ? "F" : "M",
    dorsal: p.i + 1,
    estado: "ACTIVO",
    createdAt: en(-SEMANAS * 7 - 7),
    padreUserId: p === estrella ? CUENTAS.familia : null,
    cuentaUserId: p === estrella ? CUENTAS.familia : null,
    parentescoAcudiente: p === estrella ? "Padre" : null,
  }));
  const deCategoria = (c: Categoria) => plantel.filter((p) => p.cat === c);

  // ── Evaluaciones (3 por jugador) ──
  const DIAS_EVAL = [-SEMANAS * 7 + 3, -36, -4];
  const evaluaciones = plantel.flatMap((p) =>
    DIAS_EVAL.map((dias, k) => ({
      id: id("eval", p.i, k),
      escuelaId: ESCUELA_ID,
      jugadorId: p.id,
      entrenadorId: ENTRENADOR_ID,
      fecha: aLas(dias, 17),
      ...medidas(p.nivel + CURVA[p.trayectoria][k]),
    })),
  );
  const stats = evaluaciones.map((e) => {
    const p = plantel.find((x) => x.id === e.jugadorId)!;
    const r = computeStats(e, {
      posicion: p.posicion,
      grupoEdad: grupoEdadPorEdad(edadEnAnios(p.nacimiento, ahora)),
    });
    return {
      escuelaId: ESCUELA_ID,
      jugadorId: p.id,
      evaluacionId: e.id,
      rit: r.rit,
      tir: r.tir,
      pas: r.pas,
      reg: r.reg,
      def: r.def,
      fis: r.fis,
      men: r.men,
      ovr: r.ovr,
      nivel: r.nivel,
      bonusAplicado: r.bonusAplicado,
      versionFormula: r.versionFormula,
      createdAt: e.fecha,
    };
  });

  // Quien termina en Héroe lleva puesto el fondo especial: sin equiparlo, la
  // carta se ve como Oro (así funciona el producto).
  const heroes = plantel
    .filter((p) => stats.filter((s) => s.jugadorId === p.id).at(-1)?.nivel === "HEROE")
    .map((p) => p.id);

  // ── Entrenamientos y asistencia ──
  type Evento = {
    id: string;
    escuelaId: string;
    categoriaId: string;
    canchaId: string;
    tipo: string;
    titulo: string;
    inicio: Date;
    fin: Date;
    rival?: string;
    esLocal?: boolean;
    resultadoLocal?: number;
    resultadoVisitante?: number;
    sesionIniciadaAt?: Date;
    sesionCerradaAt?: Date;
    periodo?: string;
  };
  type Asistencia = {
    escuelaId: string;
    eventoId: string;
    jugadorId: string;
    presente: boolean;
    justificado: boolean;
    llegoTarde: boolean;
    marcadoAt: Date;
  };
  const eventos: Evento[] = [];
  const asistencias: Asistencia[] = [];
  const TEMAS = [
    "Control y pase",
    "Definición frente al arco",
    "Salida desde el fondo",
    "Duelos uno contra uno",
    "Coordinación y velocidad",
    "Juego en espacios reducidos",
  ];

  function marcarAsistencia(evento: Evento, c: Categoria, numero: number) {
    for (const p of deCategoria(c)) {
      const puntaje = azar(p.i, numero);
      // Quien va en bajón faltó seguido entre la primera y la segunda medición.
      const enBajon = p.trayectoria === "bajon" && evento.inicio < en(-35) && evento.inicio > en(-60);
      const presente = puntaje < CATEGORIAS[c].asistencia - (enBajon ? 55 : 0);
      asistencias.push({
        escuelaId: ESCUELA_ID,
        eventoId: evento.id,
        jugadorId: p.id,
        presente,
        justificado: !presente && puntaje % 2 === 0,
        llegoTarde: presente && puntaje % 17 === 0,
        marcadoAt: evento.fin,
      });
    }
  }

  let numero = 0;
  for (let dias = -SEMANAS * 7; dias <= 14; dias++) {
    for (const c of CLAVES) {
      const esHoySub14 = dias === 0 && c === "sub14";
      // La Sub-14 siempre tiene sesión hoy, para poder mostrar "Iniciar".
      if (!CATEGORIAS[c].dias.includes(diaSemana(dias)) && !esHoySub14) continue;
      numero++;
      const inicio = aLas(dias, CATEGORIAS[c].hora);
      const evento: Evento = {
        id: id("ent", numero),
        escuelaId: ESCUELA_ID,
        categoriaId: id("cat", c),
        canchaId: canchas[c === "sub14" || c === "sub12" ? 0 : 1].id,
        tipo: "ENTRENAMIENTO",
        titulo: TEMAS[numero % TEMAS.length],
        inicio,
        fin: new Date(inicio.getTime() + 1.5 * HORA),
      };
      // Lo de hoy queda sin iniciar aunque la hora ya haya pasado.
      if (dias < 0) {
        evento.sesionIniciadaAt = evento.inicio;
        evento.sesionCerradaAt = evento.fin;
        marcarAsistencia(evento, c, numero);
      }
      eventos.push(evento);
    }
  }

  // ── Partidos: sábados, cada categoría mayor juega cada dos semanas ──
  const sabados: number[] = [];
  for (let dias = -SEMANAS * 7; dias <= 14; dias++) if (diaSemana(dias) === 6) sabados.push(dias);
  const pasados = sabados.filter((d) => d < 0);
  const proximoSabado = sabados.find((d) => d > 0)!;

  const convocados: { eventoId: string; jugadorId: string; confirmacion: string; confirmadoEn: Date | null }[] = [];
  const estadisticas: {
    escuelaId: string;
    eventoId: string;
    jugadorId: string;
    titular: boolean;
    goles: number;
    asistencias: number;
    amarillas: number;
  }[] = [];

  (["sub10", "sub12", "sub14"] as Categoria[]).forEach((c, ic) => {
    const fechas = pasados.filter((_, i) => i % 2 === ic % 2).slice(-MARCADORES.length);
    fechas.forEach((dias, k) => {
      const [aFavor, enContra] = MARCADORES[(k + ic) % MARCADORES.length];
      const esLocal = (k + ic) % 2 === 0;
      const rival = RIVALES[(k + ic) % RIVALES.length];
      const inicio = aLas(dias, 8 + ic * 2);
      const evento: Evento = {
        id: id("par", c, k),
        escuelaId: ESCUELA_ID,
        categoriaId: id("cat", c),
        canchaId: canchas[0].id,
        tipo: "PARTIDO",
        titulo: `Torneo local · Fecha ${k + 1}`,
        rival,
        esLocal,
        inicio,
        fin: new Date(inicio.getTime() + 1.5 * HORA),
        resultadoLocal: esLocal ? aFavor : enContra,
        resultadoVisitante: esLocal ? enContra : aFavor,
        sesionIniciadaAt: inicio,
        sesionCerradaAt: new Date(inicio.getTime() + 1.5 * HORA),
        periodo: "FINALIZADO",
      };
      eventos.push(evento);
      const grupo = deCategoria(c);
      const ausente = grupo[1 + (k % (grupo.length - 1))];
      const jugaron = grupo.filter((p) => p !== ausente);
      const atacantes = jugaron.filter((p) => p.posicion === "DEL" || p.posicion === "MED");
      for (const p of grupo) {
        convocados.push({ eventoId: evento.id, jugadorId: p.id, confirmacion: "CONFIRMADO", confirmadoEn: en(dias - 2) });
        asistencias.push({
          escuelaId: ESCUELA_ID,
          eventoId: evento.id,
          jugadorId: p.id,
          presente: p !== ausente,
          justificado: p === ausente,
          llegoTarde: false,
          marcadoAt: evento.fin,
        });
      }
      const goles = new Map<string, number>();
      for (let g = 0; g < aFavor; g++) {
        const autor = atacantes[g % 2 === 0 ? 0 : (g + k) % atacantes.length];
        goles.set(autor.id, (goles.get(autor.id) ?? 0) + 1);
      }
      jugaron.forEach((p, orden) => {
        estadisticas.push({
          escuelaId: ESCUELA_ID,
          eventoId: evento.id,
          jugadorId: p.id,
          titular: orden < 4,
          goles: goles.get(p.id) ?? 0,
          asistencias: aFavor > 0 && orden === (k + 1) % jugaron.length ? 1 : 0,
          amarillas: enContra > 1 && orden === 2 ? 1 : 0,
        });
      });
    });

    const inicio = aLas(proximoSabado, 8 + ic * 2);
    const rival = RIVALES[(ic + 3) % RIVALES.length];
    const proximo: Evento = {
      id: id("par", c, "proximo"),
      escuelaId: ESCUELA_ID,
      categoriaId: id("cat", c),
      canchaId: canchas[0].id,
      tipo: "PARTIDO",
      titulo: `Torneo local · Fecha ${MARCADORES.length + 1}`,
      rival,
      esLocal: true,
      inicio,
      fin: new Date(inicio.getTime() + 1.5 * HORA),
    };
    eventos.push(proximo);
    deCategoria(c).forEach((p, orden) => {
      // La familia demo queda pendiente, para poder confirmar en vivo.
      const confirma = p !== estrella && orden % 3 !== 0;
      convocados.push({
        eventoId: proximo.id,
        jugadorId: p.id,
        confirmacion: confirma ? "CONFIRMADO" : "PENDIENTE",
        confirmadoEn: confirma ? ahora : null,
      });
    });
  });

  // ── Cobranza ──
  const periodoActual = periodoDe(ahora);
  const [anio, mes] = periodoActual.split("-").map(Number);
  const periodos = [2, 1, 0].map((atras) =>
    new Date(Date.UTC(anio, mes - 1 - atras, 15)).toISOString().slice(0, 7),
  );
  const conceptos = CONCEPTOS_SISTEMA.map((c) => ({
    id: id("cpt", c.codigo.toLowerCase()),
    escuelaId: ESCUELA_ID,
    codigo: c.codigo,
    nombre: c.nombre,
    orden: c.orden,
    esSistema: true,
  }));
  const inicioCobranza = new Date(`${periodos[0]}-01T00:00:00.000Z`);
  const arancel = (concepto: string, monto: number, categoriaId: string | null = null) => ({
    escuelaId: ESCUELA_ID,
    categoriaId,
    conceptoId: id("cpt", concepto),
    monto,
    vigenteDesde: inicioCobranza,
  });
  const aranceles = [
    arancel("mensualidad", 90000),
    arancel("mensualidad", 80000, id("cat", "sub8")),
    arancel("matricula", 60000),
    arancel("indumentaria", 120000),
    arancel("torneo", 45000),
  ];
  const conHermano = deCategoria("sub10")[2];
  const descuentoRegla = {
    id: id("desc", "hermano"),
    escuelaId: ESCUELA_ID,
    categoriaId: id("cat", "sub10"),
    nombre: "Hermano",
    tipo: "PORCENTAJE",
    valor: 10,
  };
  const jugadorDescuento = { jugadorId: conHermano.id, reglaId: descuentoRegla.id };

  type Membresia = {
    id: string;
    escuelaId: string;
    jugadorId: string;
    periodo: string;
    conceptoId: string;
    estado: string;
    monto: number;
    descuento: number | null;
    pagadaEn: Date | null;
  };
  const membresias: Membresia[] = [];
  const pagos: {
    id: string;
    escuelaId: string;
    reportadoPor: string;
    origen: string;
    estado: string;
    monto: number;
    fechaPago: Date;
    revisadoPor: string | null;
    revisadoEn: Date | null;
    numeroRecibo: number | null;
  }[] = [];
  const medios: { pagoId: string; medio: string; monto: number; referencia: string | null }[] = [];
  const aplicaciones: { pagoId: string; membresiaId: string; monto: number }[] = [];
  const MEDIOS = ["NEQUI", "TRANSFERENCIA", "EFECTIVO", "DAVIPLATA"];

  periodos.forEach((periodo, ip) => {
    plantel.forEach((p) => {
      const cargos = [{ concepto: "mensualidad", monto: p.cat === "sub8" ? 80000 : 90000 }];
      if (ip === 0) cargos.push({ concepto: "matricula", monto: 60000 });
      if (ip === 1 && p.i % 3 === 0) cargos.push({ concepto: "indumentaria", monto: 120000 });

      const cuotas = cargos.map((cargo): Membresia => ({
        id: id("mem", ip, p.i, cargo.concepto),
        escuelaId: ESCUELA_ID,
        jugadorId: p.id,
        periodo,
        conceptoId: id("cpt", cargo.concepto),
        estado: "PENDIENTE",
        monto: cargo.monto,
        descuento: p === conHermano && cargo.concepto === "mensualidad" ? cargo.monto / 10 : null,
        pagadaEn: null,
      }));
      membresias.push(...cuotas);

      // Mora creciente hacia el presente; la familia demo debe solo el mes actual.
      const debe =
        p === estrella
          ? ip === 2
          : (ip === 0 && p.i === 15) || (ip === 1 && p.i % 9 === 4) || (ip === 2 && p.i % 5 === 4);
      const enRevision = ip === 2 && (p.i === 8 || p.i === 13);
      if (debe && !enRevision) return;

      // Día de almanaque (medianoche UTC), nunca posterior a hoy.
      const dia = `${periodo}-${String(2 + (p.i % 10)).padStart(2, "0")}`;
      const fechaPago = new Date(`${dia > hoy ? hoy : dia}T00:00:00.000Z`);
      const pagoId = id("pago", ip, p.i);
      const total = cuotas.reduce((s, c) => s + c.monto - (c.descuento ?? 0), 0);
      const porFamilia = enRevision || p === estrella;
      pagos.push({
        id: pagoId,
        escuelaId: ESCUELA_ID,
        reportadoPor: porFamilia ? CUENTAS.familia : CUENTAS.admin,
        origen: porFamilia ? "FAMILIA" : "ESCUELA",
        estado: enRevision ? "REPORTADO" : "APROBADO",
        monto: total,
        fechaPago,
        revisadoPor: enRevision ? null : CUENTAS.admin,
        revisadoEn: enRevision ? null : fechaPago,
        numeroRecibo: null,
      });
      const medio = MEDIOS[(p.i + ip) % MEDIOS.length];
      // Un pago de cada siete entra partido en dos medios.
      const partes: [string, number][] =
        p.i % 7 === 3 ? [["EFECTIVO", 30000], ["NEQUI", total - 30000]] : [[medio, total]];
      partes.forEach(([m, monto]) =>
        medios.push({
          pagoId,
          medio: m,
          monto,
          referencia: m === "EFECTIVO" ? null : `DEMO-${ip}${String(p.i).padStart(3, "0")}`,
        }),
      );
      for (const c of cuotas) {
        aplicaciones.push({ pagoId, membresiaId: c.id, monto: c.monto - (c.descuento ?? 0) });
        if (!enRevision) {
          c.estado = "PAGADA";
          c.pagadaEn = fechaPago;
        }
      }
    });
  });
  pagos
    .filter((p) => p.estado === "APROBADO")
    .sort((a, b) => a.fechaPago.getTime() - b.fechaPago.getTime())
    .forEach((p, i) => (p.numeroRecibo = i + 1));
  const ultimoRecibo = pagos.filter((p) => p.numeroRecibo !== null).length;

  // ── Gastos y cuerpo técnico ──
  const egresos = periodos.flatMap((periodo, ip) => {
    const gasto = (dia: number, concepto: string, monto: number, descripcion: string) => {
      const f = `${periodo}-${String(dia).padStart(2, "0")}`;
      return {
        escuelaId: ESCUELA_ID,
        concepto,
        monto,
        descripcion,
        medioPago: "TRANSFERENCIA",
        fecha: new Date(`${f > hoy ? hoy : f}T00:00:00.000Z`),
      };
    };
    return [
      gasto(5, "CANCHA", 450000, "Alquiler de canchas del mes"),
      gasto(1, "SUELDOS", 700000, "Honorarios del cuerpo técnico"),
      gasto(12, "ARBITRO", 120000, "Arbitraje de partidos locales"),
      ip === 1
        ? gasto(15, "INDUMENTARIA", 250000, "Balones y petos de entrenamiento")
        : gasto(18, "TRANSPORTE", 90000, "Transporte a partidos de visitante"),
    ];
  });
  const staff = [
    { escuelaId: ESCUELA_ID, cargo: "COORDINADOR", nombre: "Paola Jiménez" },
    { escuelaId: ESCUELA_ID, cargo: "PREPARADOR_FISICO", nombre: "Óscar Mendoza" },
  ];

  // ── Comunicación ──
  const anuncio = (
    dias: number,
    autorRol: "ESCUELA_ADMIN" | "DT",
    titulo: string,
    cuerpo: string,
    categoriaId: string | null = null,
    fijado = false,
  ) => ({
    escuelaId: ESCUELA_ID,
    categoriaId,
    autorRol,
    autorId: autorRol === "DT" ? CUENTAS.dt : CUENTAS.admin,
    titulo,
    cuerpo,
    visibleJugador: true,
    fijado,
    createdAt: aLas(dias, 9),
  });
  const anuncios = [
    anuncio(-68, "ESCUELA_ADMIN", "Bienvenidos a La Cantera", "Arrancamos un nuevo ciclo. Esta semana hacemos la primera medición de cada categoría.", null, true),
    anuncio(-40, "ESCUELA_ADMIN", "Entrega de uniformes", "Los uniformes se entregan el viernes en la sede, de 4 a 6 de la tarde."),
    anuncio(-30, "DT", "Hidratación y puntualidad", "Cada jugador llega diez minutos antes y con su termo marcado.", id("cat", "sub12")),
    anuncio(-9, "ESCUELA_ADMIN", "Reunión de padres", "Revisaremos asistencia, calendario y avances de las categorías. Te esperamos en la sede."),
    anuncio(-2, "DT", "Convocatoria del sábado", "Confirmen asistencia antes del jueves. Citación 45 minutos antes del partido.", id("cat", "sub14")),
  ];

  const conversacion = {
    id: id("conv", 1),
    escuelaId: ESCUELA_ID,
    jugadorId: estrella.id,
    asunto: "Avance de Samuel",
    createdAt: aLas(-3, 19),
  };
  const mensaje = (dias: number, hora: number, remitenteId: string, cuerpo: string, leido = true) => ({
    conversacionId: conversacion.id,
    remitenteId,
    cuerpo,
    leidoPorDestinatario: leido,
    createdAt: aLas(dias, hora),
  });
  const mensajes = [
    mensaje(-3, 19, CUENTAS.familia, "Profe, vimos la nueva carta de Samuel. ¿En qué le recomienda trabajar?"),
    mensaje(-2, 8, CUENTAS.dt, "Va muy bien. Que siga practicando el pase con la pierna izquierda, unos minutos al día."),
    mensaje(-2, 12, CUENTAS.familia, "Gracias, profe. Lo vamos a acompañar en casa.", false),
  ];

  const observacion = (p: (typeof plantel)[number], dias: number, texto: string, visiblePadre: boolean) => ({
    escuelaId: ESCUELA_ID,
    jugadorId: p.id,
    entrenadorId: ENTRENADOR_ID,
    texto,
    visiblePadre,
    createdAt: aLas(dias, 19),
  });
  const observaciones = [
    observacion(estrella, -44, "Buen desmarque. Trabajar el perfil izquierdo al definir.", true),
    observacion(estrella, -16, "Lideró el calentamiento y ayudó a un compañero nuevo.", true),
    observacion(estrella, -4, "Mejoró el pase bajo presión respecto a la medición anterior.", true),
    observacion(plantel[4], -38, "Ha faltado varias sesiones. Hablar con la familia.", false),
    observacion(plantel[7], -11, "Gran salto en la definición durante el último mes.", true),
    observacion(plantel[13], -6, "Más confianza para encarar en el uno contra uno.", true),
  ];

  const objetivos = [
    {
      escuelaId: ESCUELA_ID,
      jugadorId: estrella.id,
      creadoPorEntrenadorId: ENTRENADOR_ID,
      stat: "PAS",
      valorMeta: 85,
      fechaLimite: new Date(`${diaEscuelaDe(en(60))}T00:00:00.000Z`),
    },
  ];

  const lunesPasado = -((diaSemana(0) + 6) % 7) - 7;
  const progresos = Array.from({ length: 8 }, (_, k) => ({
    escuelaId: ESCUELA_ID,
    jugadorId: estrella.id,
    semana: diaEscuelaDe(en(lunesPasado - 7 * k)),
    academico: k % 4 !== 1,
    comportamiento: true,
    puntualidad: k % 5 !== 2,
    ayudaCasa: k % 2 === 0,
    valores: true,
    validadoPorId: CUENTAS.familia,
  }));

  // Código del logro, jugador y hace cuántos días.
  const logros: { codigo: string; jugadorId: string; otorgadoEn: Date }[] = (
    [
      ["DEBUT", 0, -55],
      ["PRIMER_ORO", 0, -36],
      ["LIDER_CALENTAMIENTO", 0, -16],
      ["ASISTENCIA_PERFECTA_SEMANA", 0, -2],
      ["ESPIRITU_DE_EQUIPO", 6, -20],
      ["MEJOR_PROGRESO_MES", 7, -3],
      ["JUEGO_LIMPIO_MES", 10, -12],
      ["TEMPORADA_DE_HIERRO", 1, -8],
    ] as [string, number, number][]
  ).map(([codigo, i, dias]) => ({ codigo, jugadorId: plantel[i].id, otorgadoEn: aLas(dias, 19) }));

  const notificacion = (dias: number, tipo: string, titulo: string, url: string) => ({
    userId: CUENTAS.familia,
    tipo,
    titulo,
    url,
    createdAt: aLas(dias, 18),
  });
  const notificaciones = [
    notificacion(-4, "LOGRO", "La carta de Samuel tiene una nueva evaluación", "/jugador"),
    notificacion(-2, "CONVOCATORIA", "Samuel está convocado para el sábado", "/jugador/calendario"),
  ];

  return {
    escuela,
    usuarios,
    sede,
    canchas,
    categorias,
    rangos,
    entrenadorCategorias,
    jugadores,
    evaluaciones,
    stats,
    heroes,
    eventos,
    asistencias,
    convocados,
    estadisticas,
    conceptos,
    aranceles,
    descuentoRegla,
    jugadorDescuento,
    membresias,
    pagos,
    medios,
    aplicaciones,
    ultimoRecibo,
    egresos,
    staff,
    anuncios,
    conversacion,
    mensajes,
    observaciones,
    objetivos,
    progresos,
    logros,
    notificaciones,
  };
}

/**
 * Por qué NO se puede reconstruir esta escuela, o `null` si se puede. Solo se
 * toca la escuela sembrada como demo y solo si todas sus cuentas son de demo: si
 * alguien se registró con un correo real, hay datos de una persona de verdad.
 */
export function motivoDeRechazo(
  escuela: { id: string; slug: string } | null,
  correos: string[],
): string | null {
  if (!escuela) return "No existe una escuela con slug \"elite\" en esta base.";
  if (escuela.id !== ESCUELA_ID || escuela.slug !== "elite") {
    return "La escuela con slug \"elite\" no es la sembrada como demo.";
  }
  const reales = correos.filter((c) => !c.toLowerCase().endsWith("@demo.app")).length;
  if (reales > 0) {
    return `La escuela tiene ${reales} cuenta(s) con correo real (no @demo.app).`;
  }
  return null;
}
