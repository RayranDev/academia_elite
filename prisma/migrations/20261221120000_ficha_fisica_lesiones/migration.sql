-- AlterTable
ALTER TABLE "Jugador" ADD COLUMN     "pieHabil" TEXT,
ADD COLUMN     "saludDecididaPorFamiliaEn" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "MedicionCorporal" (
    "id" TEXT NOT NULL,
    "escuelaId" TEXT NOT NULL,
    "jugadorId" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "estaturaCm" DOUBLE PRECISION,
    "pesoKg" DOUBLE PRECISION,
    "porFamilia" BOOLEAN NOT NULL DEFAULT false,
    "registradaPorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MedicionCorporal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LesionJugador" (
    "id" TEXT NOT NULL,
    "escuelaId" TEXT NOT NULL,
    "jugadorId" TEXT NOT NULL,
    "zona" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "fechaInicio" TIMESTAMP(3) NOT NULL,
    "fechaRegreso" TIMESTAMP(3),
    "porFamilia" BOOLEAN NOT NULL DEFAULT false,
    "registradaPorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LesionJugador_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MedicionCorporal_escuelaId_jugadorId_idx" ON "MedicionCorporal"("escuelaId", "jugadorId");

-- CreateIndex
CREATE UNIQUE INDEX "MedicionCorporal_jugadorId_fecha_key" ON "MedicionCorporal"("jugadorId", "fecha");

-- CreateIndex
CREATE INDEX "LesionJugador_escuelaId_jugadorId_fechaInicio_idx" ON "LesionJugador"("escuelaId", "jugadorId", "fechaInicio");

-- AddForeignKey
ALTER TABLE "MedicionCorporal" ADD CONSTRAINT "MedicionCorporal_jugadorId_fkey" FOREIGN KEY ("jugadorId") REFERENCES "Jugador"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LesionJugador" ADD CONSTRAINT "LesionJugador_jugadorId_fkey" FOREIGN KEY ("jugadorId") REFERENCES "Jugador"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Datos de salud de menores: RLS activado sin políticas, como el resto de las
-- tablas. La API REST pública de Supabase no ve nada; la app entra como dueño.
ALTER TABLE "MedicionCorporal" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LesionJugador" ENABLE ROW LEVEL SECURITY;

