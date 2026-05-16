-- Enforce webhook idempotency by preventing duplicate provider payment IDs.
CREATE UNIQUE INDEX "payments_provider_payment_id_key" ON "payments"("provider_payment_id");
