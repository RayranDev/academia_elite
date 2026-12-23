import { requireAuthContext } from "@/lib/auth/session";
import { listarUsuariosAdmin, listarEscuelasParaSelector } from "@/services/admin-usuarios.service";
import { UsuariosGestion } from "@/components/gestion/UsuariosGestion";
import { enteroPositivo, opcionValida, TAMANOS_PAGINA } from "@/lib/parametros-url";

interface PageProps {
  searchParams: Promise<{
    page?: string;
    limit?: string;
    q?: string;
    rol?: string;
    escuelaId?: string;
  }>;
}

export default async function UsuariosAdminPage({ searchParams }: PageProps) {
  const ctx = await requireAuthContext();
  const params = await searchParams;

  const q = params.q || "";
  const rol = params.rol || "";
  const escuelaId = params.escuelaId || "";
  const page = enteroPositivo(params.page);
  const limit = Number(opcionValida(params.limit, TAMANOS_PAGINA) ?? "10");

  const [res, escuelas] = await Promise.all([
    listarUsuariosAdmin(ctx, {
      rol: rol || undefined,
      escuelaId: escuelaId || undefined,
      search: q || undefined,
      page,
      limit,
    }),
    listarEscuelasParaSelector(ctx),
  ]);

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-display italic uppercase">Usuarios</h1>
      <p className="text-sm text-muted">
        Gestión global de cuentas: edición, activación y reset de contraseñas.
        Todas las acciones quedan auditadas.
      </p>
      <UsuariosGestion
        usuarios={res.items}
        escuelas={escuelas}
        page={res.page}
        totalPages={res.totalPages}
        totalItems={res.total}
        limit={limit}
      />
    </div>
  );
}
