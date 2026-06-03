-- SKU master: goods status label (catalog / 货物状态)
ALTER TABLE "skus" ADD COLUMN IF NOT EXISTS "goods_status" VARCHAR(64);
