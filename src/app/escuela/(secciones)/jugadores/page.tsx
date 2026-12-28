import { requireAuthContext } from "@/lib/auth/session";
import { listarJugadoresGestion } from "@/services/gestion-jugadores.service";
import { listarCategoriasEscuela } from "@/services/categoria.service";
import { JugadoresGestion } from "@/components/gestion/JugadoresGestion";
import { ImportarJugadoresDialog } from "@/components/gestion/ImportarJugadoresDialog";
import { AltaJugadorDialog } from "@/components/jugadores/AltaJugadorDialog";
import { VinculosPorConfirmar } from "@/components/gestion/VinculosPorConfirmar";
import { listarVinculosPorConfirmar } from "@/services/vinculo.service";
import { FILTROS_EVALUACION } from "@/lib/evaluacion";
import {
  enteroPositivo,
  opcionValida,
  primerValor,
  type Parametro,
} from "@/lib/parametros-url";

export const metadata = { title: "Jugadores" };
// La carga por Excel corre desde esta pantalla: hasta 500 filas.
export const maxDuration = 60;

export default async function JugadoresEscuelaPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: Parametro;
    q?: Parametro;
    categoriaId?: Parametro;
    estado?: Parametro;
    jugadorId?: Parametro;
    bloqueado?: Parametro;
    evaluacion?: Parametro;
  }>;
}) {
  const ctx = await requireAuthContext();
  const { page: pageStr, q, categoriaId, estado, jugadorId, bloqueado, evaluacion } =
    await searchParams;
  const page = enteroPositivo(pageStr);

  const [res, categorias, vinculos] = await Promise.all([
    listarJugadoresGestion(ctx, {
      pagina: page,
      limit: 20,
      search: primerValor(q),
      categoriaId: primerValor(categoriaId),
      estado: primerValor(estado),
      id: primerValor(jugadorId),
      bloqueado: primerValor(bloqueado) === "1",
      evaluacion: opcionValida(evaluacion, FILTROS_EVALUACION),
    }),
    listarCategoriasEscuela(ctx),
    listarVinculosPorConfirmar(ctx),
  ]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-display italic uppercase">Jugadores</h1>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/jugadores-export"
            className="inline-flex items-center gap-1 rounded-lg border border-subtle bg-surface-2 px-3 py-2 text-sm font-semibold hover:border-brand"
          >
            Descargar jugadores
          </a>
          <a
            href="/api/evaluaciones-export"
            className="inline-flex items-center gap-1 rounded-lg border border-subtle bg-surface-2 px-3 py-2 text-sm font-semibold hover:border-brand"
          >
            Descargar evaluaciones
          </a>
          {/* Nómina de contactos: acudiente, parentesco, teléfono, email. */}
          <a
            href="/api/contactos-export"
            className="inline-flex items-center gap-1 rounded-lg border border-subtle bg-surface-2 px-3 py-2 text-sm font-semibold hover:border-brand"
          >
            Descargar contactos
          </a>
          <ImportarJugadoresDialog />
          <AltaJugadorDialog
            categorias={categorias.map((c) => ({ id: c.id, nombre: c.nombre }))}
            alcance="ESCUELA"
          />
        </div>
      </div>
      <p className="text-sm text-muted">
        Edita datos, inactiva/reactiva, bloquea el acceso de la familia y
        reinicia contraseñas. Todas las acciones quedan auditadas.
      </p>
      <VinculosPorConfirmar pendientes={vinculos} />
      <JugadoresGestion
        res={res}
        categorias={categorias.map((c) => ({ id: c.id, nombre: c.nombre }))}
        esSuperAdmin={false}
      />
    </div>
  );
}
