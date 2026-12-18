-- Consecutive receipt numbers per school. The counter lives on the school row so
-- two simultaneous approvals serialize on it and a rollback leaves no gap.
ALTER TABLE "Escuela" ADD COLUMN "ultimoRecibo" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Pago" ADD COLUMN "numeroRecibo" INTEGER;

-- Payments already approved (annulled ones were approved once) get their number
-- in the order they were approved.
UPDATE "Pago" AS p
SET "numeroRecibo" = n.numero
FROM (
  SELECT "id",
         ROW_NUMBER() OVER (PARTITION BY "escuelaId" ORDER BY "revisadoEn", "createdAt", "id") AS numero
  FROM "Pago"
  WHERE "estado" IN ('APROBADO', 'ANULADO')
) AS n
WHERE p."id" = n."id";

UPDATE "Escuela" AS e
SET "ultimoRecibo" = COALESCE((SELECT MAX(p."numeroRecibo") FROM "Pago" p WHERE p."escuelaId" = e."id"), 0);

CREATE UNIQUE INDEX "Pago_escuelaId_numeroRecibo_key" ON "Pago"("escuelaId", "numeroRecibo");

-- "pagadaEn" is a calendar day. Marking a cuota as paid used to store the
-- instant instead, so an evening payment in Colombia fell on the next day (and
-- sometimes the next month). Turn those into the school's day.
UPDATE "Membresia"
SET "pagadaEn" = (("pagadaEn" AT TIME ZONE 'UTC') AT TIME ZONE 'America/Bogota')::date
WHERE "pagadaEn" IS NOT NULL AND "pagadaEn"::time <> '00:00:00';
