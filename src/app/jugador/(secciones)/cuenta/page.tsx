import { requireAuthContext } from "@/lib/auth/session";
import { obtenerMiCuenta, obtenerMisJugadores } from "@/services/cuenta.service";
import { DatosCuentaForm } from "@/components/cuenta/DatosCuentaForm";
import { MisJugadoresForm } from "@/components/cuenta/MisJugadoresForm";
import { CambiarPasswordForm } from "@/components/cuenta/CambiarPasswordForm";
import { SumarOtroHijo } from "@/components/cuenta/SumarOtroHijo";
import { estadoParaSumarHijo } from "@/services/vinculo.service";

export const metadata = { title: "Mi cuenta" };

export default async function CuentaPage() {
  const ctx = await requireAuthContext();
  const [cuenta, jugadores, sumar] = await Promise.all([
    obtenerMiCuenta(ctx),
    obtenerMisJugadores(ctx),
    // Esta pantalla siempre tiene que cargar: es donde se cambia la clave. Si lo de
    // sumar otro hijo falla, simplemente no se ofrece.
    estadoParaSumarHijo(ctx).catch(() => null),
  ]);
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-display italic uppercase">Mi cuenta</h1>
      <DatosCuentaForm
        nombre={cuenta.nombre}
        email={cuenta.email}
        telefono={cuenta.telefono}
        emailVerificado={cuenta.emailVerificado}
        puedeCambiarEmail={cuenta.puedeCambiarEmail}
        tipoDocumento={cuenta.tipoDocumento}
        numeroDocumento={cuenta.numeroDocumento}
        direccion={cuenta.direccion}
      />
      <MisJugadoresForm jugadores={jugadores} />
      {sumar?.esAcudiente && <SumarOtroHijo estado={sumar} />}
      <CambiarPasswordForm />
    </div>
  );
}
