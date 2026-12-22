-- Aditiva y segura con el codigo anterior todavia sirviendo: una columna
-- opcional sin valor por defecto.

-- Cuenta desactivada SOLO porque la escuela rechazo su vinculo: puede volver a
-- intentar desde el registro. NULL en todas las existentes.
ALTER TABLE "User" ADD COLUMN "desactivadaPorRechazoEn" TIMESTAMP(3);
