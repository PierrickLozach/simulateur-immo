-- CreateEnum
CREATE TYPE "SyncMutationStatus" AS ENUM ('APPLIED', 'CONFLICT', 'DUPLICATE');

-- CreateTable: user_sync_states
CREATE TABLE "user_sync_states" (
    "user_id" TEXT NOT NULL,
    "data_version" INTEGER NOT NULL DEFAULT 0,
    "last_mutation_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "user_sync_states_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable: sync_mutations
CREATE TABLE "sync_mutations" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "client_mutation_id" TEXT NOT NULL,
    "device_id" TEXT,
    "method" TEXT NOT NULL,
    "route" TEXT NOT NULL,
    "base_version" INTEGER,
    "applied_version" INTEGER,
    "status" "SyncMutationStatus" NOT NULL DEFAULT 'APPLIED',
    "payload" JSONB,
    "response_data" JSONB,
    "conflict_data" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "sync_mutations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "sync_mutations_user_id_client_mutation_id_key" ON "sync_mutations"("user_id", "client_mutation_id");
CREATE INDEX "sync_mutations_user_id_created_at_idx" ON "sync_mutations"("user_id", "created_at");
CREATE INDEX "sync_mutations_user_id_status_created_at_idx" ON "sync_mutations"("user_id", "status", "created_at");

-- AddForeignKey
ALTER TABLE "user_sync_states" ADD CONSTRAINT "user_sync_states_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "sync_mutations" ADD CONSTRAINT "sync_mutations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
