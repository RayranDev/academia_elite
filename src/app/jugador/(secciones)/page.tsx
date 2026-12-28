import Link from "next/link";
import { after } from "next/server";
import { CalendarClock, Newspaper, LineChart, History, Trophy, TrendingUp } from "lucide-react";
import { juegaDeLocal, marcadorPropio } from "@/lib/eventos/localia";
import { requireAuthContext } from "@/lib/auth/session";
import type { AuthContext } from "@/lib/auth/context";
import { leerHijoActivo } from "@/lib/auth/cookie-hijo-activo";
import { resolverHijoActivo } from "@/services/hijo-activo.service";
import { obtenerHub, type HubDTO } from "@/services/hub-jugador.service";
import { listarSaludPorAutorizar } from "@/services/salud-familia.service";
import { registrarCartaVista } from "@/services/primeros-pasos.service";
import { obtenerMiEsperaDeVinculo } from "@/services/vinculo.service";
import { AvisoAutorizarSalud } from "@/components/jugador/AvisoAutorizarSalud";
import { DomainError } from "@/lib/errors";
import { AbrirHijo } from "@/components/jugador/AbrirHijo";
import { HubHero } from "@/components/jugador/HubHero";
import { ObjetivosList } from "@/components/jugador/ObjetivosList";
import { OnboardingBienvenida } from "@/components/jugador/OnboardingBienvenida";
import { ProximoPartidoTile } from "@/components/jugador/ProximoPartidoTile";
import { EvolutionChart } from "@/components/charts/EvolutionChart";
import { HistoriaCarta } from "@/components/cards/HistoriaCarta";
import { ProximosEventos } from "@/components/calendar/ProximosEventos";
import { FechaLocal } from "@/components/ui/FechaLocal";
import { NoticiasList } from "@/components/jugador/NoticiasList";
import { Card } from "@/components/ui/Card";
import { primerValor, type Parametro } from "@/lib/parametros-url";
import { plural } from "@/lib/plural";

export const metadata = { title: "Inicio" };

/** Aviso de un segundo vínculo sin confirmar: solo el código que escribió la cuenta. */
function AvisoVinculoEnEspera({ codigos }: { codigos: string[] }) {
  return (
    <p className="rounded-lg border border-info/40 bg-info/10 px-4 py-3 text-sm">
      La escuela todavía no confirma tu vínculo con el jugador
      {codigos.length > 0 ? ` de código ${codigos.join(", ")}` : ""}. Hasta entonces
      no verás nada suyo.
    </p>
  );
}

async function cargarHub(pedido?: string) {
  const ctx = await requireAuthContext();
  const [espera, panel] = await Promise.all([
    obtenerMiEsperaDeVinculo(ctx),
    cargarPanel(ctx, pedido),
  ]);
  // Después de responder: medir no puede demorar ni romper la carta.
  if (panel.hub?.estrenaEscuela) after(() => registrarCartaVista(ctx));
  return { espera, ...panel };
}

/** `pedido`: el hijo del que habla el aviso que abrió la familia (`?hijo=`). */
async function cargarPanel(ctx: AuthContext, pedido?: string) {
  try {
    // El hijo se valida contra los de la cuenta: un valor viejo o ajeno cae al primero.
    const activo = await resolverHijoActivo(ctx, await leerHijoActivo());
    const otro = activo?.hijos.find((h) => h.id === pedido && h.id !== activo.activoId);
    if (otro) return { hub: null, porAutorizar: [], otro };
    const [hub, porAutorizar] = await Promise.all([
      obtenerHub(ctx, activo?.activoId),
      listarSaludPorAutorizar(ctx),
    ]);
    return { hub, porAutorizar, otro: null };
  } catch (e) {
    if (e instanceof DomainError) return { hub: null, porAutorizar: [], otro: null };
    throw e;
  }
}

export default async function JugadorHubPage({
  searchParams,
}: {
  searchParams: Promise<{ hijo?: Parametro }>;
}) {
  const { espera, hub, porAutorizar, otro } = await cargarHub(primerValor((await searchParams).hijo));
  if (otro) return <AbrirHijo jugadorId={otro.id} nombre={otro.nombre} />;
  const avisoEspera = espera && <AvisoVinculoEnEspera codigos={espera.codigos} />;
  if (!hub) {
    return (
      <div className="space-y-4">
        {avisoEspera}
        <Card>
          <p className="text-muted">
            Aún no hay un jugador vinculado a tu cuenta o no fue aprobado todavía.
            Cuando el entrenador apruebe la solicitud, aquí verás su carta.
          </p>
        </Card>
      </div>
    );
  }

  const partido = hub.proximos.find((p) => p.tipo === "PARTIDO");
  const agenda = hub.proximos.filter((p) => p.id !== partido?.id);

  return (
    <div className="space-y-6">
      {!hub.foto.tieneFoto && !hub.foto.consentimiento && (
        <OnboardingBienvenida nombre={hub.nombre} />
      )}

      <h1 className="text-3xl font-display italic uppercase">
        Carrera de {hub.nombre}
      </h1>

      {avisoEspera}
      <AvisoAutorizarSalud pendientes={porAutorizar} />

      <div className="grid gap-6 lg:grid-cols-[auto_1fr]">
        {hub.card && (
          <div className="space-y-2">
            {/* `key`: al cambiar de hijo la carta se monta de nuevo, sin heredar
                la exportación ni las imágenes del anterior. */}
            <HubHero key={hub.jugadorId} card={hub.card} />
            {hub.sinEvaluacion && (
              <p className="max-w-72 rounded-lg border border-bronce/40 bg-bronce/10 px-3 py-2 text-center text-xs text-muted">
                <span className="font-semibold text-bronce">Carta inicial</span> ·
                todavía sin evaluación. Tus stats reales nacen tras tu primera
                sesión de pruebas.
              </p>
            )}
          </div>
        )}

        <div className="space-y-6">
          {partido ? (
            <ProximoPartidoTile evento={partido} jugadorId={hub.jugadorId} />
          ) : null}
          <CrecimientoTile
            asistencias={hub.asistenciasCurva}
            proyeccion={hub.proyeccionCurva}
          />
          <ObjetivosList objetivos={hub.objetivos} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <Encabezado icon={CalendarClock} titulo="Agenda" />
          <ProximosEventos eventos={agenda} jugadorId={hub.jugadorId} />
        </Card>

        <Card>
          <Encabezado icon={Newspaper} titulo="Noticias del club" />
          <NoticiasList noticias={hub.noticias} />
        </Card>
      </div>

      {hub.ultimoPartido && (
        <Card className="max-w-sm">
          <Encabezado icon={History} titulo="Último partido" />
          <p className="text-sm text-muted">{hub.ultimoPartido.titulo}</p>
          <p className="mt-1 text-5xl font-display tabular">
            {marcadorPropio(hub.ultimoPartido)}
          </p>
          {hub.ultimoPartido.rival && (
            <p className="text-sm text-muted">
              {juegaDeLocal(hub.ultimoPartido.esLocal) ? "vs" : "@"} {hub.ultimoPartido.rival}
            </p>
          )}
        </Card>
      )}

      {hub.resumenPartidos.partidos > 0 && (
        <Card>
          <Encabezado icon={Trophy} titulo="Resumen de partidos" />
          <dl className="grid grid-cols-3 gap-3 text-center sm:grid-cols-5">
            <ResumenStat label="Partidos" value={hub.resumenPartidos.partidos} />
            <ResumenStat label="Goles" value={hub.resumenPartidos.goles} />
            <ResumenStat label="Asistencias" value={hub.resumenPartidos.asistencias} />
            <ResumenStat label="Amarillas" value={hub.resumenPartidos.amarillas} />
            <ResumenStat label="Rojas" value={hub.resumenPartidos.rojas} />
          </dl>
          {hub.resumenPartidos.ultimos.length > 0 && (
            <ul className="mt-4 space-y-2">
              {hub.resumenPartidos.ultimos.map((p) => (
                <li
                  key={`${p.inicio}-${p.titulo}`}
                  className="flex items-center justify-between gap-3 border-b border-subtle pb-2 text-sm last:border-0"
                >
                  <span>
                    {p.titulo}
                    {p.rival ? <span className="text-muted"> · {p.rival}</span> : null}
                  </span>
                  <span className="shrink-0 text-right text-muted">
                    {p.goles}G · {p.asistencias}A ·{" "}
                    <FechaLocal iso={p.inicio} formato="d MMM yyyy" />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      <Card>
        <Encabezado icon={LineChart} titulo="Evolución" />
        <Link
          href={`/jugador/informe?jugadorId=${hub.jugadorId}`}
          className="mb-3 inline-block py-1 text-sm font-semibold text-brand underline"
        >
          Ver el informe de progreso para imprimir
        </Link>
        <EvolutionChart datos={hub.evolucion} proyeccion={hub.proyeccionOvr} />
      </Card>

      <Card>
        <Encabezado icon={History} titulo="Historia de la carta" />
        <HistoriaCarta historia={hub.historiaCarta} vista="familia" />
      </Card>
    </div>
  );
}

function ResumenStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col-reverse rounded-lg bg-surface-2 py-2">
      <dt className="text-xs uppercase tracking-wide text-muted">{label}</dt>
      <dd className="text-2xl font-bold tabular">{value}</dd>
    </div>
  );
}

/** Mensaje motivacional: cómo el esfuerzo reciente hace crecer la carta (MEN). */
function CrecimientoTile({
  asistencias,
  proyeccion,
}: {
  asistencias: HubDTO["asistenciasCurva"];
  proyeccion: HubDTO["proyeccionCurva"];
}) {
  return (
    <Card className="border-pitch/40">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <TrendingUp className="h-5 w-5 text-pitch" aria-hidden />
        Tu carta crece con tu esfuerzo
      </h2>
      <p className="mt-2 text-sm text-muted">
        Últimos 30 días:{" "}
        <span className="font-bold text-foreground">{asistencias.entrenos}</span>{" "}
        {plural(asistencias.entrenos, "entrenamiento", "entrenamientos")} y{" "}
        <span className="font-bold text-foreground">{asistencias.partidos}</span>{" "}
        {plural(asistencias.partidos, "partido", "partidos")}.
      </p>
      <p className="mt-1 text-sm">
        Llevas{" "}
        <span className="font-bold text-pitch">+{proyeccion.bonusActual}</span> de
        MEN ganados por asistir{" "}
        <span className="text-muted">(tope +{proyeccion.tope}, ya incluido en tu carta)</span>.
      </p>
      {proyeccion.frenadoPorAusencias ? (
        <p className="mt-2 text-sm text-alerta">
          Tus faltas están frenando tu crecimiento. Vuelve a entrenar y lo
          recuperas enseguida.
        </p>
      ) : (
        <p className="mt-2 text-sm text-muted">
          Cada entrenamiento suma +{proyeccion.gananciaProximoEntreno} y cada
          partido +{proyeccion.gananciaProximoPartido} a tu MEN. ¡No faltes y
          tu carta sigue subiendo sin esperar a la próxima medición!
        </p>
      )}
    </Card>
  );
}

function Encabezado({
  icon: Icon,
  titulo,
}: {
  icon: typeof CalendarClock;
  titulo: string;
}) {
  return (
    <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">
      <Icon className="h-5 w-5 text-brand" aria-hidden />
      {titulo}
    </h2>
  );
}
