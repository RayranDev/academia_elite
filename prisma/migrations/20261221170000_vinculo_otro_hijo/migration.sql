-- Aditiva y segura con el codigo anterior todavia sirviendo: dos columnas
-- opcionales sin valor por defecto.

-- Declaracion de acudiente de una cuenta que suma OTRO jugador, con fecha y version.
-- (La del primer registro queda en "User".) NULL = el vinculo no nacio de ese pedido.
ALTER TABLE "Jugador" ADD COLUMN "declaracionAcudienteEn" TIMESTAMP(3),
ADD COLUMN "declaracionAcudienteVersion" TEXT;
