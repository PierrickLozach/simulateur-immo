-- Add incident resolution metadata to audit logs
ALTER TABLE "audit_logs"
ADD COLUMN "resolved_at" TIMESTAMP(3),
ADD COLUMN "resolved_by" TEXT,
ADD COLUMN "resolution_note" TEXT;

-- Improve unresolved incident lookups for monitoring
CREATE INDEX "audit_logs_action_resolved_at_created_at_idx"
ON "audit_logs"("action", "resolved_at", "created_at");
