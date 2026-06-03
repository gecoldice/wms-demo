ALTER TABLE "unit_definitions" ADD COLUMN IF NOT EXISTS "unit_symbol" VARCHAR(32);

-- 将既有单位迁移为 DW 编码，符号写入 unit_symbol
UPDATE "unit_definitions" SET "unit_symbol" = 'kg', "unit_code" = 'DW00001' WHERE "unit_code" = 'KG' AND "category" = 'MEASURE' AND "sub_category" = 'WEIGHT';
UPDATE "unit_definitions" SET "unit_symbol" = 'g', "unit_code" = 'DW00002' WHERE "unit_code" = 'G' AND "category" = 'MEASURE' AND "sub_category" = 'WEIGHT';
UPDATE "unit_definitions" SET "unit_symbol" = 'm', "unit_code" = 'DW00003' WHERE "unit_code" = 'M' AND "category" = 'MEASURE' AND "sub_category" = 'LENGTH';
UPDATE "unit_definitions" SET "unit_symbol" = 'cm', "unit_code" = 'DW00004' WHERE "unit_code" = 'CM' AND "category" = 'MEASURE' AND "sub_category" = 'LENGTH';
UPDATE "unit_definitions" SET "unit_symbol" = 'L', "unit_code" = 'DW00005' WHERE "unit_code" = 'L' AND "category" = 'MEASURE' AND "sub_category" = 'VOLUME';
UPDATE "unit_definitions" SET "unit_symbol" = 'm³', "unit_code" = 'DW00006' WHERE "unit_code" = 'M3' AND "category" = 'MEASURE' AND "sub_category" = 'VOLUME';
UPDATE "unit_definitions" SET "unit_symbol" = 'd', "unit_code" = 'DW00007' WHERE "unit_code" = 'DAY' AND "category" = 'TIME' AND "sub_category" = 'DAY';
UPDATE "unit_definitions" SET "unit_symbol" = 'mo', "unit_code" = 'DW00008' WHERE "unit_code" = 'MONTH' AND "category" = 'TIME' AND "sub_category" = 'MONTH';
UPDATE "unit_definitions" SET "unit_symbol" = '°C', "unit_code" = 'DW00009' WHERE "unit_code" = 'C' AND "category" = 'TEMPERATURE' AND "sub_category" = 'CELSIUS';
UPDATE "unit_definitions" SET "unit_symbol" = '箱', "unit_code" = 'DW00010' WHERE "unit_code" = 'BOX' AND "category" = 'PACKAGING' AND "sub_category" = 'OUTER';
UPDATE "unit_definitions" SET "unit_symbol" = '件', "unit_code" = 'DW00011' WHERE "unit_code" = 'PCS' AND "category" = 'PACKAGING' AND "sub_category" = 'INNER';
UPDATE "unit_definitions" SET "unit_symbol" = 't', "unit_code" = 'DW00012' WHERE "unit_code" = 'TON' AND "category" = 'BILLING' AND "sub_category" = 'WEIGHT_BILL';

-- 预置常用计量/计费/包装等单位（按维护类型分类）
INSERT INTO "unit_definitions" ("category", "sub_category", "unit_code", "unit_symbol", "name_cn", "name_en", "created_by", "created_by_id", "updated_by", "updated_by_id")
VALUES
  ('MEASURE', 'WEIGHT', 'DW00013', 'mg', '毫克', 'Milligram', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'WEIGHT', 'DW00014', 't', '吨', 'Metric Ton', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'WEIGHT', 'DW00015', 'lb', '磅', 'Pound', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'WEIGHT', 'DW00016', 'oz', '盎司', 'Ounce', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'LENGTH', 'DW00017', 'mm', '毫米', 'Millimeter', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'LENGTH', 'DW00018', 'km', '千米', 'Kilometer', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'LENGTH', 'DW00019', 'in', '英寸', 'Inch', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'LENGTH', 'DW00020', 'ft', '英尺', 'Foot', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'AREA', 'DW00021', 'm²', '平方米', 'Square Meter', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'AREA', 'DW00022', 'cm²', '平方厘米', 'Square Centimeter', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'AREA', 'DW00023', 'ha', '公顷', 'Hectare', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'VOLUME', 'DW00024', 'mL', '毫升', 'Milliliter', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'VOLUME', 'DW00025', 'cm³', '立方厘米', 'Cubic Centimeter', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'VOLUME', 'DW00026', 'gal', '加仑', 'Gallon', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'SPEC', 'DW00027', '个', '个', 'Piece (count)', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'SPEC', 'DW00028', '套', '套', 'Set', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'SPEC', 'DW00029', '台', '台', 'Unit (machine)', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'SPEC', 'DW00030', '支', '支', 'Stick / Branch', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'SPEED', 'DW00031', 'm/s', '米每秒', 'Meter per Second', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'SPEED', 'DW00032', 'km/h', '千米每小时', 'Kilometer per Hour', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'PRESSURE', 'DW00033', 'Pa', '帕斯卡', 'Pascal', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'PRESSURE', 'DW00034', 'kPa', '千帕', 'Kilopascal', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'PRESSURE', 'DW00035', 'MPa', '兆帕', 'Megapascal', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'PRESSURE', 'DW00036', 'bar', '巴', 'Bar', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'CONCENTRATION', 'DW00037', '%', '百分比', 'Percent', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'CONCENTRATION', 'DW00038', 'ppm', '百万分率', 'Parts Per Million', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'CONCENTRATION', 'DW00039', 'mol/L', '摩尔每升', 'Molarity', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'DENSITY', 'DW00040', 'kg/m³', '千克每立方米', 'Kilogram per Cubic Meter', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'DENSITY', 'DW00041', 'g/cm³', '克每立方厘米', 'Gram per Cubic Centimeter', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'FLOW', 'DW00042', 'L/min', '升每分钟', 'Liter per Minute', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('MEASURE', 'FLOW', 'DW00043', 'm³/h', '立方米每小时', 'Cubic Meter per Hour', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('BILLING', 'WEIGHT_BILL', 'DW00044', 'kg', '千克(计费)', 'Kilogram (billing)', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('BILLING', 'VOLUME_BILL', 'DW00045', 'm³', '立方米(计费)', 'Cubic Meter (billing)', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('BILLING', 'AREA_BILL', 'DW00046', 'm²', '平方米(计费)', 'Square Meter (billing)', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('BILLING', 'TIME_BILL', 'DW00047', 'd', '天(计费)', 'Day (billing)', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('BILLING', 'QTY_BILL', 'DW00048', '件', '件(计费)', 'Piece (billing)', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('PACKAGING', 'INNER', 'DW00049', '瓶', '瓶', 'Bottle', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('PACKAGING', 'INNER', 'DW00050', '袋', '袋', 'Bag', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('PACKAGING', 'INNER', 'DW00051', '罐', '罐', 'Can', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('PACKAGING', 'MIDDLE', 'DW00052', '盒', '盒', 'Box (middle)', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('PACKAGING', 'MIDDLE', 'DW00053', '包', '包', 'Pack', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('PACKAGING', 'OUTER', 'DW00054', '桶', '桶', 'Drum', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('PACKAGING', 'OUTER', 'DW00055', '托盘', '托盘', 'Pallet (outer)', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('PACKAGING', 'PALLET', 'DW00056', 'PLT', '托盘', 'Pallet', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('TIME', 'SECOND', 'DW00057', 's', '秒', 'Second', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('TIME', 'MINUTE', 'DW00058', 'min', '分钟', 'Minute', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('TIME', 'HOUR', 'DW00059', 'h', '小时', 'Hour', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('TIME', 'YEAR', 'DW00060', 'y', '年', 'Year', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('TEMPERATURE', 'FAHRENHEIT', 'DW00061', '°F', '华氏度', 'Fahrenheit', '系统管理员', 'admin', '系统管理员', 'admin'),
  ('TEMPERATURE', 'KELVIN', 'DW00062', 'K', '开尔文', 'Kelvin', '系统管理员', 'admin', '系统管理员', 'admin')
ON CONFLICT ("category", "sub_category", "unit_code") DO NOTHING;
