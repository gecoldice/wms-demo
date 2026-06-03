/**
 * 预置单位数据（DW 编码 + unit_symbol）
 * 运行: npx ts-node --transpile-only scripts/seed-unit-presets.ts
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const PRESETS: Array<{
  category: string;
  subCategory: string;
  unitCode: string;
  unitSymbol: string;
  nameCn: string;
  nameEn: string;
}> = [
  { category: 'MEASURE', subCategory: 'WEIGHT', unitCode: 'DW00001', unitSymbol: 'kg', nameCn: '千克', nameEn: 'Kilogram' },
  { category: 'MEASURE', subCategory: 'WEIGHT', unitCode: 'DW00002', unitSymbol: 'g', nameCn: '克', nameEn: 'Gram' },
  { category: 'MEASURE', subCategory: 'LENGTH', unitCode: 'DW00003', unitSymbol: 'm', nameCn: '米', nameEn: 'Meter' },
  { category: 'MEASURE', subCategory: 'LENGTH', unitCode: 'DW00004', unitSymbol: 'cm', nameCn: '厘米', nameEn: 'Centimeter' },
  { category: 'MEASURE', subCategory: 'VOLUME', unitCode: 'DW00005', unitSymbol: 'L', nameCn: '升', nameEn: 'Liter' },
  { category: 'MEASURE', subCategory: 'VOLUME', unitCode: 'DW00006', unitSymbol: 'm³', nameCn: '立方米', nameEn: 'Cubic Meter' },
  { category: 'TIME', subCategory: 'DAY', unitCode: 'DW00007', unitSymbol: 'd', nameCn: '天', nameEn: 'Day' },
  { category: 'TIME', subCategory: 'MONTH', unitCode: 'DW00008', unitSymbol: 'mo', nameCn: '月', nameEn: 'Month' },
  { category: 'TEMPERATURE', subCategory: 'CELSIUS', unitCode: 'DW00009', unitSymbol: '°C', nameCn: '摄氏度', nameEn: 'Celsius' },
  { category: 'PACKAGING', subCategory: 'OUTER', unitCode: 'DW00010', unitSymbol: '箱', nameCn: '箱', nameEn: 'Box' },
  { category: 'PACKAGING', subCategory: 'INNER', unitCode: 'DW00011', unitSymbol: '件', nameCn: '件', nameEn: 'Piece' },
  { category: 'BILLING', subCategory: 'WEIGHT_BILL', unitCode: 'DW00012', unitSymbol: 't', nameCn: '吨', nameEn: 'Ton' },
  { category: 'MEASURE', subCategory: 'WEIGHT', unitCode: 'DW00013', unitSymbol: 'mg', nameCn: '毫克', nameEn: 'Milligram' },
  { category: 'MEASURE', subCategory: 'WEIGHT', unitCode: 'DW00014', unitSymbol: 't', nameCn: '吨(重量)', nameEn: 'Metric Ton' },
  { category: 'MEASURE', subCategory: 'WEIGHT', unitCode: 'DW00015', unitSymbol: 'lb', nameCn: '磅', nameEn: 'Pound' },
  { category: 'MEASURE', subCategory: 'WEIGHT', unitCode: 'DW00016', unitSymbol: 'oz', nameCn: '盎司', nameEn: 'Ounce' },
  { category: 'MEASURE', subCategory: 'LENGTH', unitCode: 'DW00017', unitSymbol: 'mm', nameCn: '毫米', nameEn: 'Millimeter' },
  { category: 'MEASURE', subCategory: 'LENGTH', unitCode: 'DW00018', unitSymbol: 'km', nameCn: '千米', nameEn: 'Kilometer' },
  { category: 'MEASURE', subCategory: 'LENGTH', unitCode: 'DW00019', unitSymbol: 'in', nameCn: '英寸', nameEn: 'Inch' },
  { category: 'MEASURE', subCategory: 'LENGTH', unitCode: 'DW00020', unitSymbol: 'ft', nameCn: '英尺', nameEn: 'Foot' },
  { category: 'MEASURE', subCategory: 'AREA', unitCode: 'DW00021', unitSymbol: 'm²', nameCn: '平方米', nameEn: 'Square Meter' },
  { category: 'MEASURE', subCategory: 'AREA', unitCode: 'DW00022', unitSymbol: 'cm²', nameCn: '平方厘米', nameEn: 'Square Centimeter' },
  { category: 'MEASURE', subCategory: 'AREA', unitCode: 'DW00023', unitSymbol: 'ha', nameCn: '公顷', nameEn: 'Hectare' },
  { category: 'MEASURE', subCategory: 'VOLUME', unitCode: 'DW00024', unitSymbol: 'mL', nameCn: '毫升', nameEn: 'Milliliter' },
  { category: 'MEASURE', subCategory: 'VOLUME', unitCode: 'DW00025', unitSymbol: 'cm³', nameCn: '立方厘米', nameEn: 'Cubic Centimeter' },
  { category: 'MEASURE', subCategory: 'VOLUME', unitCode: 'DW00026', unitSymbol: 'gal', nameCn: '加仑', nameEn: 'Gallon' },
  { category: 'MEASURE', subCategory: 'SPEC', unitCode: 'DW00027', unitSymbol: '个', nameCn: '个', nameEn: 'Piece (count)' },
  { category: 'MEASURE', subCategory: 'SPEC', unitCode: 'DW00028', unitSymbol: '套', nameCn: '套', nameEn: 'Set' },
  { category: 'MEASURE', subCategory: 'SPEC', unitCode: 'DW00029', unitSymbol: '台', nameCn: '台', nameEn: 'Unit (machine)' },
  { category: 'MEASURE', subCategory: 'SPEC', unitCode: 'DW00030', unitSymbol: '支', nameCn: '支', nameEn: 'Stick / Branch' },
  { category: 'MEASURE', subCategory: 'SPEED', unitCode: 'DW00031', unitSymbol: 'm/s', nameCn: '米每秒', nameEn: 'Meter per Second' },
  { category: 'MEASURE', subCategory: 'SPEED', unitCode: 'DW00032', unitSymbol: 'km/h', nameCn: '千米每小时', nameEn: 'Kilometer per Hour' },
  { category: 'MEASURE', subCategory: 'PRESSURE', unitCode: 'DW00033', unitSymbol: 'Pa', nameCn: '帕斯卡', nameEn: 'Pascal' },
  { category: 'MEASURE', subCategory: 'PRESSURE', unitCode: 'DW00034', unitSymbol: 'kPa', nameCn: '千帕', nameEn: 'Kilopascal' },
  { category: 'MEASURE', subCategory: 'PRESSURE', unitCode: 'DW00035', unitSymbol: 'MPa', nameCn: '兆帕', nameEn: 'Megapascal' },
  { category: 'MEASURE', subCategory: 'PRESSURE', unitCode: 'DW00036', unitSymbol: 'bar', nameCn: '巴', nameEn: 'Bar' },
  { category: 'MEASURE', subCategory: 'CONCENTRATION', unitCode: 'DW00037', unitSymbol: '%', nameCn: '百分比', nameEn: 'Percent' },
  { category: 'MEASURE', subCategory: 'CONCENTRATION', unitCode: 'DW00038', unitSymbol: 'ppm', nameCn: '百万分率', nameEn: 'Parts Per Million' },
  { category: 'MEASURE', subCategory: 'CONCENTRATION', unitCode: 'DW00039', unitSymbol: 'mol/L', nameCn: '摩尔每升', nameEn: 'Molarity' },
  { category: 'MEASURE', subCategory: 'DENSITY', unitCode: 'DW00040', unitSymbol: 'kg/m³', nameCn: '千克每立方米', nameEn: 'Kg per Cubic Meter' },
  { category: 'MEASURE', subCategory: 'DENSITY', unitCode: 'DW00041', unitSymbol: 'g/cm³', nameCn: '克每立方厘米', nameEn: 'Gram per Cubic Centimeter' },
  { category: 'MEASURE', subCategory: 'FLOW', unitCode: 'DW00042', unitSymbol: 'L/min', nameCn: '升每分钟', nameEn: 'Liter per Minute' },
  { category: 'MEASURE', subCategory: 'FLOW', unitCode: 'DW00043', unitSymbol: 'm³/h', nameCn: '立方米每小时', nameEn: 'Cubic Meter per Hour' },
  { category: 'BILLING', subCategory: 'WEIGHT_BILL', unitCode: 'DW00044', unitSymbol: 'kg', nameCn: '千克(计费)', nameEn: 'Kilogram (billing)' },
  { category: 'BILLING', subCategory: 'VOLUME_BILL', unitCode: 'DW00045', unitSymbol: 'm³', nameCn: '立方米(计费)', nameEn: 'Cubic Meter (billing)' },
  { category: 'BILLING', subCategory: 'AREA_BILL', unitCode: 'DW00046', unitSymbol: 'm²', nameCn: '平方米(计费)', nameEn: 'Square Meter (billing)' },
  { category: 'BILLING', subCategory: 'TIME_BILL', unitCode: 'DW00047', unitSymbol: 'd', nameCn: '天(计费)', nameEn: 'Day (billing)' },
  { category: 'BILLING', subCategory: 'QTY_BILL', unitCode: 'DW00048', unitSymbol: '件', nameCn: '件(计费)', nameEn: 'Piece (billing)' },
  { category: 'PACKAGING', subCategory: 'INNER', unitCode: 'DW00049', unitSymbol: '瓶', nameCn: '瓶', nameEn: 'Bottle' },
  { category: 'PACKAGING', subCategory: 'INNER', unitCode: 'DW00050', unitSymbol: '袋', nameCn: '袋', nameEn: 'Bag' },
  { category: 'PACKAGING', subCategory: 'INNER', unitCode: 'DW00051', unitSymbol: '罐', nameCn: '罐', nameEn: 'Can' },
  { category: 'PACKAGING', subCategory: 'MIDDLE', unitCode: 'DW00052', unitSymbol: '盒', nameCn: '盒', nameEn: 'Box (middle)' },
  { category: 'PACKAGING', subCategory: 'MIDDLE', unitCode: 'DW00053', unitSymbol: '包', nameCn: '包', nameEn: 'Pack' },
  { category: 'PACKAGING', subCategory: 'OUTER', unitCode: 'DW00054', unitSymbol: '桶', nameCn: '桶', nameEn: 'Drum' },
  { category: 'PACKAGING', subCategory: 'OUTER', unitCode: 'DW00055', unitSymbol: '托盘', nameCn: '托盘', nameEn: 'Pallet (outer)' },
  { category: 'PACKAGING', subCategory: 'PALLET', unitCode: 'DW00056', unitSymbol: 'PLT', nameCn: '托盘', nameEn: 'Pallet' },
  { category: 'TIME', subCategory: 'SECOND', unitCode: 'DW00057', unitSymbol: 's', nameCn: '秒', nameEn: 'Second' },
  { category: 'TIME', subCategory: 'MINUTE', unitCode: 'DW00058', unitSymbol: 'min', nameCn: '分钟', nameEn: 'Minute' },
  { category: 'TIME', subCategory: 'HOUR', unitCode: 'DW00059', unitSymbol: 'h', nameCn: '小时', nameEn: 'Hour' },
  { category: 'TIME', subCategory: 'YEAR', unitCode: 'DW00060', unitSymbol: 'y', nameCn: '年', nameEn: 'Year' },
  { category: 'TEMPERATURE', subCategory: 'FAHRENHEIT', unitCode: 'DW00061', unitSymbol: '°F', nameCn: '华氏度', nameEn: 'Fahrenheit' },
  { category: 'TEMPERATURE', subCategory: 'KELVIN', unitCode: 'DW00062', unitSymbol: 'K', nameCn: '开尔文', nameEn: 'Kelvin' },
];

const AUDIT = {
  createdBy: '系统管理员',
  createdById: 'admin',
  updatedBy: '系统管理员',
  updatedById: 'admin',
};

async function main() {
  let created = 0;
  let updated = 0;
  for (const p of PRESETS) {
    const existing = await prisma.unitDefinition.findUnique({
      where: {
        category_subCategory_unitCode: {
          category: p.category,
          subCategory: p.subCategory,
          unitCode: p.unitCode,
        },
      },
    });
    if (existing) {
      await prisma.unitDefinition.update({
        where: { id: existing.id },
        data: {
          unitSymbol: p.unitSymbol,
          nameCn: p.nameCn,
          nameEn: p.nameEn,
          ...AUDIT,
        },
      });
      updated++;
    } else {
      await prisma.unitDefinition.create({
        data: { ...p, ...AUDIT },
      });
      created++;
    }
  }
  const total = await prisma.unitDefinition.count();
  console.log(`单位预置完成: 新增 ${created}, 更新 ${updated}, 库内合计 ${total} 条`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
