import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAuthContext } from "@/lib/auth/session";
import { DomainError } from "@/lib/errors";
import { obtenerEscuelaAdmin } from "@/services/escuela.service";
import { listarJugadoresGestion } from "@/services/gestion-jugadores.service";
import { listarCategoriasAdmin } from "@/services/categoria.service";
import { EscuelaEditarForm } from "@/components/gestion/EscuelaEditarForm";
import { JugadoresGestion } from "@/components/gestion/JugadoresGestion";
import { ImportarJugadoresDialog } from "@/components/gestion/ImportarJugadoresDialog";
import { AltaJugadorDialog } from "@/components/jugadores/AltaJugadorDialog";
import { ImportarEvaluacionesDialog } from "@/components/dt/ImportarEvaluacionesDialog";
import { EntrarSoporteDialog } from "@/components/admin/EntrarSoporteDialog";
import { Card } from "@/components/ui/Card";
import { FILTROS_EVALUACION } from "@/lib/evaluacion";
import {
  enteroPositivo,
  opcionValida,
  primerValor,
  type Parametro,
} from "@/lib/parametros-url";

export const metadata = { title: "Ficha de escuela" };
// La carga por Excel corre desde esta pantalla: hasta 500 filas.
export const maxDuration = 60;

export default async function EscuelaDetalleAdminPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    page?: Parametro;
    q?: Parametro;
    categoriaId?: Parametro;
    estado?: Parametro;
    bloqueado?: Parametro;
    evaluacion?: Parametro;
  }>;
}) {
  const { id } = await params;
  const { page: pageStr, q, categoriaId, estado, bloqueado, evaluacion } = await searchParams;
  const page = enteroPositivo(pageStr);
  const ctx = await requireAuthContext();
  // El detalle de un tenant (roster de menores) solo se ve con una sesión de
  // soporte activa para esta escuela. La ficha institucional sí es accesible
  // (es gobierno de plataforma) para poder iniciar el soporte desde acá.
  const enSoporte = ctx.soporte?.escuelaId === id;

  let datos;
  try {
    const [escuela, categorias] = await Promise.all([
      obtenerEscuelaAdmin(ctx, id),
      enSoporte ? listarCategoriasAdmin(ctx, id) : [],
    ]);
    const jugadores = enSoporte
      ? await listarJugadoresGestion(ctx, {
          escuelaId: id,
          pagina: page,
          limit: 20,
          search: primerValor(q),
          categoriaId: primerValor(categoriaId),
          estado: primerValor(estado),
          bloqueado: primerValor(bloqueado) === "1",
          evaluacion: opcionValida(evaluacion, FILTROS_EVALUACION),
        })
      : { registros: [], total: 0, pagina: 1, limit: 20, totalPaginas: 0 };
    datos = { escuela, jugadores, categorias };
  } catch (e) {
    if (e instanceof DomainError) notFound();
    throw e;
  }

  return (
    <div className="space-y-4">
      <Link href="/admin/escuelas" className="text-sm text-muted hover:text-foreground">
        ← Volver a escuelas
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-3xl font-display italic uppercase">
            {datos.escuela.nombre}
          </h1>
          {datos.escuela.codigoRef && (
            <p className="text-xs text-muted">
              Código de escuela (para registro de familias):{" "}
              <span className="select-all font-mono text-foreground/80">
                {datos.escuela.codigoRef}
              </span>
            </p>
          )}
        </div>
        <EntrarSoporteDialog escuelaId={id} escuelaNombre={datos.escuela.nombre} />
      </div>
      <EscuelaEditarForm escuela={datos.escuela} />
      {enSoporte ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <h2 className="text-xl font-bold">Jugadores</h2>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`/api/jugadores-export?escuelaId=${id}`}
                className="inline-flex items-center gap-1 rounded-lg border border-subtle bg-surface-2 px-3 py-2 text-sm font-semibold hover:border-brand"
              >
                Descargar jugadores
              </a>
              <ImportarEvaluacionesDialog escuelaId={id} />
              <ImportarJugadoresDialog escuelaId={id} />
              <AltaJugadorDialog
                categorias={datos.categorias.map((c) => ({ id: c.id, nombre: c.nombre }))}
                alcance="ESCUELA"
              />
            </div>
          </div>
          <JugadoresGestion
            res={datos.jugadores}
            categorias={datos.categorias.map((c) => ({ id: c.id, nombre: c.nombre }))}
            esSuperAdmin
          />
        </>
      ) : (
        <Card>
          <h2 className="text-xl font-bold">Jugadores</h2>
          <p className="mt-2 text-sm text-muted">
            Para ver y gestionar los jugadores de esta escuela, abre una{" "}
            <b>sesión de soporte</b> con el botón de arriba. El acceso a los datos
            de la escuela queda auditado.
          </p>
        </Card>
      )}
    </div>
  );
}
