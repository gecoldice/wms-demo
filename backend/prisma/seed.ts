import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const cargoTypes = [
  { code: 'G', name: '普货化工品' },
  { code: 'J', name: '甲类' },
  { code: 'Y', name: '乙类' },
  { code: 'B', name: '丙I类' },
  { code: 'M', name: '耗材' },
  { code: 'P', name: '剧毒' },
  { code: 'H', name: '高危' },
  { code: 'N', name: '普危' },
  { code: '9', name: '9类' },
  { code: 'S', name: '普货' },
  { code: 'U', name: '特种' },
  { code: 'K', name: '普货' },
];

const packagingTypes = [
  { code: 'PAILS', nameCn: '手提桶', nameEn: 'PAILS' },
  { code: 'LITTLECANS', nameCn: '小罐', nameEn: 'LITTLECANS' },
  { code: 'BIGCANS', nameCn: '大罐', nameEn: 'BIGCANS' },
  { code: 'ROLLS', nameCn: '卷', nameEn: 'Rolls' },
  { code: 'CASES', nameCn: '小箱', nameEn: 'CASES' },
  { code: 'LITTLEBAGS', nameCn: '小包', nameEn: 'LITTLEBAGS' },
  { code: 'MIDDLEBAGS', nameCn: '中包', nameEn: 'MIDDLEBAGS' },
  { code: 'BIGBAGS', nameCn: '大包', nameEn: 'BIGBAGS' },
  { code: 'BALES', nameCn: '贝尔', nameEn: 'BALES' },
  { code: 'MILLIGRAM', nameCn: '毫克', nameEn: 'MILLIGRAM' },
  { code: 'MILLILITRE', nameCn: '毫升', nameEn: 'MILLILITRE' },
  { code: 'SETS', nameCn: '组', nameEn: 'SETS' },
  { code: 'MIXING', nameCn: '混装', nameEn: 'mixing' },
  { code: 'BRANCH', nameCn: '支', nameEn: 'BRANCH' },
  { code: 'EA', nameCn: '个', nameEn: 'EA' },
  { code: 'METRE', nameCn: '米', nameEn: 'METRE' },
  { code: 'SQUAREMETER', nameCn: '平方米', nameEn: 'SquareMeter' },
  { code: 'PIECE', nameCn: '台', nameEn: 'Piece' },
  { code: 'OCTABIN', nameCn: '瓦楞箱', nameEn: 'OCTABIN' },
  { code: 'SUPER_SACK', nameCn: '麻袋', nameEn: 'SUPER SACK' },
  { code: 'HOUR', nameCn: '小时', nameEn: 'Hour' },
  { code: 'PALLETS', nameCn: '托盘', nameEn: 'PALLETS' },
  { code: 'CARTON', nameCn: '纸箱', nameEn: 'CARTON' },
  { code: 'LIQUID_BAG', nameCn: '液袋', nameEn: 'Liquid Bag' },
  { code: 'TON', nameCn: '吨', nameEn: 'Ton' },
  { code: 'KIT', nameCn: '客', nameEn: 'KIT' },
  { code: 'CARTRIDGE', nameCn: '小盒', nameEn: 'CARTRIDGE' },
  { code: 'CNS', nameCn: '瓦楞纸箱', nameEn: 'CNS' },
  { code: 'JER', nameCn: '网袋', nameEn: 'JER' },
  { code: 'PF', nameCn: '覆膜纸箱', nameEn: 'PF' },
  { code: 'RBC', nameCn: '单件', nameEn: 'RBC' },
  { code: 'POUND', nameCn: '磅', nameEn: 'Pound' },
  { code: 'BX', nameCn: '大盒', nameEn: 'BX' },
  { code: 'IRONCANS', nameCn: '铁罐', nameEn: 'IRONCANS' },
  { code: 'LITTLEBOTTLES', nameCn: '小瓶', nameEn: 'LITTLEBOTTLES' },
  { code: 'BUNDLES', nameCn: '捆', nameEn: 'BUNDLES' },
  { code: 'BIG_BAG', nameCn: '大袋', nameEn: 'Big Bag' },
  { code: 'LITTLE_BAG', nameCn: '小袋', nameEn: 'Little Bag' },
  { code: 'IRONCARTONS', nameCn: '铁箱', nameEn: 'IRONCARTONS' },
  { code: 'TANK_CYLINDRICAL', nameCn: 'CLND罐', nameEn: 'TANK CYLINDRICAL' },
  { code: 'REEL', nameCn: '卷轴', nameEn: 'REEL' },
  { code: 'BIGBOTTLES', nameCn: '大瓶', nameEn: 'BIGBOTTLES' },
  { code: 'EMPTYBOTTLES', nameCn: '空瓶', nameEn: 'EMPTYBOTTLES' },
  { code: 'WOODEN_CASE', nameCn: '木箱', nameEn: 'WOODEN CASE' },
  { code: 'UNIT', nameCn: '单位', nameEn: 'UNIT' },
  { code: 'IBC_TANKS', nameCn: 'IBC罐', nameEn: 'IBC TANKS' },
  { code: 'TOTE', nameCn: 'Tote罐', nameEn: 'Tote' },
  { code: 'TANK', nameCn: '罐箱', nameEn: 'TANK' },
  { code: 'TIN', nameCn: '听', nameEn: 'Tin' },
  { code: 'OHT', nameCn: 'OT包', nameEn: 'OHT' },
];

const goodsStatuses = [
  { code: 'GOOD', name: '良好', allocatable: true },
  { code: 'SCRAPPED', name: '报废', allocatable: false },
  { code: 'DEFORMED', name: '变形', allocatable: false },
  { code: 'INSPECT', name: '查验', allocatable: false },
  { code: 'RESEALED', name: '二次封箱', allocatable: false },
  { code: 'SEALED', name: '封存', allocatable: false },
  { code: 'REPACKED', name: '改包装', allocatable: false },
  { code: 'EXPIRED', name: '过期', allocatable: false },
  { code: 'REMNANT', name: '零头', allocatable: true },
  { code: 'INNER_GOOD_OUTER_BROKEN', name: '内好外破', allocatable: false },
  { code: 'INNER_BROKEN_OUTER_GOOD', name: '内破外好', allocatable: false },
  { code: 'DAMAGED', name: '破损', allocatable: false },
  { code: 'TOTALLY_BROKEN', name: '全破', allocatable: false },
  { code: 'RELEASED', name: '释放', allocatable: true },
  { code: 'LEAKAGE', name: '渗漏', allocatable: false },
  { code: 'HANDWRITTEN_BATCH', name: '手写批号', allocatable: false },
  { code: 'RUST', name: '生锈', allocatable: false },
  { code: 'RETURNED', name: '退货', allocatable: false },
  { code: 'CONTAMINATED', name: '污染', allocatable: false },
  { code: 'NO_LID', name: '无桶盖', allocatable: false },
  { code: 'DESTROYED', name: '销毁', allocatable: false },
  { code: 'ABNORMAL', name: '异常', allocatable: false },
  { code: 'SAMPLE', name: '样品', allocatable: false },
  { code: 'HEAT_SEALED', name: '已热封', allocatable: true },
  { code: 'DIRTY', name: '脏污', allocatable: false },
  { code: 'SAMPLING', name: '取样', allocatable: false },
  { code: 'PENDING', name: '待处理', allocatable: false },
  { code: 'BLOCK', name: 'BLOCK', allocatable: false },
  { code: 'NORMAL', name: '正常', allocatable: true },
  { code: 'BROKEN', name: '损坏', allocatable: false },
  { code: 'DEFORMED_L1', name: '一级变形', allocatable: false },
  { code: 'DEFORMED_L2', name: '二级变形', allocatable: false },
  { code: 'DEFORMED_L3', name: '三级变形', allocatable: false },
  { code: 'QUARANTINE', name: '隔离', allocatable: false },
  { code: 'LABEL_ABNORMAL', name: '标签异常', allocatable: false },
  { code: 'LID_ABNORMAL', name: '桶盖异常', allocatable: false },
  { code: 'SENT_BACK', name: '退回', allocatable: false },
  { code: 'RECALL', name: '召回', allocatable: false },
  { code: 'PENDING_QC', name: '待质检', allocatable: false },
  { code: 'REWORK', name: 'REWORK', allocatable: false },
  { code: 'QUALIFIED', name: '合格品', allocatable: true },
];

const legacyRoles = [
  { code: 'ADMIN', name: '系统管理员' },
  { code: 'CLERK', name: '文员' },
  { code: 'RECEIVER', name: '收货员' },
  { code: 'PUTAWAY', name: '上架员' },
  { code: 'PICKER', name: '拣货员' },
  { code: 'VERIFIER', name: '复核员' },
];

async function main() {
  for (const item of cargoTypes) {
    await prisma.dictCargoType.upsert({ where: { code: item.code }, update: { name: item.name }, create: item });
  }
  for (const item of packagingTypes) {
    await prisma.dictPackagingType.upsert({ where: { code: item.code }, update: { nameCn: item.nameCn, nameEn: item.nameEn }, create: item });
  }
  for (const item of goodsStatuses) {
    await prisma.dictGoodsStatus.upsert({ where: { code: item.code }, update: { name: item.name, allocatable: item.allocatable }, create: item });
  }
  for (const item of legacyRoles) {
    await prisma.role.upsert({ where: { code: item.code }, update: { name: item.name }, create: item });
  }

  const { seedAuth } = await import('./seed-auth');
  await seedAuth(prisma);

  // Link existing SKUs to customers for inbound order filtering demo
  const customers = await prisma.customer.findMany({ where: { isActive: true }, take: 20 });
  const skus = await prisma.sku.findMany({ where: { isActive: true }, take: 100 });
  for (const customer of customers) {
    for (const sku of skus.filter((s) => s.ownerId === customer.ownerId)) {
      await prisma.customerSku.upsert({
        where: { customerId_skuId: { customerId: customer.id, skuId: sku.id } },
        update: {},
        create: { customerId: customer.id, skuId: sku.id },
      });
    }
  }

  console.log(`Seed: ${cargoTypes.length} cargo, ${packagingTypes.length} packaging, ${goodsStatuses.length} goods status`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(async () => { await prisma.$disconnect(); });
