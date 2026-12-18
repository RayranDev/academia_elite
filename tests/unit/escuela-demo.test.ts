import { describe, expect, it } from "vitest";
import { construirDemo, motivoDeRechazo, ESCUELA_ID } from "../../scripts/demo/datos-la-cantera";

const AHORA = new Date("2026-12-18T15:00:00.000Z");
const demo = construirDemo(AHORA);

const sumar = (filas: { monto: number }[]) => filas.reduce((s, f) => s + f.monto, 0);

describe("escuela demo: coherencia de los datos", () => {
  it("cada pago cuadra con sus medios y con las cuotas que cubre", () => {
    for (const pago of demo.pagos) {
      expect(sumar(demo.medios.filter((m) => m.pagoId === pago.id))).toBe(pago.monto);
      expect(sumar(demo.aplicaciones.filter((a) => a.pagoId === pago.id))).toBe(pago.monto);
    }
  });

  it("solo los pagos aprobados tienen recibo, consecutivo y sin repetir", () => {
    const recibos = demo.pagos.filter((p) => p.estado === "APROBADO").map((p) => p.numeroRecibo!);
    expect([...recibos].sort((a, b) => a - b)).toEqual(recibos.map((_, i) => i + 1));
    expect(demo.ultimoRecibo).toBe(recibos.length);
    expect(demo.pagos.filter((p) => p.estado !== "APROBADO").every((p) => p.numeroRecibo === null)).toBe(true);
  });

  it("no hay pagos ni gastos en el futuro", () => {
    const manana = new Date("2026-12-19T00:00:00.000Z");
    expect(demo.pagos.every((p) => p.fechaPago < manana)).toBe(true);
    expect(demo.egresos.every((e) => e.fecha < manana)).toBe(true);
  });

  it("los goles de cada partido jugado suman el marcador", () => {
    const jugados = demo.eventos.filter((e) => e.tipo === "PARTIDO" && e.periodo === "FINALIZADO");
    expect(jugados.length).toBeGreaterThan(6);
    for (const partido of jugados) {
      const goles = demo.estadisticas
        .filter((s) => s.eventoId === partido.id)
        .reduce((s, f) => s + f.goles, 0);
      expect(goles).toBe(partido.esLocal ? partido.resultadoLocal : partido.resultadoVisitante);
    }
  });

  it("no repite asistencias, cuotas ni ids de evento", () => {
    const unicos = (claves: string[]) => new Set(claves).size === claves.length;
    expect(unicos(demo.asistencias.map((a) => `${a.eventoId}|${a.jugadorId}`))).toBe(true);
    expect(unicos(demo.membresias.map((m) => `${m.jugadorId}|${m.periodo}|${m.conceptoId}`))).toBe(true);
    expect(unicos(demo.eventos.map((e) => e.id))).toBe(true);
  });

  it("no publica contactos en la landing", () => {
    expect(demo.escuela.contactoWhatsapp).toBeNull();
    expect(demo.escuela.contactoEmail).toBeNull();
    expect(demo.escuela.contactoInstagram).toBeNull();
    expect(demo.escuela.landingDescripcion).toContain("demostración");
  });
});

describe("escuela demo: guardia", () => {
  const escuela = { id: ESCUELA_ID, slug: "elite" };

  it("acepta la escuela demo con cuentas de demo", () => {
    expect(motivoDeRechazo(escuela, ["elite-dt@demo.app"])).toBeNull();
  });

  it("rechaza otra escuela, una inexistente o una con cuentas reales", () => {
    expect(motivoDeRechazo(null, [])).not.toBeNull();
    expect(motivoDeRechazo({ id: "otra", slug: "elite" }, [])).not.toBeNull();
    expect(motivoDeRechazo(escuela, ["alguien@correo.com"])).not.toBeNull();
  });
});
