import type { AuthContext } from "@/lib/auth/context";
import { requireEscuela, requirePermiso, requireRole } from "@/lib/auth/guards";
import { DIA_MS } from "@/lib/evaluacion";
import {
  DIAS_MEDIDOS,
  resumirRecorridos,
  SE_MIDE_DESDE,
  siguientePaso,
  type PasosHechos,
  type ResumenRecorridos,
} from "@/lib/primeros-pasos";
import { marcarPrimeraCartaVista, obtenerEscuela } from "@/repositories/escuela.repository";
import {
  escuelasCreadasDesde,
  hayDatosBasicos,
  hayListaPasada,
  primerasFechasPorEscuela,
} from "@/repositories/primeros-pasos.repository";

/** Los pasos de la escuela, o null si ya los completó y no hay nada que guiar. */
export async function obtenerPrimerosPasos(ctx: AuthContext): Promise<PasosHechos | null> {
  requireRole(ctx, ["ESCUELA_ADMIN"]);
  const escuelaId = requireEscuela(ctx);
  const escuela = await obtenerEscuela(escuelaId);
  const vista = !!escuela?.primeraCartaVistaEn;

  // Una carta vista supone categoría, entrenador, jugador y evaluación: no se consultan
  // de nuevo, y la guía no reaparece si después se borra algo.
  const [lista, hay] = await Promise.all([
    hayListaPasada(escuelaId),
    vista ? null : hayDatosBasicos(escuelaId),
  ]);
  const hechos: PasosHechos = {
    CATEGORIA: hay?.categoria ?? true,
    ENTRENADOR: hay?.entrenador ?? true,
    JUGADORES: hay?.jugador ?? true,
    LISTA: lista,
    EVALUACION: hay?.evaluacion ?? true,
    FAMILIA: vista,
  };
  return siguientePaso(hechos) ? hechos : null;
}

/** La familia abrió una carta evaluada. Se guarda en la escuela, sin decir quién ni de quién. */
export async function registrarCartaVista(ctx: AuthContext): Promise<void> {
  requireRole(ctx, ["JUGADOR"]);
  await marcarPrimeraCartaVista(requireEscuela(ctx));
}

/** Cómo les va a las escuelas nuevas. Solo conteos: ni nombres de escuelas ni jugadores. */
export async function medirPrimerosPasos(ctx: AuthContext): Promise<ResumenRecorridos> {
  requirePermiso(ctx, "VER_AUDITORIA");
  const ventana = new Date(Date.now() - DIAS_MEDIDOS * DIA_MS);
  const escuelas = await escuelasCreadasDesde(ventana > SE_MIDE_DESDE ? ventana : SE_MIDE_DESDE);
  if (escuelas.length === 0) return resumirRecorridos([]);

  const f = await primerasFechasPorEscuela(escuelas.map((e) => e.id));
  return resumirRecorridos(
    escuelas.map(({ id, createdAt, primeraCartaVistaEn }) => {
      const vista = !!primeraCartaVistaEn;
      return {
        creadaEn: createdAt,
        hechos: {
          CATEGORIA: vista || f.categorias.has(id),
          ENTRENADOR: vista || f.entrenadores.has(id),
          JUGADORES: vista || f.jugadores.has(id),
          LISTA: f.listas.has(id),
          EVALUACION: vista || f.evaluaciones.has(id),
          FAMILIA: vista,
        },
        fechas: [
          f.entrenadores.get(id) ?? null,
          f.jugadores.get(id) ?? null,
          f.listas.get(id) ?? null,
          f.evaluaciones.get(id) ?? null,
          primeraCartaVistaEn,
        ],
      };
    }),
  );
}
