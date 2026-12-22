-- Aditiva y segura con el codigo anterior todavia sirviendo: una columna opcional
-- sin valor por defecto.

-- Entrenador que inscribio al jugador y creo la cuenta de la familia mientras el
-- vinculo espera la confirmacion de la escuela. NULL = el vinculo no nacio asi.
ALTER TABLE "Jugador" ADD COLUMN "vinculoInscritoPorId" TEXT;
