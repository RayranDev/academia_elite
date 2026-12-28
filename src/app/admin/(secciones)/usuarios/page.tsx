import { requireAuthContext } from "@/lib/auth/session";
import { listarUsuariosAdmin, listarEscuelasParaSelector } from "@/services/admin-usuarios.service";
import { UsuariosGestion } from "@/components/gestion/UsuariosGestion";
import {
  enteroPositivo,
  opcionValida,
  primerValor,
  TAMANOS_PAGINA,
  type Parametro,
} from "@/lib/parametros-url";
import { ROLES } from "@/types";

export const metadata = { title: "Usuarios" };

interface PageProps {
  searchParams: Promise<{
    page?: Parametro;
    limit?: Parametro;
    q?: Parametro;
    rol?: Parametro;
    escuelaId?: Parametro;
  }>;
}

export default async function UsuariosAdminPage({ searchParams }: PageProps) {
  const ctx = await requireAuthContext();
  const params = await searchParams;

  const page = enteroPositivo(params.page);
  const limit = Number(opcionValida(params.limit, TAMANOS_PAGINA) ?? TAMANOS_PAGINA[0]);

  const [res, escuelas] = await Promise.all([
    listarUsuariosAdmin(ctx, {
      rol: opcionValida(params.rol, ROLES),
      escuelaId: primerValor(params.escuelaId),
      busqueda: primerValor(params.q),
      pagina: page,
      limit,
    }),
    listarEscuelasParaSelector(ctx),
  ]);

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-display italic uppercase">Usuarios</h1>
      <p className="text-sm text-muted">
        Gestión global de cuentas: edición, activación y reinicio de contraseñas.
        Todas las acciones quedan auditadas.
      </p>
      <UsuariosGestion
        usuarios={res.registros}
        escuelas={escuelas}
        page={res.pagina}
        totalPages={res.totalPaginas}
        totalItems={res.total}
        limit={limit}
      />
    </div>
  );
}
