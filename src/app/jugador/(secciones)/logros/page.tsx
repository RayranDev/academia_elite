import { requireAuthContext } from "@/lib/auth/session";
import { leerHijoActivo } from "@/lib/auth/cookie-hijo-activo";
import { resolverHijoActivo } from "@/services/hijo-activo.service";
import { obtenerHub, type HubDTO } from "@/services/hub-jugador.service";
import { DomainError } from "@/lib/errors";
import { LogrosVitrina } from "@/components/jugador/LogrosVitrina";
import { Card } from "@/components/ui/Card";

export const metadata = { title: "Logros" };

async function cargarHub(): Promise<HubDTO | null> {
  const ctx = await requireAuthContext();
  try {
    const activo = await resolverHijoActivo(ctx, await leerHijoActivo());
    return await obtenerHub(ctx, activo?.activoId);
  } catch (e) {
    if (e instanceof DomainError) return null;
    throw e;
  }
}

export default async function LogrosPage() {
  const hub = await cargarHub();
  if (!hub) {
    return (
      <Card>
        <p className="text-muted">Aún no hay un jugador vinculado a tu cuenta.</p>
      </Card>
    );
  }
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-display italic uppercase">Logros</h1>
      <LogrosVitrina
        insignias={hub.insignias}
        bonus={hub.bonus}
        bonusUltima={hub.bonusUltima}
      />
    </div>
  );
}
