import { requireAuthContext } from "@/lib/auth/session";
import { leerHijoActivo } from "@/lib/auth/cookie-hijo-activo";
import { resolverHijoActivo } from "@/services/hijo-activo.service";
import { obtenerHub, type HubDTO } from "@/services/hub-jugador.service";
import { obtenerMiCuenta, type MiCuentaDTO } from "@/services/cuenta.service";
import { DomainError } from "@/lib/errors";
import { FotoConsentimiento } from "@/components/jugador/FotoConsentimiento";
import { AvatarEditor } from "@/components/avatar/AvatarEditor";
import { Card } from "@/components/ui/Card";
import { ViendoA } from "@/components/jugador/ViendoA";
import { SaludHijo } from "@/components/jugador/SaludHijo";
import { AvisoAutorizarSalud } from "@/components/jugador/AvisoAutorizarSalud";
import {
  obtenerSaludDeMisJugadores,
  type SaludFamiliaDTO,
} from "@/services/salud-familia.service";

export const metadata = { title: "Perfil" };

async function cargarPerfil(): Promise<{
  hub: HubDTO;
  cuenta: MiCuentaDTO;
  salud: SaludFamiliaDTO[];
} | null> {
  const ctx = await requireAuthContext();
  try {
    const activo = await resolverHijoActivo(ctx, await leerHijoActivo());
    const [hub, cuenta, salud] = await Promise.all([
      obtenerHub(ctx, activo?.activoId),
      obtenerMiCuenta(ctx),
      obtenerSaludDeMisJugadores(ctx),
    ]);
    return { hub, cuenta, salud };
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
  const { hub, cuenta, salud } = perfil;
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-display italic uppercase">Perfil</h1>
      <ViendoA nombre={`${hub.nombre} ${hub.apellido}`} hay={salud.length > 1} />
      <p className="text-sm text-muted">
        {hub.nombre} {hub.apellido} · {hub.categoriaNombre} · {hub.posicion}
      </p>
      <AvisoAutorizarSalud
        pendientes={salud
          .filter((s) => !s.decididaPorFamiliaEn)
          .map((s) => ({ jugadorId: s.jugadorId, nombre: s.nombre }))}
      />
      {salud.length > 1 && (
        <h2 className="text-sm font-bold uppercase tracking-wide text-muted">
          Foto y avatar de {hub.nombre}
        </h2>
      )}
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
      {/* Una por hijo: con dos en la escuela, se ven los dos, cada una con su nombre. */}
      {salud.length > 1 && (
        <h2 className="text-sm font-bold uppercase tracking-wide text-muted">
          Salud y físico de cada hijo
        </h2>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {salud.map((s) => (
          <SaludHijo key={s.jugadorId} salud={s} conNombre={salud.length > 1} />
        ))}
      </div>
    </div>
  );
}
