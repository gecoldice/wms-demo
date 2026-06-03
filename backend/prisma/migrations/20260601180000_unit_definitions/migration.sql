CREATE TABLE IF NOT EXISTS "unit_definitions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "category" VARCHAR(32) NOT NULL,
  "sub_category" VARCHAR(32) NOT NULL,
  "unit_code" VARCHAR(64) NOT NULL,
  "name_cn" VARCHAR(128) NOT NULL,
  "name_en" VARCHAR(128),
  "remark" TEXT,
  "created_by" VARCHAR(64),
  "created_by_id" VARCHAR(64),
  "updated_by" VARCHAR(64),
  "updated_by_id" VARCHAR(64),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "unit_definitions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "unit_definitions_category_sub_category_unit_code_key"
  ON "unit_definitions"("category", "sub_category", "unit_code");
INSERT INTO "unit_definitions" ("category", "sub_category", "unit_code", "name_cn", "name_en", "created_by", "created_by_id", "updated_by", "updated_by_id")
VALUES
  ('MEASURE', 'WEIGHT', 'KG', '千克', 'Kilogram', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'WEIGHT', 'G', '克', 'Gram', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'LENGTH', 'M', '米', 'Meter', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'LENGTH', 'CM', '厘米', 'Centimeter', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'VOLUME', 'L', '升', 'Liter', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'VOLUME', 'M3', '立方米', 'Cubic Meter', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('TIME', 'DAY', 'DAY', '天', 'Day', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('TIME', 'MONTH', 'MONTH', '月', 'Month', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('TEMPERATURE', 'CELSIUS', 'C', '摄氏度', 'Celsius', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('PACKAGING', 'OUTER', 'BOX', '箱', 'Box', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('PACKAGING', 'INNER', 'PCS', '件', 'Piece', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('BILLING', 'WEIGHT_BILL', 'TON', '吨', 'Ton', '系统管理员', 'admin', '系统管理员', 'admin')
ON CONFLICT DO NOTHING;
