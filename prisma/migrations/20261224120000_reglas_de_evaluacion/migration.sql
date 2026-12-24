-- Aditiva y segura con el codigo anterior todavia sirviendo: dos columnas
-- opcionales sin valor por defecto. NULL = evaluacion anterior a este registro;
-- no se rellena, porque las reglas de entonces no se conocen.

-- Reglas con que se calculo la carta: posicion, tabla de pruebas fisicas, peso
-- de MEN, tope de bonus y cortes de nivel.
ALTER TABLE "StatsCalculados" ADD COLUMN "reglas" JSONB;

-- Bonus de logros incluidos en la carta, uno por uno: atributo, puntos y logro.
ALTER TABLE "StatsCalculados" ADD COLUMN "bonusDetalle" JSONB;
