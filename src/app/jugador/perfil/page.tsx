import { requireAuthContext } from "@/lib/auth/session";
import { obtenerHub, type HubDTO } from "@/services/hub-jugador.service";
import { obtenerMiCuenta, type MiCuentaDTO } from "@/services/cuenta.service";
import { DomainError } from "@/lib/errors";
import { FotoConsentimiento } from "@/components/jugador/FotoConsentimiento";
import { AvatarEditor } from "@/components/avatar/AvatarEditor";
import { Card } from "@/components/ui/Card";

async function cargarPerfil(): Promise<{
  hub: HubDTO;
  cuenta: MiCuentaDTO;
} | null> {
  const ctx = await requireAuthContext();
  try {
    const [hub, cuenta] = await Promise.all([
      obtenerHub(ctx),
      obtenerMiCuenta(ctx),
    ]);
    return { hub, cuenta };
  } catch (e) {
    if (e instanceof DomainError) return null;
    throw e;
  }
}

export default async function PerfilPage() {
  const perfil = await cargarPerfil();
  if (!perfil) {
    return (
      <Card>
        <p className="text-muted">Aún no hay un jugador vinculado a tu cuenta.</p>
      </Card>
    );
  }
  const { hub, cuenta } = perfil;
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-display italic uppercase">Perfil</h1>
      <p className="text-sm text-muted">
        {hub.nombre} {hub.apellido} · {hub.categoriaNombre} · {hub.posicion}
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        <FotoConsentimiento
          jugadorId={hub.jugadorId}
          tieneFoto={hub.foto.tieneFoto}
          consentimiento={hub.foto.consentimiento}
          correo={cuenta.email}
          correoVerificado={cuenta.emailVerificado}
          avatarConfig={hub.avatarConfig}
          seed={`${hub.nombre} ${hub.apellido}`}
          genero={hub.genero}
        />
        <AvatarEditor
          jugadorId={hub.jugadorId}
          inicial={hub.avatarConfig}
          seed={`${hub.nombre} ${hub.apellido}`}
          genero={hub.genero}
        />
      </div>
    </div>
  );
}
