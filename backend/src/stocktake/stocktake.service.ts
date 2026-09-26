import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.module';
import { DataScopeService } from '../auth/data-scope.service';
import {
  INVENTORY_SERVICE,
  InventoryService,
} from '../inventory/inventory.service.interface';
import {
  AdjustmentStatus,
  STOCKTAKE_REF_TYPE,
  StocktakeStatus,
  StocktakeType,
} from './stocktake.constants';
import {
  CompleteStocktakeDto,
  CountStocktakeDto,
  CreateStocktakeDto,
  StocktakeListQueryDto,
  StocktakeScopeDto,
} from './dto/stocktake.dto';

function genNo(prefix: string): string {
  const d = new Date();
  const ymd =
    `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}` +
    `${String(d.getDate()).padStart(2, '0')}`;
  const rnd = Math.floor(Math.random() * 9000 + 1000);
  return `${prefix}${ymd}${rnd}`;
}

function dec(n: Prisma.Decimal | number | null | undefined): number {
  if (n == null) return 0;
  return typeof n === 'number' ? n : n.toNumber();
}

@Injectable()
export class StocktakeService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(INVENTORY_SERVICE)
    private readonly inventory: InventoryService,
    private readonly dataScope: DataScopeService,
  ) {}

  async list(query: StocktakeListQueryDto) {
    const where: Prisma.StocktakeWhereInput = {
      ...this.dataScope.ownerWhere(query.ownerId),
    };
    if (query.status) where.status = query.status;
    if (query.type) where.type = query.type;

    const rows = await this.prisma.stocktake.findMany({
      where,
      include: {
        lines: { orderBy: { id: 'asc' } },
        adjustments: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    return { data: rows };
  }

  async get(id: string) {
    const row = await this.loadStocktake(id);
    return { data: row };
  }

  async create(dto: CreateStocktakeDto) {
    this.dataScope.assertOwner(dto.ownerId);
    const owner = await this.prisma.owner.findUnique({
      where: { id: dto.ownerId },
    });
    if (!owner?.isActive) {
      throw new BadRequestException('货主不存在或已停用');
    }

    const types = Object.values(StocktakeType);
    if (!types.includes(dto.type as (typeof types)[number])) {
      throw new BadRequestException(
        `盘点类型无效，允许: ${types.join(', ')}`,
      );
    }

    await this.assertNoActiveFullFreeze(dto.ownerId, dto.warehouseId);

    const stocktake = await this.prisma.stocktake.create({
      data: {
        ownerId: dto.ownerId,
        warehouseId: dto.warehouseId,
        stocktakeNo: genNo('ST'),
        type: dto.type,
        status: StocktakeStatus.DRAFT,
        freezeAllocation: dto.type === StocktakeType.FULL,
      },
    });

    if (dto.type === StocktakeType.SIMPLE) {
      await this.generateSimpleLines(stocktake.id, dto.ownerId, dto.warehouseId, dto.scope);
    } else if (dto.type === StocktakeType.DYNAMIC) {
      await this.generateDynamicLines(
        stocktake.id,
        dto.ownerId,
        dto.warehouseId,
        dto.dynamicDays ?? 7,
        dto.scope,
      );
    }

    return this.get(stocktake.id);
  }

  async freeze(id: string) {
    const st = await this.getStocktakeOrThrow(id);
    if (st.type !== StocktakeType.FULL) {
      throw new BadRequestException('仅全盘需要冻结分配');
    }
    this.assertStatus(st, [StocktakeStatus.DRAFT], '冻结');

    await this.assertNoActiveFullFreeze(st.ownerId, st.warehouseId, id);

    await this.prisma.$transaction(async (tx) => {
      if (st.lines.length === 0) {
        await this.generateFullLinesTx(tx, id, st.ownerId, st.warehouseId);
      }
      await tx.stocktake.update({
        where: { id },
        data: {
          status: StocktakeStatus.FROZEN,
          freezeAllocation: true,
        },
      });
      await tx.stocktakeLine.updateMany({
        where: { stocktakeId: id },
        data: { isLocked: true },
      });
    });

    return this.get(id);
  }

  async count(id: string, dto: CountStocktakeDto) {
    const st = await this.getStocktakeOrThrow(id);
    this.assertStatus(
      st,
      [StocktakeStatus.DRAFT, StocktakeStatus.FROZEN, StocktakeStatus.COUNTING],
      '录入盘点数',
    );

    if (st.type === StocktakeType.FULL && st.status === StocktakeStatus.DRAFT) {
      throw new BadRequestException('全盘须先执行 freeze 冻结分配');
    }

    const lineMap = new Map(st.lines.map((l) => [l.id, l]));

    for (const item of dto.lines) {
      const line = lineMap.get(item.lineId);
      if (!line) {
        throw new NotFoundException(`盘点明细不存在: ${item.lineId}`);
      }
      await this.prisma.stocktakeLine.update({
        where: { id: item.lineId },
        data: { countedQty: item.countedQty },
      });
    }

    await this.prisma.stocktake.update({
      where: { id },
      data: { status: StocktakeStatus.COUNTING },
    });

    return this.get(id);
  }

  async complete(id: string, dto: CompleteStocktakeDto) {
    const st = await this.getStocktakeOrThrow(id);
    this.assertStatus(st, [StocktakeStatus.COUNTING], '完成盘点');

    const uncounted = st.lines.filter((l) => l.countedQty == null);
    if (uncounted.length > 0) {
      throw new BadRequestException(
        `尚有 ${uncounted.length} 条明细未录入实盘数`,
      );
    }

    const adjustments: Array<{
      lineId: string;
      adjustmentId: string;
      transactionId: string;
      qtyDelta: number;
    }> = [];

    for (const line of st.lines) {
      const systemQty = dec(line.systemQty);
      const countedQty = dec(line.countedQty);
      const diff = countedQty - systemQty;
      if (Math.abs(diff) < 0.000001) continue;

      if (!line.inventoryId) {
        throw new BadRequestException(
          `明细 ${line.id} 无库存关联，无法通过调整单处理盘盈`,
        );
      }

      const reasonCode = diff > 0 ? 'STOCKTAKE_GAIN' : 'STOCKTAKE_LOSS';
      const adjustment = await this.prisma.inventoryAdjustment.create({
        data: {
          ownerId: st.ownerId,
          stocktakeId: id,
          reasonCode,
          status: AdjustmentStatus.PENDING,
          approvedBy: dto.approvedBy ?? dto.operatorId ?? null,
        },
      });

      const { transactionId } = await this.inventory.adjust(
        line.inventoryId,
        diff,
        {
          ownerId: st.ownerId,
          refType: STOCKTAKE_REF_TYPE,
          refId: id,
          refLineId: line.id,
          operatorId: dto.operatorId,
          idempotencyKey: `stocktake-${id}-${line.id}`,
          remark: `盘点单 ${st.stocktakeNo}`,
          reasonCode,
        },
      );

      await this.prisma.inventoryAdjustment.update({
        where: { id: adjustment.id },
        data: { status: AdjustmentStatus.APPLIED },
      });

      adjustments.push({
        lineId: line.id,
        adjustmentId: adjustment.id,
        transactionId,
        qtyDelta: diff,
      });
    }

    await this.prisma.stocktake.update({
      where: { id },
      data: {
        status: StocktakeStatus.COMPLETED,
        freezeAllocation: false,
      },
    });

    await this.prisma.stocktakeLine.updateMany({
      where: { stocktakeId: id },
      data: { isLocked: false },
    });

    const result = await this.get(id);
    return {
      data: {
        ...result.data,
        appliedAdjustments: adjustments,
      },
    };
  }

  /** 供 outbound 等模块查询是否冻结分配 */
  async isAllocationFrozen(ownerId: string, warehouseId: string): Promise<boolean> {
    const frozen = await this.prisma.stocktake.findFirst({
      where: {
        ownerId,
        warehouseId,
        freezeAllocation: true,
        status: { in: [StocktakeStatus.FROZEN, StocktakeStatus.COUNTING] },
      },
    });
    return !!frozen;
  }

  private async generateSimpleLines(
    stocktakeId: string,
    ownerId: string,
    warehouseId: string,
    scope?: StocktakeScopeDto,
  ) {
    const inventories = await this.findScopedInventory(
      ownerId,
      warehouseId,
      scope,
    );
    await this.createLinesFromInventory(stocktakeId, inventories);
  }

  private async generateDynamicLines(
    stocktakeId: string,
    ownerId: string,
    warehouseId: string,
    dynamicDays: number,
    scope?: StocktakeScopeDto,
  ) {
    const since = new Date();
    since.setDate(since.getDate() - dynamicDays);

    const txns = await this.prisma.inventoryTransaction.findMany({
      where: {
        ownerId,
        createdAt: { gte: since },
      },
      select: { inventoryId: true, locationIdFrom: true, locationIdTo: true },
    });

    const inventoryIds = new Set<string>();
    const locationIds = new Set<string>();
    for (const t of txns) {
      if (t.inventoryId) inventoryIds.add(t.inventoryId);
      if (t.locationIdFrom) locationIds.add(t.locationIdFrom);
      if (t.locationIdTo) locationIds.add(t.locationIdTo);
    }

    const where: Prisma.InventoryWhereInput = {
      ownerId,
      warehouseId,
      qty: { gt: 0 },
      OR: [
        ...(inventoryIds.size
          ? [{ id: { in: [...inventoryIds] } }]
          : []),
        ...(locationIds.size
          ? [{ locationId: { in: [...locationIds] } }]
          : []),
      ],
    };

    if (!inventoryIds.size && !locationIds.size) {
      return;
    }

    let inventories = await this.prisma.inventory.findMany({ where });

    if (scope?.locationIds?.length) {
      const locSet = new Set(scope.locationIds);
      inventories = inventories.filter((i) => locSet.has(i.locationId));
    }
    if (scope?.skuIds?.length) {
      const skuSet = new Set(scope.skuIds);
      inventories = inventories.filter((i) => skuSet.has(i.skuId));
    }
    if (scope?.ownerMaterialNos?.length) {
      const matSet = new Set(scope.ownerMaterialNos);
      inventories = inventories.filter((i) => matSet.has(i.ownerMaterialNo));
    }

    await this.createLinesFromInventory(stocktakeId, inventories);
  }

  private async generateFullLinesTx(
    tx: Prisma.TransactionClient,
    stocktakeId: string,
    ownerId: string,
    warehouseId: string,
  ) {
    const inventories = await tx.inventory.findMany({
      where: { ownerId, warehouseId, qty: { gt: 0 } },
      orderBy: [{ locationId: 'asc' }, { ownerMaterialNo: 'asc' }],
    });

    if (!inventories.length) {
      throw new BadRequestException('仓库无库存，无法发起全盘');
    }

    await tx.stocktakeLine.createMany({
      data: inventories.map((inv) => ({
        stocktakeId,
        inventoryId: inv.id,
        locationId: inv.locationId,
        systemQty: inv.qty,
        isLocked: false,
      })),
    });
  }

  private async findScopedInventory(
    ownerId: string,
    warehouseId: string,
    scope?: StocktakeScopeDto,
  ) {
    const where: Prisma.InventoryWhereInput = {
      ownerId,
      warehouseId,
      qty: { gt: 0 },
    };
    if (scope?.locationIds?.length) {
      where.locationId = { in: scope.locationIds };
    }
    if (scope?.skuIds?.length) {
      where.skuId = { in: scope.skuIds };
    }
    if (scope?.ownerMaterialNos?.length) {
      where.ownerMaterialNo = { in: scope.ownerMaterialNos };
    }

    const rows = await this.prisma.inventory.findMany({
      where,
      orderBy: [{ locationId: 'asc' }, { ownerMaterialNo: 'asc' }],
    });

    if (!rows.length) {
      throw new BadRequestException('指定范围内无库存，无法创建盘点单');
    }
    return rows;
  }

  private async createLinesFromInventory(
    stocktakeId: string,
    inventories: Array<{
      id: string;
      locationId: string;
      qty: Prisma.Decimal;
    }>,
  ) {
    await this.prisma.stocktakeLine.createMany({
      data: inventories.map((inv) => ({
        stocktakeId,
        inventoryId: inv.id,
        locationId: inv.locationId,
        systemQty: inv.qty,
      })),
    });
  }

  private async assertNoActiveFullFreeze(
    ownerId: string,
    warehouseId: string,
    excludeId?: string,
  ) {
    const frozen = await this.prisma.stocktake.findFirst({
      where: {
        ownerId,
        warehouseId,
        freezeAllocation: true,
        status: { in: [StocktakeStatus.FROZEN, StocktakeStatus.COUNTING] },
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
    });
    if (frozen) {
      throw new ConflictException(
        `已有进行中的全盘冻结（${frozen.stocktakeNo}），请先完成或取消`,
      );
    }
  }

  private async loadStocktake(id: string) {
    const row = await this.prisma.stocktake.findUnique({
      where: { id },
      include: {
        lines: { orderBy: { id: 'asc' } },
        adjustments: true,
      },
    });
    if (!row) throw new NotFoundException('盘点单不存在');
    this.dataScope.assertOwner(row.ownerId);

    const enrichedLines = await Promise.all(
      row.lines.map(async (line) => {
        if (!line.inventoryId) return line;
        const inv = await this.prisma.inventory.findUnique({
          where: { id: line.inventoryId },
          include: {
            location: { select: { code: true } },
            sku: { select: { materialNo: true, nameCn: true } },
          },
        });
        return { ...line, inventory: inv };
      }),
    );

    return { ...row, lines: enrichedLines };
  }

  private async getStocktakeOrThrow(id: string) {
    return this.prisma.stocktake.findUnique({
      where: { id },
      include: { lines: true, adjustments: true },
    }).then((row) => {
      if (!row) throw new NotFoundException('盘点单不存在');
      this.dataScope.assertOwner(row.ownerId);
      return row;
    });
  }

  private assertStatus(
    st: { status: string },
    allowed: string[],
    action: string,
  ) {
    if (!allowed.includes(st.status)) {
      throw new BadRequestException(
        `盘点单状态 ${st.status} 不允许${action}`,
      );
    }
  }
}
