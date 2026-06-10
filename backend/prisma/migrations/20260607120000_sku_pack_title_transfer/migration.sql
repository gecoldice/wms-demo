-- CreateTable
CREATE TABLE "wh_sku_pack" (
    "id" UUID NOT NULL,
    "sku_id" UUID NOT NULL,
    "level" INTEGER NOT NULL,
    "unit_code" VARCHAR(16) NOT NULL,
    "ea_ratio" DECIMAL(18,6) NOT NULL,
    "barcode" VARCHAR(128),
    "length" DECIMAL(18,6),
    "width" DECIMAL(18,6),
    "height" DECIMAL(18,6),
    "net_weight" DECIMAL(18,6),
    "gross_weight" DECIMAL(18,6),

    CONSTRAINT "wh_sku_pack_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "title_transfers" (
    "id" UUID NOT NULL,
    "transfer_no" VARCHAR(64) NOT NULL,
    "inventory_id" UUID NOT NULL,
    "from_owner_id" UUID NOT NULL,
    "to_owner_id" UUID NOT NULL,
    "customer_id" UUID,
    "qty" DECIMAL(18,6) NOT NULL,
    "batch_no" VARCHAR(64),
    "status" VARCHAR(32) NOT NULL DEFAULT 'COMPLETED',
    "remark" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "title_transfers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "wh_sku_pack_sku_id_level_key" ON "wh_sku_pack"("sku_id", "level");
CREATE UNIQUE INDEX "wh_sku_pack_sku_id_unit_code_key" ON "wh_sku_pack"("sku_id", "unit_code");
CREATE UNIQUE INDEX "title_transfers_transfer_no_key" ON "title_transfers"("transfer_no");
CREATE INDEX "title_transfers_from_owner_id_created_at_idx" ON "title_transfers"("from_owner_id", "created_at" DESC);
CREATE INDEX "title_transfers_to_owner_id_created_at_idx" ON "title_transfers"("to_owner_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "wh_sku_pack" ADD CONSTRAINT "wh_sku_pack_sku_id_fkey" FOREIGN KEY ("sku_id") REFERENCES "skus"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "title_transfers" ADD CONSTRAINT "title_transfers_inventory_id_fkey" FOREIGN KEY ("inventory_id") REFERENCES "inventory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "title_transfers" ADD CONSTRAINT "title_transfers_from_owner_id_fkey" FOREIGN KEY ("from_owner_id") REFERENCES "owners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "title_transfers" ADD CONSTRAINT "title_transfers_to_owner_id_fkey" FOREIGN KEY ("to_owner_id") REFERENCES "owners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "title_transfers" ADD CONSTRAINT "title_transfers_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
