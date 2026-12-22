/**
 * La escritura que deja a una cuenta de familia esperando a OTRO jugador: un solo
 * compare-and-set acotado a la escuela, con sus comprobaciones dentro de la misma
 * transacción y con la cuenta bloqueada para que el tope no se pueda saltar con
 * pedidos simultáneos. Repositorio real sobre una base de mentira.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => {
  const jugador = { count: vi.fn(), updateMany: vi.fn(), findMany: vi.fn(), findFirst: vi.fn() };
  const tx = {
    jugador,
    user: { updateMany: vi.fn() },
    auditLog: { create: vi.fn() },
    notificacion: { createMany: vi.fn() },
  };
  return { tx, jugador };
});
vi.mock("@/lib/db", () => ({
  db: { ...m.tx, $transaction: async (fn: (tx: unknown) => unknown) => fn(m.tx) },
}));

import {
  cancelarSolicitudPropia,
  listarHijosConfirmadosDeCuentas,
  solicitarVinculoDeCuentaExistente,
} from "@/repositories/vinculo.repository";

const datos = () => ({
  escuelaId: "e1",
  jugadorId: "j2",
  solicitanteId: "fam",
  declaracionEn: new Date("2026-12-21T10:00:00Z"),
  declaracionVersion: "1.0",
  tope: 3,
  auditoria: {
    actorId: "fam",
    actorRol: "JUGADOR",
    accion: "SOLICITAR_VINCULO",
    entidad: "Jugador",
    entidadId: "j2",
    escuelaId: "e1",
    motivo: "cuenta existente suma otro hijo",
  },
  avisos: [{ userId: "adm", tipo: "SISTEMA", titulo: "t", cuerpo: "c", url: "/escuela/jugadores", prioridad: "alta" }],
});

/** `hijos`: confirmados y aprobados; `pendientes`: solicitudes por confirmar. */
function contar(hijos: number, pendientes: number) {
  m.jugador.count.mockImplementation(async ({ where }: { where: Record<string, unknown> }) =>
    where.vinculoPorConfirmarDesde === null ? hijos : pendientes,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  m.tx.user.updateMany.mockResolvedValue({ count: 1 });
  contar(1, 0);
  m.jugador.updateMany.mockResolvedValue({ count: 1 });
  m.jugador.findFirst.mockResolvedValue({ id: "j2" });
});

describe("solicitarVinculoDeCuentaExistente", () => {
  it("toma al jugador solo si es de la escuela, sigue vivo y nadie lo tiene como acudiente", async () => {
    await expect(solicitarVinculoDeCuentaExistente(datos())).resolves.toEqual({ ok: true });
    const llamada = m.jugador.updateMany.mock.calls[0][0];
    expect(llamada.where).toEqual({
      id: "j2",
      escuelaId: "e1",
      padreUserId: null,
      estado: { not: "ELIMINADO" },
    });
    expect(llamada.data).toMatchObject({
      padreUserId: "fam",
      vinculoPorConfirmarDesde: expect.any(Date),
      declaracionAcudienteEn: new Date("2026-12-21T10:00:00Z"),
      declaracionAcudienteVersion: "1.0",
    });
  });

  it("deja rastro y avisa a la dirección en la misma transacción", async () => {
    await solicitarVinculoDeCuentaExistente(datos());
    expect(m.tx.auditLog.create.mock.calls[0][0].data).toMatchObject({
      accion: "SOLICITAR_VINCULO",
      escuelaId: "e1",
    });
    expect(m.tx.notificacion.createMany.mock.calls[0][0].data).toHaveLength(1);
  });

  it("si otro se adelantó (o no es de la escuela) no escribe, no audita y no avisa", async () => {
    m.jugador.updateMany.mockResolvedValue({ count: 0 });
    await expect(solicitarVinculoDeCuentaExistente(datos())).resolves.toEqual({ ok: false });
    expect(m.tx.auditLog.create).not.toHaveBeenCalled();
    expect(m.tx.notificacion.createMany).not.toHaveBeenCalled();
  });

  it("bloquea y revalida la cuenta dentro de la transacción: activa, de la escuela y con el correo verificado", async () => {
    await solicitarVinculoDeCuentaExistente(datos());
    expect(m.tx.user.updateMany.mock.calls[0][0].where).toEqual({
      id: "fam",
      escuelaId: "e1",
      rol: "JUGADOR",
      activo: true,
      emailVerificado: true,
    });
    m.tx.user.updateMany.mockResolvedValue({ count: 0 });
    await expect(solicitarVinculoDeCuentaExistente(datos())).resolves.toEqual({ ok: false });
  });

  it("revalida dentro de la transacción que tiene un hijo aprobado (ACTIVO) con el vínculo confirmado", async () => {
    await solicitarVinculoDeCuentaExistente(datos());
    const [consulta] = m.jugador.count.mock.calls.find(
      ([a]) => a.where.vinculoPorConfirmarDesde === null,
    )!;
    expect(consulta.where).toEqual({
      escuelaId: "e1",
      padreUserId: "fam",
      vinculoPorConfirmarDesde: null,
      estado: "ACTIVO",
    });

    // Solo un hijo PENDIENTE de aprobación (auto-registro) no alcanza.
    contar(0, 0);
    await expect(solicitarVinculoDeCuentaExistente(datos())).resolves.toEqual({ ok: false });
    expect(m.jugador.updateMany).toHaveBeenCalledTimes(1); // solo la primera vez
  });

  it("revalida el tope de pendientes dentro de la transacción", async () => {
    contar(1, 3);
    await expect(solicitarVinculoDeCuentaExistente(datos())).resolves.toEqual({ ok: false });
    expect(m.jugador.updateMany).not.toHaveBeenCalled();
    const [pend] = m.jugador.count.mock.calls.find(
      ([a]) => a.where.vinculoPorConfirmarDesde?.not === null,
    )!;
    expect(pend.where).toMatchObject({ escuelaId: "e1", padreUserId: "fam" });
  });

  it("toma el candado de la cuenta ANTES de contar los pendientes", async () => {
    await solicitarVinculoDeCuentaExistente(datos());
    const candado = m.tx.user.updateMany.mock.invocationCallOrder[0];
    for (const orden of m.jugador.count.mock.invocationCallOrder) {
      expect(candado).toBeLessThan(orden);
    }
  });
});

describe("el tope aguanta pedidos simultáneos", () => {
  /**
   * Doble con un candado de fila de verdad: la transacción que toca la cuenta
   * retiene el candado hasta terminar, y las demás esperan (como `UPDATE` en Postgres).
   */
  async function simular(pedidos: number, tope: number) {
    let pendientes = 0;
    let cola: Promise<void> = Promise.resolve();
    const db = {
      $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
        let soltar!: () => void;
        const mia = new Promise<void>((r) => (soltar = r));
        let tengoCandado = false;
        const tx = {
          user: {
            updateMany: async () => {
              const previa = cola;
              cola = previa.then(() => mia);
              await previa;
              tengoCandado = true;
              return { count: 1 };
            },
          },
          jugador: {
            count: async ({ where }: { where: Record<string, unknown> }) => {
              await new Promise((r) => setTimeout(r, 5)); // ventana para que otro se cuele
              return where.vinculoPorConfirmarDesde === null ? 1 : pendientes;
            },
            updateMany: async () => {
              await new Promise((r) => setTimeout(r, 5));
              pendientes += 1;
              return { count: 1 };
            },
          },
          auditLog: { create: async () => undefined },
          notificacion: { createMany: async () => undefined },
        };
        try {
          return await fn(tx);
        } finally {
          if (tengoCandado) soltar();
          else soltar();
        }
      },
    };
    vi.resetModules();
    vi.doMock("@/lib/db", () => ({ db }));
    const repo = await import("@/repositories/vinculo.repository");
    const resultados = await Promise.all(
      Array.from({ length: pedidos }, (_, i) =>
        repo.solicitarVinculoDeCuentaExistente({ ...datos(), jugadorId: `j${i}`, tope }),
      ),
    );
    vi.doUnmock("@/lib/db");
    return { resultados, pendientes };
  }

  it("con 5 pedidos a la vez y tope 3 se aceptan exactamente 3", async () => {
    const { resultados, pendientes } = await simular(5, 3);
    expect(resultados.filter((r) => r.ok)).toHaveLength(3);
    expect(pendientes).toBe(3);
  });
});

describe("cancelarSolicitudPropia", () => {
  const cancelacion = () => ({
    escuelaId: "e1",
    codigoJugador: "BBBB2222",
    solicitanteId: "fam",
    auditoria: {
      actorId: "fam",
      actorRol: "JUGADOR",
      accion: "CANCELAR_VINCULO",
      entidad: "Jugador",
      entidadId: "BBBB2222",
      escuelaId: "e1",
    },
  });

  it("solo lo pendiente y propio, de esa escuela; borra la declaración y deja rastro", async () => {
    await expect(cancelarSolicitudPropia(cancelacion())).resolves.toEqual({ ok: true });
    const llamada = m.jugador.updateMany.mock.calls[0][0];
    expect(llamada.where).toEqual({
      id: "j2",
      escuelaId: "e1",
      codigoJugador: "BBBB2222",
      padreUserId: "fam",
      // Un vínculo que inscribió un entrenador no se cancela desde la cuenta.
      vinculoInscritoPorId: null,
      vinculoPorConfirmarDesde: { not: null },
      estado: { not: "ELIMINADO" },
    });
    expect(llamada.data).toEqual({
      padreUserId: null,
      vinculoPorConfirmarDesde: null,
      vinculoInscritoPorId: null,
      declaracionAcudienteEn: null,
      declaracionAcudienteVersion: null,
    });
    // El rastro apunta al id del jugador, no al código.
    expect(m.tx.auditLog.create.mock.calls[0][0].data).toMatchObject({
      accion: "CANCELAR_VINCULO",
      entidadId: "j2",
    });
  });

  it("si ya no está pendiente (o no es suyo) no toca nada ni deja rastro", async () => {
    m.jugador.findFirst.mockResolvedValue(null);
    await expect(cancelarSolicitudPropia(cancelacion())).resolves.toEqual({ ok: false });
    expect(m.jugador.updateMany).not.toHaveBeenCalled();
    m.jugador.findFirst.mockResolvedValue({ id: "j2" });
    m.jugador.updateMany.mockResolvedValue({ count: 0 });
    await expect(cancelarSolicitudPropia(cancelacion())).resolves.toEqual({ ok: false });
    expect(m.tx.auditLog.create).not.toHaveBeenCalled();
  });
});

describe("listarHijosConfirmadosDeCuentas", () => {
  it("solo hijos aprobados y confirmados de esa escuela: así la escuela sabe que la cuenta ya existía", async () => {
    m.jugador.findMany.mockResolvedValue([{ padreUserId: "fam", nombre: "Ana", apellido: "Ruiz" }]);
    const res = await listarHijosConfirmadosDeCuentas("e1", ["fam"]);
    expect(res).toEqual([{ cuentaId: "fam", nombre: "Ana Ruiz" }]);
    expect(m.jugador.findMany.mock.calls[0][0].where).toMatchObject({
      escuelaId: "e1",
      padreUserId: { in: ["fam"] },
      vinculoPorConfirmarDesde: null,
      estado: "ACTIVO",
    });
  });

  it("sin cuentas no consulta", async () => {
    expect(await listarHijosConfirmadosDeCuentas("e1", [])).toEqual([]);
    expect(m.jugador.findMany).not.toHaveBeenCalled();
  });
});
