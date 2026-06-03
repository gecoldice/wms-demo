-- SKU extended material & basic info fields
ALTER TABLE "skus" ADD COLUMN IF NOT EXISTS "company_material_no" VARCHAR(64);
UPDATE "skus" SET "company_material_no" = "material_no" WHERE "company_material_no" IS NULL;
UPDATE "skus" SET "company_material_no" = LEFT("id"::text, 8) || '-' || "material_no"
WHERE "company_material_no" IN (
  SELECT "company_material_no" FROM "skus" GROUP BY "company_material_no" HAVING COUNT(*) > 1
);
ALTER TABLE "skus" ALTER COLUMN "company_material_no" SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "skus_company_material_no_key" ON "skus"("company_material_no");

ALTER TABLE "skus" ADD COLUMN IF NOT EXISTS "mnemonic_code" VARCHAR(64);
ALTER TABLE "skus" ADD COLUMN IF NOT EXISTS "cargo_category" VARCHAR(64);
ALTER TABLE "skus" ADD COLUMN IF NOT EXISTS "fifo_managed" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "skus" ADD COLUMN IF NOT EXISTS "temperature_managed" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "skus" ADD COLUMN IF NOT EXISTS "temp_min" DECIMAL(5, 2);
ALTER TABLE "skus" ADD COLUMN IF NOT EXISTS "temp_max" DECIMAL(5, 2);
ALTER TABLE "skus" ADD COLUMN IF NOT EXISTS "temp_unit" VARCHAR(16) DEFAULT '摄氏度';
ALTER TABLE "skus" ADD COLUMN IF NOT EXISTS "expiry_unit" VARCHAR(8);
ALTER TABLE "skus" ADD COLUMN IF NOT EXISTS "weight_unit" VARCHAR(16);
ALTER TABLE "skus" ADD COLUMN IF NOT EXISTS "volume_unit" VARCHAR(16);
ALTER TABLE "skus" ADD COLUMN IF NOT EXISTS "length_unit" VARCHAR(16);
ALTER TABLE "skus" ADD COLUMN IF NOT EXISTS "base_weight" DECIMAL(18, 6);
ALTER TABLE "skus" ADD COLUMN IF NOT EXISTS "base_volume" DECIMAL(18, 6);
ALTER TABLE "skus" ADD COLUMN IF NOT EXISTS "dimensions" VARCHAR(128);
ALTER TABLE "skus" ADD COLUMN IF NOT EXISTS "model" VARCHAR(64);
ALTER TABLE "skus" ADD COLUMN IF NOT EXISTS "style" VARCHAR(64);
ALTER TABLE "skus" ADD COLUMN IF NOT EXISTS "color" VARCHAR(64);
ALTER TABLE "skus" ADD COLUMN IF NOT EXISTS "material" VARCHAR(64);
ALTER TABLE "skus" ADD COLUMN IF NOT EXISTS "max_stock" DECIMAL(18, 6);
ALTER TABLE "skus" ADD COLUMN IF NOT EXISTS "min_stock" DECIMAL(18, 6);
ALTER TABLE "skus" ADD COLUMN IF NOT EXISTS "max_stock_unit" VARCHAR(8);
ALTER TABLE "skus" ADD COLUMN IF NOT EXISTS "min_stock_unit" VARCHAR(8);
ALTER TABLE "skus" ADD COLUMN IF NOT EXISTS "storage_type" VARCHAR(32);
