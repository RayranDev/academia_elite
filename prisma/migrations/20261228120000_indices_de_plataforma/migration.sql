-- The platform audit log and the unpaid-fee metric read across every school,
-- which the per-school indexes do not cover.
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");
CREATE INDEX "Membresia_periodo_estado_idx" ON "Membresia"("periodo", "estado");
