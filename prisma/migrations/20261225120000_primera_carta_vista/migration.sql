-- Aditiva y segura con el codigo anterior todavia sirviendo: una columna opcional
-- sin valor por defecto. NULL = ninguna familia de la escuela vio aun una carta
-- evaluada, o la vio antes de este registro.
-- Es un dato de la ESCUELA: no guarda que familia ni que jugador.
ALTER TABLE "Escuela" ADD COLUMN "primeraCartaVistaEn" TIMESTAMP(3);
