-- SKU status & chemical flags
ALTER TABLE "skus" ADD COLUMN IF NOT EXISTS "is_chemical" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "skus" ADD COLUMN IF NOT EXISTS "is_dangerous_goods" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "skus" ADD COLUMN IF NOT EXISTS "sku_status" VARCHAR(32) NOT NULL DEFAULT 'DRAFT';

-- GHS / MSDS extended attributes
ALTER TABLE "sku_dg_attributes" ADD COLUMN IF NOT EXISTS "is_repackaged" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "sku_dg_attributes" ADD COLUMN IF NOT EXISTS "ghs_hazard_categories" VARCHAR(256);
ALTER TABLE "sku_dg_attributes" ADD COLUMN IF NOT EXISTS "ghs_hazard_items" VARCHAR(256);
ALTER TABLE "sku_dg_attributes" ADD COLUMN IF NOT EXISTS "ghs_hazard_classes" VARCHAR(256);
ALTER TABLE "sku_dg_attributes" ADD COLUMN IF NOT EXISTS "pictogram_codes" VARCHAR(64);
ALTER TABLE "sku_dg_attributes" ADD COLUMN IF NOT EXISTS "pictogram_names" VARCHAR(128);
ALTER TABLE "sku_dg_attributes" ADD COLUMN IF NOT EXISTS "signal_word" VARCHAR(16);
ALTER TABLE "sku_dg_attributes" ADD COLUMN IF NOT EXISTS "h_statements" TEXT;
ALTER TABLE "sku_dg_attributes" ADD COLUMN IF NOT EXISTS "p_statements" TEXT;
ALTER TABLE "sku_dg_attributes" ADD COLUMN IF NOT EXISTS "hazard_summary" TEXT;
ALTER TABLE "sku_dg_attributes" ADD COLUMN IF NOT EXISTS "boiling_point" VARCHAR(32);
ALTER TABLE "sku_dg_attributes" ADD COLUMN IF NOT EXISTS "critical_qty" DECIMAL(18, 6);
ALTER TABLE "sku_dg_attributes" ADD COLUMN IF NOT EXISTS "storage_zone" VARCHAR(64);
ALTER TABLE "sku_dg_attributes" ADD COLUMN IF NOT EXISTS "storage_conditions" TEXT;
ALTER TABLE "sku_dg_attributes" ADD COLUMN IF NOT EXISTS "stacking_limit" TEXT;
ALTER TABLE "sku_dg_attributes" ADD COLUMN IF NOT EXISTS "handling_requirements" TEXT;
ALTER TABLE "sku_dg_attributes" ADD COLUMN IF NOT EXISTS "ppe_requirements" TEXT;
ALTER TABLE "sku_dg_attributes" ADD COLUMN IF NOT EXISTS "emergency_measures" TEXT;
ALTER TABLE "sku_dg_attributes" ADD COLUMN IF NOT EXISTS "msds_file_url" VARCHAR(512);
ALTER TABLE "sku_dg_attributes" ADD COLUMN IF NOT EXISTS "msds_file_name" VARCHAR(256);
ALTER TABLE "sku_dg_attributes" ADD COLUMN IF NOT EXISTS "msds_parse_status" VARCHAR(32);
ALTER TABLE "sku_dg_attributes" ADD COLUMN IF NOT EXISTS "msds_revision_date" VARCHAR(32);
