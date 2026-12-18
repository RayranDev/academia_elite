-- Payment instructions the school publishes to its families (bank account,
-- Nequi, where to pay in cash). Nullable: existing schools have none yet.
ALTER TABLE "Escuela" ADD COLUMN "datosPago" TEXT;
