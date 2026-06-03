import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const total = await prisma.unitDefinition.count();
  const byCat = await prisma.unitDefinition.groupBy({
    by: ['category'],
    _count: { id: true },
  });
  const sample = await prisma.unitDefinition.findMany({
    take: 3,
    orderBy: { unitCode: 'asc' },
    select: { unitCode: true, unitSymbol: true, nameCn: true, category: true, subCategory: true },
  });
  console.log('total', total);
  console.log('byCategory', byCat);
  console.log('sample', sample);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
