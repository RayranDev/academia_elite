import Link from "next/link";
import { FlaskConical } from "lucide-react";
import { requireAuthContext } from "@/lib/auth/session";
import { listarParametros } from "@/services/parametro.service";
import {
  listarMetricasEscuelaAdmin,
  listarMetricasCurvaEscuelaAdmin,
} from "@/services/parametro-escuela.service";
import { listarRangosCategoriasAdmin } from "@/services/categoria-rango.service";
import { listarEscuelas } from "@/services/escuela.service";
import { Card } from "@/components/ui/Card";
import { ParametroCampo } from "@/components/admin/ParametroCampo";
import { MetricaCampoAdmin } from "@/components/admin/MetricaCampoAdmin";
import { CategoriasRangosAdminPanel } from "@/components/admin/CategoriasRangosAdminPanel";
import { SelectorEscuelaParametros } from "@/components/admin/SelectorEscuelaParametros";
import { EntrarSoporteDialog } from "@/components/admin/EntrarSoporteDialog";
import { CURVA } from "@/lib/curva";
import { PARAMETROS_DEFECTO } from "@/lib/parametros";
import {
  PRUEBAS_FISICAS,
  claveRango,
  ETIQUETA_PRUEBA,
  RANGOS_POR_GRUPO,
  CLAVE_UMBRAL,
  UMBRALES_DEFECTO,
  type GrupoEdad,
  type PruebaFisica,
} from "@/lib/stats-engine";

export const metadata = { title: "Parámetros" };

const UMBRALES_UI: { clave: string; etiqueta: string; ayuda: string }[] = [
  { clave: CLAVE_UMBRAL.plata, etiqueta: "Plata", ayuda: `OVR mínimo para Plata (def. ${UMBRALES_DEFECTO.plata}).` },
  { clave: CLAVE_UMBRAL.oro, etiqueta: "Oro", ayuda: `OVR mínimo para Oro (def. ${UMBRALES_DEFECTO.oro}).` },
  { clave: CLAVE_UMBRAL.heroe, etiqueta: "Héroe", ayuda: `OVR mínimo para Héroe (def. ${UMBRALES_DEFECTO.heroe}).` },
];

/** Curva de desarrollo: solo estas 5 de las 10 constantes son overrideables por escuela. */
const CURVA_UI: { clave: string; etiqueta: string; ayuda: string }[] = [
  {
    clave: "CURVA_GANANCIA_ENTRENO",
    etiqueta: "Puntos por entrenamiento asistido",
    ayuda: `Cuánto sube el MEN por cada entrenamiento asistido (def. ${CURVA.GANANCIA_ENTRENO}).`,
  },
  {
    clave: "CURVA_GANANCIA_PARTIDO",
    etiqueta: "Puntos por partido jugado",
    ayuda: `Cuánto sube el MEN por cada partido asistido (def. ${CURVA.GANANCIA_PARTIDO}).`,
  },
  {
    clave: "CURVA_TOPE_MEN_BONUS",
    etiqueta: "Tope de bonus por asistencia",
    ayuda: `Máximo de MEN que puede sumar la asistencia (def. ${CURVA.TOPE_MEN_BONUS}).`,
  },
  {
    clave: "CURVA_TOPE_RENDIMIENTO_BONUS",
    etiqueta: "Tope de bonus por rendimiento en cancha",
    ayuda: `Máximo de MEN que puede sumar el rendimiento en cancha (def. ${CURVA.TOPE_RENDIMIENTO_BONUS}).`,
  },
  {
    clave: "CURVA_UMBRAL_AUSENCIAS",
    etiqueta: "Faltas antes de penalizar",
    ayuda: `Ausencias permitidas antes de empezar a penalizar el MEN (def. ${CURVA.UMBRAL_AUSENCIAS}).`,
  },
];

/** Etiqueta legible por clave, para la vista de override por escuela (solo trae `clave`). */
const ETIQUETA_CURVA: Record<string, string> = Object.fromEntries(
  CURVA_UI.map((c) => [c.clave, c.etiqueta]),
);

const GRUPOS: GrupoEdad[] = ["SUB8", "SUB10", "SUB12", "SUB14", "SUB16"];

export default async function ParametrosPage({
  searchParams,
}: {
  searchParams: Promise<{ escuela?: string }>;
}) {
  const ctx = await requireAuthContext();
  const { escuela } = await searchParams;
  const escuelas = await listarEscuelas(ctx);
  // Solo entramos en modo escuela si el id es válido; si no, caemos a global.
  const escuelaSel = escuela ? escuelas.find((e) => e.id === escuela) ?? null : null;
  // Ver/editar los parámetros de UNA escuela puntual es acceso a datos de ese
  // tenant (M9, mismo criterio que la plantilla del simulador): exige sesión de
  // soporte activa para esa escuela, si no `assertTenant` lanza ForbiddenError.
  const enSoporte = escuelaSel ? ctx.soporte?.escuelaId === escuelaSel.id : false;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-display italic uppercase">
          Parámetros de evaluación
        </h1>
        <Link
          href="/admin/simulador"
          className="flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline"
        >
          <FlaskConical className="h-4 w-4" aria-hidden />
          Probar en el simulador →
        </Link>
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-sm font-semibold">Editar para:</label>
          <SelectorEscuelaParametros
            escuelas={escuelas.map((e) => ({ id: e.id, nombre: e.nombre }))}
            actual={escuelaSel?.id ?? "GLOBAL"}
          />
          <p className="text-xs text-muted">
            {escuelaSel
              ? `Cambias solo los valores de "${escuelaSel.nombre}". Las demás escuelas no se ven afectadas.`
              : "Cambias los valores predeterminados (los heredan las escuelas sin ajuste propio)."}
          </p>
        </div>
      </Card>

      <p className="max-w-2xl text-sm text-muted">
        Estos valores definen cómo las marcas físicas se convierten en stats de
        carta. Cada cambio queda auditado y solo afecta a evaluaciones futuras
        (el histórico es inmutable).
      </p>

      {escuelaSel ? (
        enSoporte ? (
          <ParametrosEscuela ctx={ctx} escuelaId={escuelaSel.id} />
        ) : (
          <Card>
            <h2 className="text-xl font-bold">Sesión de soporte requerida</h2>
            <p className="mt-2 text-sm text-muted">
              Para ver y editar los parámetros propios de &quot;{escuelaSel.nombre}&quot;
              abre primero una <b>sesión de soporte</b> sobre esta escuela. El
              acceso queda auditado.
            </p>
            <div className="mt-3">
              <EntrarSoporteDialog
                escuelaId={escuelaSel.id}
                escuelaNombre={escuelaSel.nombre}
              />
            </div>
          </Card>
        )
      ) : (
        <ParametrosGlobales ctx={ctx} />
      )}

      <p className="text-xs text-muted">
        Las ponderaciones por posición (cuánto pesa cada stat en el OVR de un
        POR/DEF/MED/DEL) son parte de la fórmula v1.1 y no se editan aquí.
      </p>
    </div>
  );
}

/** Modo global: edita ParametroFormula (incluye PESO_MEN_EN_OVR). */
async function ParametrosGlobales({ ctx }: { ctx: Awaited<ReturnType<typeof requireAuthContext>> }) {
  const parametros = await listarParametros(ctx);
  // Lo que no está guardado se muestra igual, con el valor que rige por defecto.
  const vigentes: Record<string, number> = {
    ...PARAMETROS_DEFECTO,
    ...Object.fromEntries(parametros.map((p) => [p.clave, p.valor])),
  };
  const campo = (clave: string, etiqueta: string) => (
    <ParametroCampo clave={clave} valor={vigentes[clave]} etiqueta={etiqueta} />
  );

  return (
    <>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold">Peso de la mentalidad (MEN) en el OVR</h2>
            <p className="text-xs text-muted">
              0.10 = la mentalidad aporta el 10% del OVR. El 90% restante son
              los stats ponderados por posición. Es global: mantiene el OVR
              comparable entre escuelas.
            </p>
          </div>
          {campo("PESO_MEN_EN_OVR", "Peso de la mentalidad en el OVR")}
        </div>
      </Card>

      <Card>
        <h2 className="mb-1 font-bold">Umbrales de nivel</h2>
        <p className="mb-3 text-xs text-muted">
          OVR a partir del cual la carta sube de nivel. Subir a Plata debería ser
          más fácil que llegar a Héroe. Deben cumplir Plata &lt; Oro &lt; Héroe.
        </p>
        <div className="space-y-3">
          {UMBRALES_UI.map((u) => (
            <div
              key={u.clave}
              className="flex flex-wrap items-center justify-between gap-3 border-t border-subtle pt-3 first:border-t-0 first:pt-0"
            >
              <div className="min-w-48">
                <p className="text-sm font-semibold">{u.etiqueta}</p>
                <p className="text-xs text-muted">{u.ayuda}</p>
              </div>
              {campo(u.clave, `OVR mínimo para ${u.etiqueta}`)}
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <h2 className="mb-1 font-bold">Curva de desarrollo</h2>
        <p className="mb-3 text-xs text-muted">
          Cómo la asistencia a entrenos/partidos y el rendimiento en cancha
          hacen crecer el MEN de un jugador entre evaluaciones.
        </p>
        <div className="space-y-3">
          {CURVA_UI.map((c) => (
            <div
              key={c.clave}
              className="flex flex-wrap items-center justify-between gap-3 border-t border-subtle pt-3 first:border-t-0 first:pt-0"
            >
              <div className="min-w-48">
                <p className="text-sm font-semibold">{c.etiqueta}</p>
                <p className="text-xs text-muted">{c.ayuda}</p>
              </div>
              {campo(c.clave, c.etiqueta)}
            </div>
          ))}
        </div>
      </Card>

      {GRUPOS.map((grupo) => (
        <Card key={grupo}>
          <h2 className="mb-1 font-bold">{grupo.replace("SUB", "Sub-")}</h2>
          <p className="mb-3 text-xs text-muted">
            Para cada prueba se define la peor y la mejor marca esperada a esta
            edad: la peor normaliza a 40 y la mejor a 99.
          </p>
          <div className="space-y-3">
            {PRUEBAS_FISICAS.map((prueba: PruebaFisica) => {
              const inverso = RANGOS_POR_GRUPO[grupo][prueba].inverso;
              const nombre = `${ETIQUETA_PRUEBA[prueba]}, ${grupo.replace("SUB", "Sub-")}`;
              return (
                <div
                  key={prueba}
                  className="flex flex-wrap items-center justify-between gap-3 border-t border-subtle pt-3 first:border-t-0 first:pt-0"
                >
                  <div className="min-w-48">
                    <p className="text-sm font-semibold">{ETIQUETA_PRUEBA[prueba]}</p>
                    <p className="text-xs text-muted">
                      {inverso
                        ? "Menos es mejor: el mínimo es la MEJOR marca y el máximo la peor."
                        : "Más es mejor: el mínimo es la peor marca y el máximo la MEJOR."}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-4">
                    <div>
                      <p className="mb-0.5 text-[11px] text-muted">Mínimo</p>
                      {campo(claveRango(prueba, grupo, "MIN"), `${nombre}, mínimo`)}
                    </div>
                    <div>
                      <p className="mb-0.5 text-[11px] text-muted">Máximo</p>
                      {campo(claveRango(prueba, grupo, "MAX"), `${nombre}, máximo`)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      ))}
    </>
  );
}

/** Modo escuela: edita overrides ParametroEscuela (RANGO_* y UMBRAL_*). */
async function ParametrosEscuela({
  ctx,
  escuelaId,
}: {
  ctx: Awaited<ReturnType<typeof requireAuthContext>>;
  escuelaId: string;
}) {
  const [{ umbrales }, curva, rangosCategorias] = await Promise.all([
    listarMetricasEscuelaAdmin(ctx, escuelaId),
    listarMetricasCurvaEscuelaAdmin(ctx, escuelaId),
    listarRangosCategoriasAdmin(ctx, escuelaId),
  ]);

  return (
    <>
      <Card>
        <p className="text-xs text-muted">
          El peso de MEN en el OVR no se ajusta por escuela: es global para que el
          OVR siga siendo comparable entre escuelas.
        </p>
      </Card>

      <Card>
        <h2 className="mb-1 font-bold">Umbrales de nivel</h2>
        <p className="mb-3 text-xs text-muted">
          OVR a partir del cual la carta sube de nivel (Plata &lt; Oro &lt; Héroe).
          Lo que no ajustes usa el valor global.
        </p>
        <div className="space-y-3">
          {umbrales.map((u) => (
            <div
              key={u.clave}
              className="flex flex-wrap items-center justify-between gap-3 border-t border-subtle pt-3 first:border-t-0 first:pt-0"
            >
              <p className="text-sm font-semibold">{u.etiqueta}</p>
              <MetricaCampoAdmin escuelaId={escuelaId} clave={u.clave} fila={u.fila} etiqueta={`OVR mínimo para ${u.etiqueta}`} />
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <h2 className="mb-1 font-bold">Curva de desarrollo</h2>
        <p className="mb-3 text-xs text-muted">
          Cómo la asistencia y el rendimiento en cancha hacen crecer el MEN de
          esta escuela. Lo que no ajustes usa el valor global.
        </p>
        <div className="space-y-3">
          {curva.map((fila) => (
            <div
              key={fila.clave}
              className="flex flex-wrap items-center justify-between gap-3 border-t border-subtle pt-3 first:border-t-0 first:pt-0"
            >
              <p className="text-sm font-semibold">{ETIQUETA_CURVA[fila.clave] ?? fila.clave}</p>
              <MetricaCampoAdmin escuelaId={escuelaId} clave={fila.clave} fila={fila} etiqueta={ETIQUETA_CURVA[fila.clave] ?? fila.clave} />
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <h2 className="mb-1 font-bold">Rangos físicos por categoría</h2>
        <p className="mb-3 text-xs text-muted">
          Peor y mejor marca esperada por CATEGORÍA (ya no por franja etaria
          fija): la peor normaliza a 40 y la mejor a 99. Cada categoría se
          sembró con el grupo de edad más cercano al crearla.
        </p>
        <CategoriasRangosAdminPanel escuelaId={escuelaId} rangos={rangosCategorias} />
      </Card>
    </>
  );
}
