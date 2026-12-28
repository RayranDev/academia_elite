import { requireAuthContext } from "@/lib/auth/session";
import { listarCodigosEscuela } from "@/services/codigo.service";
import { listarCategoriasEscuela } from "@/services/categoria.service";
import { DesactivarCodigoButton } from "@/components/escuela/DesactivarCodigoButton";
import { CrearCodigoDialog } from "@/components/escuela/CrearCodigoDialog";
import { EnviarCodigoForm } from "@/components/escuela/EnviarCodigoForm";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { FechaLocal } from "@/components/ui/FechaLocal";

export const metadata = { title: "Códigos de invitación" };

export default async function CodigosPage() {
  const ctx = await requireAuthContext();
  const [codigos, categorias] = await Promise.all([
    listarCodigosEscuela(ctx),
    listarCategoriasEscuela(ctx),
  ]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-display italic uppercase">
          Códigos de invitación
        </h1>
        <CrearCodigoDialog
          categorias={categorias.map((c) => ({ id: c.id, nombre: c.nombre }))}
        />
      </div>

      <p className="text-sm text-muted">
        Las familias usan estos códigos para auto-registrarse en una categoría.
        El alta queda pendiente hasta que el DT la apruebe.
      </p>

      {codigos.length === 0 ? (
        <Card>
          <p className="text-muted">Aún no hay códigos generados.</p>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {codigos.map((c) => (
            <Card key={c.id}>
              <div className="flex items-center justify-between">
                <p className="font-mono text-xl font-black tracking-widest">
                  {c.codigo}
                </p>
                {c.vigente ? (
                  <Badge tono="pitch">Vigente</Badge>
                ) : (
                  <Badge tono="alerta">Inactivo</Badge>
                )}
              </div>
              <p className="mt-2 text-xs text-muted">{c.categoriaNombre}</p>
              <p className="text-xs text-muted">
                Usos {c.usos}/{c.usosMaximos} · Expira{" "}
                {/* Instante (momento de creación + N días), no un día de almanaque. */}
                <FechaLocal iso={c.expiraEn} formato="d MMM yyyy" />
              </p>
              {c.vigente && <EnviarCodigoForm codigoId={c.id} />}
              {c.activo && (
                <DesactivarCodigoButton codigoId={c.id} codigo={c.codigo} />
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
