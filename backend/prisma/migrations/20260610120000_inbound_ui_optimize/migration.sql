-- Inbound order: customer & license plate
ALTER TABLE "inbound_orders" ADD COLUMN IF NOT EXISTS "customer_id" UUID;
ALTER TABLE "inbound_orders" ADD COLUMN IF NOT EXISTS "license_plate" VARCHAR(32);

ALTER TABLE "inbound_orders" ADD CONSTRAINT "inbound_orders_customer_id_fkey"
  FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX IF NOT EXISTS "inbound_orders_customer_id_idx" ON "inbound_orders"("customer_id");

-- Order line: optional serial numbers (PC manual entry)
ALTER TABLE "inbound_order_lines" ADD COLUMN IF NOT EXISTS "serial_numbers" JSONB;

-- Customer ↔ SKU association
CREATE TABLE IF NOT EXISTS "customer_skus" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "customer_id" UUID NOT NULL,
    "sku_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "customer_skus_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "customer_skus_customer_id_sku_id_key"
  ON "customer_skus"("customer_id", "sku_id");
CREATE INDEX IF NOT EXISTS "customer_skus_sku_id_idx" ON "customer_skus"("sku_id");

ALTER TABLE "customer_skus" ADD CONSTRAINT "customer_skus_customer_id_fkey"
  FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "customer_skus" ADD CONSTRAINT "customer_skus_sku_id_fkey"
  FOREIGN KEY ("sku_id") REFERENCES "skus"("id") ON DELETE CASCADE ON UPDATE CASCADE;
