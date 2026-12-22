-- Aditiva y segura con el codigo anterior todavia sirviendo: tres columnas
-- opcionales sin valor por defecto.

-- Vinculo por confirmar: NULL = confirmado (todos los existentes).
ALTER TABLE "Jugador" ADD COLUMN "vinculoPorConfirmarDesde" TIMESTAMP(3);

-- Declaracion de acudiente al registrar o vincular, con fecha y version.
ALTER TABLE "User" ADD COLUMN "declaracionAcudienteEn" TIMESTAMP(3),
ADD COLUMN "declaracionAcudienteVersion" TEXT;
