import Link from "next/link";
import { requireAuthContext } from "@/lib/auth/session";
import { resumenEscuela } from "@/services/dashboard-escuela.service";
import { listarCategoriasEscuela } from "@/services/categoria.service";
import { listarSedesEscuela } from "@/services/sede.service";
import { listarDts } from "@/services/entrenador.service";
import { listarCodigosEscuela } from "@/services/codigo.service";
import { resumenMembresias } from "@/services/membresia.service";
import { resumenCaja } from "@/services/egreso.service";
import { contarAptosMedicosVencidosEscuela } from "@/services/gestion-jugadores.service";
import { contarVinculosPorConfirmar } from "@/services/vinculo.service";
import { obtenerPrimerosPasos } from "@/services/primeros-pasos.service";
import { PrimerosPasos } from "@/components/escuela/PrimerosPasos";
import { Card } from "@/components/ui/Card";
import { FechaLocal } from "@/components/ui/FechaLocal";
import { formatearMonto } from "@/lib/cobranza";

export default async function EscuelaDashboardPage() {
  const ctx = await requireAuthContext();

  const [resumen, categorias, sedes, dts, codigos, membresias, aptosVencidos, caja, vinculos, pasos] =
    await Promise.all([
      resumenEscuela(ctx),
      listarCategoriasEscuela(ctx),
      listarSedesEscuela(ctx),
      listarDts(ctx),
      listarCodigosEscuela(ctx),
      resumenMembresias(ctx),
      contarAptosMedicosVencidosEscuela(ctx),
      resumenCaja(ctx),
      contarVinculosPorConfirmar(ctx),
      obtenerPrimerosPasos(ctx),
    ]);

  const codigosVigentes = codigos.filter((c) => c.vigente).length;
  // Con la escuela vacía, los tableros en cero solo tapan el próximo paso.
  const hayJugadores = resumen.totalJugadores > 0;
  const hayCaja = hayJugadores || caja.egresos > 0 || caja.neto !== 0;

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-display italic uppercase">Dashboard</h1>

      {pasos && <PrimerosPasos hechos={pasos} />}

      {vinculos > 0 && (
        <Link href="/escuela/jugadores" className="block">
          <Card className="border-info/40 bg-info/10 transition-colors hover:border-brand">
            <p className="font-bold">
              {vinculos === 1
                ? "Hay 1 vínculo de familia por confirmar"
                : `Hay ${vinculos} vínculos de familia por confirmar`}
              <span className="ml-1 text-brand">→</span>
            </p>
            <p className="text-sm text-muted">
              Esas cuentas no ven nada del jugador hasta que la escuela confirme.
            </p>
          </Card>
        </Link>
      )}

      {/* Código de la escuela: el que las familias usan para registrarse/vincularse. */}
      {resumen.codigoRef && (
        <Card className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-muted">
              Código de tu escuela
            </p>
            <p className="mt-1 text-xs text-muted">
              Dáselo a las familias para que registren o vinculen a su jugador.
            </p>
          </div>
          <span className="select-all rounded-lg border border-subtle bg-surface-2 px-4 py-2 font-mono text-2xl font-black tracking-widest text-brand">
            {resumen.codigoRef}
          </span>
        </Card>
      )}

      {/* KPIs deportivos */}
      {hayJugadores && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-widest text-muted">
            Resumen deportivo
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Kpi
              titulo="Jugadores activos"
              valor={resumen.jugadoresActivos}
              subtitulo={`de ${resumen.totalJugadores} totales`}
            />
            <Kpi
              titulo="OVR promedio"
              valor={resumen.ovrPromedio === 0 ? "—" : resumen.ovrPromedio}
            />
            <Kpi
              titulo="Evals vencidas"
              valor={resumen.evaluacionesVencidas}
              alerta={resumen.evaluacionesVencidas > 0}
              href="/escuela/jugadores?evaluacion=VENCIDA"
            />
            <Kpi
              titulo="Sin evaluar"
              valor={resumen.sinEvaluacion}
              alerta={resumen.sinEvaluacion > 0}
              href="/escuela/jugadores?evaluacion=SIN_EVALUAR"
            />
            <Kpi
              titulo="Asistencia (30 días)"
              valor={
                resumen.asistenciaMesPorcentaje === 0
                  ? "—"
                  : `${resumen.asistenciaMesPorcentaje}%`
              }
              href="/escuela/asistencia"
              hayQueVer={resumen.asistenciaMesPorcentaje > 0}
            />
          </div>
        </section>
      )}

      {/* Administración: la cobranza, que es lo que sostiene la escuela. */}
      {hayCaja && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-widest text-muted">
              Administración
            </h2>
            {membresias.jugadoresEnMora > 0 && (
              <Link
                href="/escuela/morosos"
                className="text-sm font-semibold text-brand hover:underline"
              >
                Ver morosos →
              </Link>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Kpi
              titulo="Cuotas al día"
              valor={membresias.alDia}
              href="/escuela/membresias?estado=PAGADA"
            />
            <Kpi
              titulo="Cuotas pendientes"
              valor={membresias.pendientes}
              href="/escuela/membresias?estado=PENDIENTE"
            />
            <Kpi
              titulo="Cuotas vencidas"
              valor={membresias.vencidas}
              alerta={membresias.vencidas > 0}
              subtitulo={
                membresias.jugadoresEnMora > 0
                  ? `${membresias.jugadoresEnMora} jugador(es) en mora`
                  : undefined
              }
              href="/escuela/membresias?estado=VENCIDA"
            />
            {/* La plata concreta que hay que salir a cobrar, no solo el conteo. */}
            <Kpi
              titulo="Monto vencido"
              valor={
                membresias.montoVencido === 0
                  ? "—"
                  : formatearMonto(membresias.montoVencido)
              }
              alerta={membresias.montoVencido > 0}
              href="/escuela/membresias?estado=VENCIDA"
              hayQueVer={membresias.montoVencido > 0}
            />
            <Kpi
              titulo="Familias bloqueadas"
              valor={membresias.bloqueados}
              alerta={membresias.bloqueados > 0}
              href="/escuela/jugadores?bloqueado=1"
            />
            <Kpi
              titulo="Aptos médicos vencidos"
              valor={aptosVencidos}
              alerta={aptosVencidos > 0}
            />
            <Kpi titulo="Egresos del mes" valor={formatearMonto(caja.egresos)} />
            <Kpi
              titulo="Caja neta del mes"
              valor={formatearMonto(caja.neto)}
              alerta={caja.neto < 0}
            />
          </div>
        </section>
      )}

      {/* Distribución por nivel */}
      {hayJugadores && (
        <section>
          <Card>
            <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-muted">
              Distribución por nivel
            </p>
            <div className="flex flex-wrap gap-3">
              {/* Tokens del tema (--color-bronce/plata/oro/heroe), no paleta cruda. */}
              <NivelBadge
                label="Bronce"
                count={resumen.distribucionNivel.bronce}
                color="text-bronce"
              />
              <NivelBadge
                label="Plata"
                count={resumen.distribucionNivel.plata}
                color="text-plata"
              />
              <NivelBadge
                label="Oro"
                count={resumen.distribucionNivel.oro}
                color="text-oro"
              />
              <NivelBadge
                label="Héroe"
                count={resumen.distribucionNivel.heroe}
                color="text-heroe"
              />
            </div>
          </Card>
        </section>
      )}

      {/* Evaluaciones pendientes */}
      {resumen.pendientes.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-widest text-muted">
            Evaluaciones pendientes ({resumen.pendientes.length})
          </h2>
          <Card className="overflow-hidden p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-subtle">
                    <th className="px-4 py-3 text-left font-semibold text-muted">
                      Jugador
                    </th>
                    <th className="px-4 py-3 text-left font-semibold text-muted">
                      Categoría
                    </th>
                    <th className="px-4 py-3 text-left font-semibold text-muted">
                      Estado
                    </th>
                    <th className="px-4 py-3 text-left font-semibold text-muted">
                      Última evaluación
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {resumen.pendientes.map((p) => (
                    <tr
                      key={p.id}
                      className="border-b border-subtle last:border-0 transition-colors hover:bg-surface-2"
                    >
                      <td className="px-4 py-3 font-medium">
                        {p.apellido}, {p.nombre}
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {p.categoriaNombre}
                      </td>
                      <td className="px-4 py-3">
                        {p.vencida ? (
                          <span className="rounded-full bg-alerta/10 px-2.5 py-0.5 text-xs font-semibold text-alerta">
                            Vencida
                          </span>
                        ) : (
                          <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-semibold text-muted">
                            Sin evaluar
                          </span>
                        )}
                      </td>
                      {/* `FechaLocal` y no `toLocaleDateString` en el servidor:
                          el SSR corre en UTC y Colombia es UTC-5, así que una
                          fecha de la tarde se mostraba con el día siguiente
                          (AGENTS.md §6). De paso se va el "es-AR" suelto. */}
                      <td className="px-4 py-3 text-muted">
                        {p.ultimaEvaluacion ? (
                          <FechaLocal
                            iso={p.ultimaEvaluacion}
                            formato="dd/MM/yyyy"
                          />
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </section>
      )}

      {/* Accesos rápidos a la configuración */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-widest text-muted">
          Configuración
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Tile
            titulo="Categorías"
            valor={categorias.length}
            href="/escuela/categorias"
          />
          <Tile titulo="DTs" valor={dts.length} href="/escuela/dts" />
          <Tile titulo="Sedes" valor={sedes.length} href="/escuela/sedes" />
          <Tile
            titulo="Códigos vigentes"
            valor={codigosVigentes}
            href="/escuela/codigos"
          />
        </div>
      </section>
    </div>
  );
}

// ─── Componentes locales ──────────────────────────────────────────────────────

/**
 * KPI del dashboard. Si recibe `href` y hay algo que mirar, se vuelve navegable:
 * antes informaban ("Evals vencidas: 12") sin decir cuáles (PR-2 · C2.1).
 *
 * `navegable` se decide con `hayQueVer` y no con `typeof valor === "number"`: los
 * KPIs que muestran plata formateada ("1.250.000") son strings, así que la regla
 * vieja los dejaba con un `href` inerte — sin enlace, sin flecha y sin hover.
 */
function Kpi({
  titulo,
  valor,
  alerta,
  subtitulo,
  href,
  hayQueVer,
}: {
  titulo: string;
  valor: number | string;
  alerta?: boolean;
  subtitulo?: string;
  href?: string;
  /** Si se omite, se infiere de que el valor numérico sea > 0. */
  hayQueVer?: boolean;
}) {
  const navegable =
    href && (hayQueVer ?? (typeof valor === "number" && valor > 0));
  const cuerpo = (
    <Card
      className={[
        alerta ? "border-alerta/50" : "",
        navegable ? "transition-colors hover:border-brand/50" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div
        className={`text-3xl font-black tabular ${alerta ? "text-alerta" : ""}`}
      >
        {valor}
      </div>
      <div className="mt-1 text-sm text-muted">
        {titulo}
        {navegable && <span className="ml-1 text-brand">→</span>}
      </div>
      {subtitulo && (
        <div className="mt-0.5 text-xs text-muted opacity-70">{subtitulo}</div>
      )}
    </Card>
  );

  return navegable ? <Link href={href}>{cuerpo}</Link> : cuerpo;
}

function NivelBadge({
  label,
  count,
  color,
}: {
  label: string;
  count: number;
  color: string;
}) {
  return (
    <span className="flex items-center gap-1.5 rounded-full border border-subtle bg-surface-2 px-3 py-1.5 text-sm font-semibold">
      <span className={color}>{label}</span>
      <span className="text-muted">{count}</span>
    </span>
  );
}

function Tile({
  titulo,
  valor,
  href,
}: {
  titulo: string;
  valor: number | string;
  href: string;
}) {
  return (
    <Link href={href}>
      <Card className="transition-colors hover:border-brand/50">
        <div className="text-3xl font-black tabular">{valor}</div>
        <div className="mt-1 text-sm text-muted">{titulo}</div>
      </Card>
    </Link>
  );
}
