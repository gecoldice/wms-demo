import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Inventory } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.module';
import { DataScopeService } from '../auth/data-scope.service';
import { InventoryAdjustDto } from './dto/inventory-adjust.dto';
import { TitleTransferDto } from './dto/title-transfer.dto';
import {
  InventoryQueryDto,
  InventoryTransactionsQueryDto,
} from './dto/inventory-query.dto';
import { GoodsStatusValidator } from './goods-status.validator';
import { buildInventoryKeyHash } from './inventory-key.util';
import {
  InventoryChangeContext,
  InventoryDimensionDto,
  InventoryService,
} from './inventory.service.interface';

type TxClient = Prisma.TransactionClient;

const DECIMAL_ZERO = new Prisma.Decimal(0);

function toDecimal(n: number): Prisma.Decimal {
  return new Prisma.Decimal(n);
}

function assertPositiveQty(qty: number, label: string) {
  if (!Number.isFinite(qty) || qty <= 0) {
    throw new BadRequestException(`${label}必须大于 0`);
  }
}

@Injectable()
export class InventoryServiceImpl extends InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly goodsStatus: GoodsStatusValidator,
    private readonly dataScope: DataScopeService,
  ) {
    super();
  }

  async query(dto: InventoryQueryDto) {
    const page = dto.page ?? 1;
    const pageSize = Math.min(dto.pageSize ?? 20, 200);
    const where = this.buildQueryWhere(dto);
    Object.assign(where, this.dataScope.ownerWhere(dto.ownerId));

    const [total, rows] = await Promise.all([
      this.prisma.inventory.count({ where }),
      this.prisma.inventory.findMany({
        where,
        include: {
          location: true,
          sku: { select: { id: true, materialNo: true, nameCn: true, nameEn: true } },
          goodsStatus: { select: { code: true, name: true, allocatable: true } },
          warehouse: { select: { id: true, code: true, name: true } },
          zone: { select: { id: true, code: true, name: true } },
          owner: { select: { id: true, code: true, name: true } },
        },
        orderBy: [{ inboundDate: 'asc' }, { createdAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      data: rows.map((r) => this.mapInventoryRow(r)),
      total,
      page,
      pageSize,
    };
  }

  async listTransactions(dto: InventoryTransactionsQueryDto) {
    const page = dto.page ?? 1;
    const pageSize = Math.min(dto.pageSize ?? 20, 200);
    const where: Prisma.InventoryTransactionWhereInput = {
      ...this.dataScope.ownerWhere(dto.ownerId),
    };
    if (dto.inventoryId) where.inventoryId = dto.inventoryId;
    if (dto.txnType) where.txnType = dto.txnType;
    if (dto.refType) where.refType = dto.refType;
    if (dto.refId) where.refId = dto.refId;
    if (dto.createdFrom || dto.createdTo) {
      where.createdAt = {};
      if (dto.createdFrom) where.createdAt.gte = new Date(dto.createdFrom);
      if (dto.createdTo) where.createdAt.lte = new Date(dto.createdTo);
    }

    const [total, rows] = await Promise.all([
      this.prisma.inventoryTransaction.count({ where }),
      this.prisma.inventoryTransaction.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return { data: rows, total, page, pageSize };
  }

  async increase(
    dimension: InventoryDimensionDto,
    qty: number,
    ctx: InventoryChangeContext,
  ) {
    assertPositiveQty(qty, '增加数量');
    await this.goodsStatus.validate(dimension.goodsStatusCode);
    await this.assertOwnerSkuLocation(dimension);

    if (ctx.idempotencyKey) {
      const existing = await this.findTxnByIdempotency(ctx.idempotencyKey);
      if (existing?.inventoryId) {
        return {
          inventoryId: existing.inventoryId,
          transactionId: existing.id,
        };
      }
    }

    const delta = toDecimal(qty);
    const txnType = this.resolveIncreaseTxnType(ctx.refType);

    return this.prisma.$transaction(async (tx) => {
      const { inventory, created } = await this.upsertInventoryRow(
        tx,
        dimension,
        delta,
      );
      const txn = await this.writeTransaction(tx, {
        ownerId: dimension.ownerId,
        inventoryId: inventory.id,
        txnType,
        qtyDelta: delta,
        qtyBefore: created ? DECIMAL_ZERO : inventory.qty.minus(delta),
        qtyAfter: inventory.qty,
        locationIdTo: dimension.locationId,
        goodsStatusAfter: dimension.goodsStatusCode,
        ctx,
      });
      return { inventoryId: inventory.id, transactionId: txn.id };
    });
  }

  async decrease(
    inventoryId: string,
    qty: number,
    ctx: InventoryChangeContext,
  ) {
    assertPositiveQty(qty, '扣减数量');
    const delta = toDecimal(qty).negated();

    if (ctx.idempotencyKey) {
      const existing = await this.findTxnByIdempotency(ctx.idempotencyKey);
      if (existing) {
        return { transactionId: existing.id };
      }
    }

    const txnType = ctx.refType === 'PICK_TASK' ? 'PICK' : 'DECREASE';

    return this.prisma.$transaction(async (tx) => {
      const row = await this.getInventoryForOwner(tx, inventoryId, ctx.ownerId);
      await this.goodsStatus.validate(row.goodsStatusCode, {
        requireAllocatable: true,
      });
      const updated = await this.applyQtyDelta(tx, row, delta);
      const txn = await this.writeTransaction(tx, {
        ownerId: row.ownerId,
        inventoryId: row.id,
        txnType,
        qtyDelta: delta,
        qtyBefore: row.qty,
        qtyAfter: updated.qty,
        locationIdFrom: row.locationId,
        goodsStatusBefore: row.goodsStatusCode,
        goodsStatusAfter: row.goodsStatusCode,
        ctx,
      });
      return { transactionId: txn.id };
    });
  }

  async transfer(
    fromInventoryId: string,
    toDimension: Partial<InventoryDimensionDto> & { locationId: string },
    qty: number,
    ctx: InventoryChangeContext,
  ) {
    assertPositiveQty(qty, '转移数量');

    if (ctx.idempotencyKey) {
      const outKey = `${ctx.idempotencyKey}:out`;
      const existing = await this.findTxnByIdempotency(outKey);
      if (existing) {
        const inTxn = await this.findTxnByIdempotency(
          `${ctx.idempotencyKey}:in`,
        );
        return {
          fromTransactionId: existing.id,
          toTransactionId: inTxn?.id ?? existing.id,
        };
      }
    }

    const delta = toDecimal(qty);
    const txnOut = ctx.refType === 'PUTAWAY' ? 'PUTAWAY_OUT' : 'TRANSFER_OUT';
    const txnIn = ctx.refType === 'PUTAWAY' ? 'PUTAWAY_IN' : 'TRANSFER_IN';

    return this.prisma.$transaction(async (tx) => {
      const fromRow = await this.getInventoryForOwner(
        tx,
        fromInventoryId,
        ctx.ownerId,
      );
      await this.applyQtyDelta(tx, fromRow, delta.negated());

      const targetStatus =
        toDimension.goodsStatusCode ?? fromRow.goodsStatusCode;
      await this.goodsStatus.validate(targetStatus);

      const targetDim: InventoryDimensionDto = {
        ownerId: fromRow.ownerId,
        locationId: toDimension.locationId,
        skuId: toDimension.skuId ?? fromRow.skuId,
        ownerMaterialNo: toDimension.ownerMaterialNo ?? fromRow.ownerMaterialNo,
        batchNo: toDimension.batchNo ?? fromRow.batchNo ?? undefined,
        goodsStatusCode: targetStatus,
        customerOrderNo:
          toDimension.customerOrderNo ?? fromRow.customerOrderNo ?? undefined,
        cartonNo: toDimension.cartonNo ?? fromRow.cartonNo ?? undefined,
        palletBarcode:
          toDimension.palletBarcode ?? fromRow.palletBarcode ?? undefined,
        pidNo: toDimension.pidNo ?? fromRow.pidNo ?? undefined,
        bondedType: toDimension.bondedType ?? fromRow.bondedType ?? undefined,
        purchaseOrderNo:
          toDimension.purchaseOrderNo ?? fromRow.purchaseOrderNo ?? undefined,
        factoryCode: toDimension.factoryCode ?? fromRow.factoryCode ?? undefined,
        accountingNo:
          toDimension.accountingNo ?? fromRow.accountingNo ?? undefined,
        nameCn: toDimension.nameCn ?? fromRow.nameCn ?? undefined,
        nameEn: toDimension.nameEn ?? fromRow.nameEn ?? undefined,
        inboundDate: toDimension.inboundDate,
        cargoCategory:
          toDimension.cargoCategory ?? fromRow.cargoCategory ?? undefined,
        dgClass: toDimension.dgClass ?? fromRow.dgClass ?? undefined,
        sbu: toDimension.sbu ?? fromRow.sbu ?? undefined,
        ub: toDimension.ub ?? fromRow.ub ?? undefined,
        palletSlipNo:
          toDimension.palletSlipNo ?? fromRow.palletSlipNo ?? undefined,
        expiryDate: toDimension.expiryDate,
        controlType:
          toDimension.controlType ?? fromRow.controlType ?? undefined,
        customsDeclarationNo:
          toDimension.customsDeclarationNo ??
          fromRow.customsDeclarationNo ??
          undefined,
        unNo: toDimension.unNo ?? fromRow.unNo ?? undefined,
        ownerBizType:
          toDimension.ownerBizType ?? fromRow.ownerBizType ?? undefined,
        ownerCargoType:
          toDimension.ownerCargoType ?? fromRow.ownerCargoType ?? undefined,
      };

      const { inventory: toInv } = await this.upsertInventoryRow(
        tx,
        targetDim,
        delta,
      );

      const outTxn = await this.writeTransaction(tx, {
        ownerId: fromRow.ownerId,
        inventoryId: fromRow.id,
        txnType: txnOut,
        qtyDelta: delta.negated(),
        qtyBefore: fromRow.qty,
        qtyAfter: fromRow.qty.minus(delta),
        locationIdFrom: fromRow.locationId,
        locationIdTo: toDimension.locationId,
        goodsStatusBefore: fromRow.goodsStatusCode,
        goodsStatusAfter: targetStatus,
        ctx: {
          ...ctx,
          idempotencyKey: ctx.idempotencyKey
            ? `${ctx.idempotencyKey}:out`
            : undefined,
          remark: ctx.remark ?? 'transfer-out',
        },
      });

      const inTxn = await this.writeTransaction(tx, {
        ownerId: fromRow.ownerId,
        inventoryId: toInv.id,
        txnType: txnIn,
        qtyDelta: delta,
        qtyBefore: toInv.qty.minus(delta),
        qtyAfter: toInv.qty,
        locationIdFrom: fromRow.locationId,
        locationIdTo: toDimension.locationId,
        goodsStatusBefore: fromRow.goodsStatusCode,
        goodsStatusAfter: targetStatus,
        ctx: {
          ...ctx,
          idempotencyKey: ctx.idempotencyKey
            ? `${ctx.idempotencyKey}:in`
            : undefined,
          remark: ctx.remark ?? 'transfer-in',
        },
      });

      return {
        fromTransactionId: outTxn.id,
        toTransactionId: inTxn.id,
      };
    });
  }

  async adjust(
    inventoryId: string,
    qtyDelta: number,
    ctx: InventoryChangeContext & { reasonCode: string },
  ) {
    if (!Number.isFinite(qtyDelta) || qtyDelta === 0) {
      throw new BadRequestException('调整数量不能为 0');
    }

    if (ctx.idempotencyKey) {
      const existing = await this.findTxnByIdempotency(ctx.idempotencyKey);
      if (existing) {
        return { transactionId: existing.id };
      }
    }

    const delta = toDecimal(qtyDelta);
    const remark = [ctx.remark, `reason:${ctx.reasonCode}`]
      .filter(Boolean)
      .join('; ');

    return this.prisma.$transaction(async (tx) => {
      const row = await this.getInventoryForOwner(tx, inventoryId, ctx.ownerId);
      if (qtyDelta < 0) {
        await this.goodsStatus.validate(row.goodsStatusCode, {
          requireAllocatable: true,
        });
      }
      const updated = await this.applyQtyDelta(tx, row, delta);
      const txn = await this.writeTransaction(tx, {
        ownerId: row.ownerId,
        inventoryId: row.id,
        txnType: 'ADJUST',
        qtyDelta: delta,
        qtyBefore: row.qty,
        qtyAfter: updated.qty,
        locationIdFrom: row.locationId,
        goodsStatusBefore: row.goodsStatusCode,
        goodsStatusAfter: row.goodsStatusCode,
        ctx: { ...ctx, remark },
      });
      return { transactionId: txn.id };
    });
  }

  async adjustFromDto(dto: InventoryAdjustDto) {
    this.dataScope.assertOwner(dto.ownerId);
    return this.adjust(dto.inventoryId, dto.qtyDelta, {
      ownerId: dto.ownerId,
      refType: dto.refType ?? 'ADJUSTMENT',
      refId: dto.refId ?? dto.inventoryId,
      refLineId: dto.refLineId,
      operatorId: dto.operatorId ?? this.dataScope.actorId(),
      idempotencyKey: dto.idempotencyKey,
      remark: dto.remark,
      reasonCode: dto.reasonCode,
    });
  }

  async freezeInventory(dto: {
    ownerId: string;
    inventoryId: string;
    remark?: string;
    idempotencyKey?: string;
  }) {
    return this.setFrozenStatus(dto, 'BLOCK', 'FREEZE');
  }

  async unfreezeInventory(dto: {
    ownerId: string;
    inventoryId: string;
    remark?: string;
    idempotencyKey?: string;
  }) {
    return this.setFrozenStatus(dto, 'GOOD', 'UNFREEZE');
  }

  private async setFrozenStatus(
    dto: {
      ownerId: string;
      inventoryId: string;
      remark?: string;
      idempotencyKey?: string;
    },
    targetStatus: string,
    action: 'FREEZE' | 'UNFREEZE',
  ) {
    this.dataScope.assertOwner(dto.ownerId);
    const key = dto.idempotencyKey ?? `${action.toLowerCase()}-${dto.inventoryId}`;
    const existing = await this.findTxnByIdempotency(key);
    if (existing) return { transactionId: existing.id };

    return this.prisma.$transaction(async (tx) => {
      const row = await this.getInventoryForOwner(tx, dto.inventoryId, dto.ownerId);
      if (row.goodsStatusCode === targetStatus) {
        const txn = await this.writeTransaction(tx, {
          ownerId: row.ownerId,
          inventoryId: row.id,
          txnType: action,
          qtyDelta: DECIMAL_ZERO,
          qtyBefore: row.qty,
          qtyAfter: row.qty,
          locationIdFrom: row.locationId,
          goodsStatusBefore: row.goodsStatusCode,
          goodsStatusAfter: targetStatus,
          ctx: {
            ownerId: row.ownerId,
            refType: action,
            refId: row.id,
            operatorId: this.dataScope.actorId(),
            idempotencyKey: key,
            remark: dto.remark,
          },
        });
        return { transactionId: txn.id };
      }
      await this.goodsStatus.validate(targetStatus);
      const nextHash = buildInventoryKeyHash({
        ownerId: row.ownerId,
        locationId: row.locationId,
        ownerMaterialNo: row.ownerMaterialNo,
        batchNo: row.batchNo,
        goodsStatusCode: targetStatus,
        customerOrderNo: row.customerOrderNo,
        cartonNo: row.cartonNo,
        palletBarcode: row.palletBarcode,
        pidNo: row.pidNo,
        bondedType: row.bondedType,
        purchaseOrderNo: row.purchaseOrderNo,
        factoryCode: row.factoryCode,
        accountingNo: row.accountingNo,
      });
      const updated = await tx.inventory.update({
        where: { id: row.id },
        data: {
          goodsStatusCode: targetStatus,
          inventoryKeyHash: nextHash,
          version: { increment: 1 },
        },
      });
      await tx.inventoryFreezeLog.create({
        data: {
          inventoryId: row.id,
          ownerId: row.ownerId,
          warehouseId: row.warehouseId,
          reason: dto.remark ?? action,
          sourceType: 'INVENTORY',
          sourceId: row.id,
          action,
          operatorId: this.dataScope.actorId(),
        },
      });
      const txn = await this.writeTransaction(tx, {
        ownerId: row.ownerId,
        inventoryId: row.id,
        txnType: action,
        qtyDelta: DECIMAL_ZERO,
        qtyBefore: row.qty,
        qtyAfter: updated.qty,
        locationIdFrom: row.locationId,
        goodsStatusBefore: row.goodsStatusCode,
        goodsStatusAfter: targetStatus,
        ctx: {
          ownerId: row.ownerId,
          refType: action,
          refId: row.id,
          operatorId: this.dataScope.actorId(),
          idempotencyKey: key,
          remark: dto.remark,
        },
      });
      return { transactionId: txn.id };
    });
  }

  private buildQueryWhere(dto: InventoryQueryDto): Prisma.InventoryWhereInput {
    const where: Prisma.InventoryWhereInput = {};

    const eq = (field: keyof Prisma.InventoryWhereInput, val?: string) => {
      if (val?.trim()) (where as Record<string, unknown>)[field] = val.trim();
    };
    const contains = (field: string, val?: string) => {
      if (val?.trim()) {
        (where as Record<string, unknown>)[field] = {
          contains: val.trim(),
          mode: 'insensitive',
        };
      }
    };

    eq('customerOrderNo', dto.customerOrderNo);
    eq('ownerMaterialNo', dto.ownerMaterialNo);
    eq('batchNo', dto.batchNo);
    contains('nameCn', dto.nameCn);
    contains('nameEn', dto.nameEn);
    if (dto.inboundDate) where.inboundDate = new Date(dto.inboundDate);
    eq('cargoCategory', dto.cargoCategory);
    eq('dgClass', dto.dgClass);
    if (dto.goodsStatus) where.goodsStatusCode = dto.goodsStatus;
    eq('sbu', dto.sbu);
    eq('ub', dto.ub);
    eq('purchaseOrderNo', dto.purchaseOrderNo);
    eq('factoryCode', dto.factoryCode);
    eq('pidNo', dto.pidNo);
    eq('bondedType', dto.bondedType);
    eq('palletSlipNo', dto.palletSlipNo);
    eq('palletBarcode', dto.palletBarcode);
    eq('cartonNo', dto.cartonNo);
    eq('accountingNo', dto.accountingNo);
    if (dto.expiryDate) where.expiryDate = new Date(dto.expiryDate);
    eq('controlType', dto.controlType);
    eq('customsDeclarationNo', dto.customsDeclarationNo);
    eq('unNo', dto.unNo);
    eq('ownerBizType', dto.ownerBizType);
    eq('ownerCargoType', dto.ownerCargoType);
    if (dto.locationId) where.locationId = dto.locationId;
    if (dto.skuId) where.skuId = dto.skuId;

    if (dto.locationCode?.trim()) {
      where.location = {
        code: { contains: dto.locationCode.trim(), mode: 'insensitive' },
      };
    }
    if (dto.warehouseName?.trim()) {
      where.warehouse = {
        name: { contains: dto.warehouseName.trim(), mode: 'insensitive' },
      };
    }
    if (dto.zoneName?.trim()) {
      where.zone = {
        name: { contains: dto.zoneName.trim(), mode: 'insensitive' },
      };
    }

    return where;
  }

  private mapInventoryRow(
    r: Inventory & {
      location: { code: string };
      sku: { materialNo: string; nameCn: string; nameEn: string };
      goodsStatus: { code: string; name: string; allocatable: boolean };
      warehouse: { code: string; name: string } | null;
      zone: { code: string; name: string } | null;
      owner: { code: string; name: string };
    },
  ) {
    return {
      id: r.id,
      ownerId: r.ownerId,
      ownerCode: r.owner.code,
      ownerName: r.owner.name,
      locationId: r.locationId,
      locationCode: r.location.code,
      skuId: r.skuId,
      materialNo: r.sku.materialNo,
      qty: r.qty.toString(),
      version: r.version,
      goodsStatusCode: r.goodsStatusCode,
      goodsStatusName: r.goodsStatus.name,
      allocatable: this.goodsStatus.isAllocatable(
        r.goodsStatusCode,
        r.goodsStatus.allocatable,
      ),
      customerOrderNo: r.customerOrderNo,
      ownerMaterialNo: r.ownerMaterialNo,
      batchNo: r.batchNo,
      nameCn: r.nameCn,
      nameEn: r.nameEn,
      inboundDate: r.inboundDate,
      warehouseName: r.warehouse?.name,
      zoneName: r.zone?.name,
      cargoCategory: r.cargoCategory,
      dgClass: r.dgClass,
      sbu: r.sbu,
      ub: r.ub,
      purchaseOrderNo: r.purchaseOrderNo,
      factoryCode: r.factoryCode,
      pidNo: r.pidNo,
      bondedType: r.bondedType,
      palletSlipNo: r.palletSlipNo,
      palletBarcode: r.palletBarcode,
      cartonNo: r.cartonNo,
      accountingNo: r.accountingNo,
      expiryDate: r.expiryDate,
      controlType: r.controlType,
      customsDeclarationNo: r.customsDeclarationNo,
      unNo: r.unNo,
      ownerBizType: r.ownerBizType,
      ownerCargoType: r.ownerCargoType,
      updatedAt: r.updatedAt,
    };
  }

  private async assertOwnerSkuLocation(dim: InventoryDimensionDto) {
    const [owner, sku, location] = await Promise.all([
      this.prisma.owner.findUnique({ where: { id: dim.ownerId } }),
      this.prisma.sku.findUnique({ where: { id: dim.skuId } }),
      this.prisma.location.findUnique({
        where: { id: dim.locationId },
        include: { zone: true },
      }),
    ]);
    if (!owner?.isActive) {
      throw new BadRequestException('货主不存在或已停用');
    }
    if (!sku || sku.ownerId !== dim.ownerId) {
      throw new BadRequestException('SKU 与货主不匹配');
    }
    if (sku.materialNo !== dim.ownerMaterialNo) {
      throw new BadRequestException('货主物料号与 SKU 不一致');
    }
    if (!location?.isActive) {
      throw new BadRequestException('库位不存在或已停用');
    }
    return { owner, sku, location };
  }

  private async upsertInventoryRow(
    tx: TxClient,
    dimension: InventoryDimensionDto,
    delta: Prisma.Decimal,
  ) {
    const { sku, location } = await this.assertOwnerSkuLocation(dimension);
    const skuDg = await tx.sku.findUnique({
      where: { id: dimension.skuId },
      include: { dgAttributes: true },
    });
    const hash = buildInventoryKeyHash({
      ownerId: dimension.ownerId,
      locationId: dimension.locationId,
      ownerMaterialNo: dimension.ownerMaterialNo,
      batchNo: dimension.batchNo,
      goodsStatusCode: dimension.goodsStatusCode,
      customerOrderNo: dimension.customerOrderNo,
      cartonNo: dimension.cartonNo,
      palletBarcode: dimension.palletBarcode,
      pidNo: dimension.pidNo,
      bondedType: dimension.bondedType,
      purchaseOrderNo: dimension.purchaseOrderNo,
      factoryCode: dimension.factoryCode,
      accountingNo: dimension.accountingNo,
    });

    const existing = await tx.inventory.findUnique({
      where: { inventoryKeyHash: hash },
    });

    if (existing) {
      if (existing.ownerId !== dimension.ownerId) {
        throw new BadRequestException('多货主隔离：库存记录货主不匹配');
      }
      const updated = await this.applyQtyDelta(tx, existing, delta);
      return { inventory: updated, created: false };
    }

    const newQty = delta;
    if (newQty.lt(DECIMAL_ZERO)) {
      throw new BadRequestException('禁止负库存：无法创建负库存记录');
    }

    const inboundDate = dimension.inboundDate
      ? new Date(dimension.inboundDate as string)
      : new Date();
    const expiryDate = dimension.expiryDate
      ? new Date(dimension.expiryDate as string)
      : undefined;

    const created = await tx.inventory.create({
      data: {
        ownerId: dimension.ownerId,
        locationId: dimension.locationId,
        skuId: dimension.skuId,
        qty: newQty,
        version: 0,
        inventoryKeyHash: hash,
        customerOrderNo: dimension.customerOrderNo ?? null,
        ownerMaterialNo: dimension.ownerMaterialNo,
        batchNo: dimension.batchNo ?? null,
        nameCn: dimension.nameCn ?? sku.nameCn,
        nameEn: dimension.nameEn ?? sku.nameEn,
        inboundDate,
        zoneId: location.zoneId,
        warehouseId: await this.resolveWarehouseId(tx, location.zoneId),
        cargoCategory: dimension.cargoCategory ?? sku.cargoTypeCode,
        dgClass: dimension.dgClass ?? skuDg?.dgAttributes?.dgClass ?? null,
        goodsStatusCode: dimension.goodsStatusCode,
        sbu: dimension.sbu ?? null,
        ub: dimension.ub ?? null,
        purchaseOrderNo: dimension.purchaseOrderNo ?? null,
        factoryCode: dimension.factoryCode ?? null,
        pidNo: dimension.pidNo ?? null,
        bondedType: dimension.bondedType ?? null,
        palletSlipNo: dimension.palletSlipNo ?? null,
        palletBarcode: dimension.palletBarcode ?? null,
        cartonNo: dimension.cartonNo ?? null,
        accountingNo: dimension.accountingNo ?? null,
        expiryDate: expiryDate ?? null,
        controlType: dimension.controlType ?? null,
        customsDeclarationNo: dimension.customsDeclarationNo ?? null,
        unNo: dimension.unNo ?? null,
        ownerBizType: dimension.ownerBizType ?? null,
        ownerCargoType: dimension.ownerCargoType ?? null,
      },
    });

    return { inventory: created, created: true };
  }

  private async resolveWarehouseId(
    tx: TxClient,
    zoneId: string,
  ): Promise<string | null> {
    const zone = await tx.zone.findUnique({
      where: { id: zoneId },
      include: { compartment: true },
    });
    return zone?.compartment?.warehouseId ?? null;
  }

  private async applyQtyDelta(
    tx: TxClient,
    row: Inventory,
    delta: Prisma.Decimal,
    expectedVersion?: number,
  ): Promise<Inventory> {
    const newQty = row.qty.plus(delta);
    if (newQty.lt(DECIMAL_ZERO)) {
      throw new BadRequestException(
        `禁止负库存：当前 ${row.qty}，变动 ${delta}`,
      );
    }

    const version = expectedVersion ?? row.version;
    const result = await tx.inventory.updateMany({
      where: { id: row.id, version },
      data: { qty: newQty, version: version + 1 },
    });

    if (result.count === 0) {
      throw new ConflictException(
        '乐观锁冲突：库存已被其他操作更新，请刷新后重试',
      );
    }

    return tx.inventory.findUniqueOrThrow({ where: { id: row.id } });
  }

  private async getInventoryForOwner(
    tx: TxClient,
    inventoryId: string,
    ownerId: string,
  ): Promise<Inventory> {
    const row = await tx.inventory.findUnique({ where: { id: inventoryId } });
    if (!row) {
      throw new NotFoundException('库存记录不存在');
    }
    if (row.ownerId !== ownerId) {
      throw new ForbiddenException('超出货主数据范围');
    }
    return row;
  }

  private async findTxnByIdempotency(key: string) {
    return this.prisma.inventoryTransaction.findUnique({
      where: { idempotencyKey: key },
    });
  }

  private resolveIncreaseTxnType(refType: string): string {
    if (refType === 'RECEIVE_LINE') return 'RECEIVE';
    if (refType === 'PUTAWAY') return 'PUTAWAY_IN';
    return 'INCREASE';
  }

  async listTitleTransfers(ownerId?: string) {
    const filter = this.dataScope.ownerWhere(ownerId);
    const ownerClause = filter.ownerId
      ? { OR: [{ fromOwnerId: filter.ownerId }, { toOwnerId: filter.ownerId }] }
      : undefined;
    return this.prisma.titleTransfer.findMany({
      where: ownerClause,
      include: {
        fromOwner: true,
        toOwner: true,
        customer: true,
        inventory: { include: { sku: true, location: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async transferTitle(dto: TitleTransferDto) {
    this.dataScope.assertOwners([dto.fromOwnerId, dto.toOwnerId]);
    if (dto.fromOwnerId === dto.toOwnerId) {
      throw new BadRequestException('转出货主与转入货主不能相同');
    }
    const qty = toDecimal(dto.qty);
    const row = await this.prisma.inventory.findUnique({
      where: { id: dto.inventoryId },
      include: { sku: true },
    });
    if (!row) throw new BadRequestException('库存记录不存在');
    if (row.ownerId !== dto.fromOwnerId) {
      throw new BadRequestException('库存货主与转出方不一致');
    }
    if (row.qty.lt(qty)) {
      throw new BadRequestException('转移数量超过可用库存');
    }
    const targetSku = await this.prisma.sku.findFirst({
      where: { ownerId: dto.toOwnerId, materialNo: row.ownerMaterialNo },
    });
    if (!targetSku) {
      throw new BadRequestException(
        `目标货主未维护 SKU「${row.ownerMaterialNo}」，请先在目标货主下创建 SKU`,
      );
    }

    const transferNo = `TT-${Date.now()}`;
    return this.prisma.$transaction(async (tx) => {
      await this.applyQtyDelta(tx, row, qty.negated());

      const targetDim = {
        ownerId: dto.toOwnerId,
        locationId: row.locationId,
        skuId: targetSku.id,
        ownerMaterialNo: row.ownerMaterialNo,
        batchNo: row.batchNo ?? undefined,
        goodsStatusCode: row.goodsStatusCode,
        customerOrderNo: row.customerOrderNo ?? undefined,
        cartonNo: row.cartonNo ?? undefined,
        palletBarcode: row.palletBarcode ?? undefined,
        nameCn: row.nameCn ?? undefined,
        nameEn: row.nameEn ?? undefined,
        warehouseId: row.warehouseId ?? undefined,
        zoneId: row.zoneId ?? undefined,
      };
      const { inventory: toInv } = await this.upsertInventoryRow(tx, targetDim, qty);

      const record = await tx.titleTransfer.create({
        data: {
          transferNo,
          inventoryId: row.id,
          fromOwnerId: dto.fromOwnerId,
          toOwnerId: dto.toOwnerId,
          customerId: dto.customerId ?? null,
          qty,
          batchNo: row.batchNo,
          remark: dto.remark,
        },
        include: { fromOwner: true, toOwner: true, customer: true },
      });

      await this.writeTransaction(tx, {
        ownerId: dto.fromOwnerId,
        inventoryId: row.id,
        txnType: 'TITLE_TRANSFER_OUT',
        qtyDelta: qty.negated(),
        qtyBefore: row.qty,
        qtyAfter: row.qty.minus(qty),
        locationIdFrom: row.locationId,
        goodsStatusBefore: row.goodsStatusCode,
        goodsStatusAfter: row.goodsStatusCode,
        ctx: { ownerId: dto.fromOwnerId, refType: 'TITLE_TRANSFER', refId: record.id, remark: dto.remark },
      });
      await this.writeTransaction(tx, {
        ownerId: dto.toOwnerId,
        inventoryId: toInv.id,
        txnType: 'TITLE_TRANSFER_IN',
        qtyDelta: qty,
        qtyBefore: toInv.qty.minus(qty),
        qtyAfter: toInv.qty,
        locationIdTo: row.locationId,
        goodsStatusBefore: row.goodsStatusCode,
        goodsStatusAfter: row.goodsStatusCode,
        ctx: { ownerId: dto.toOwnerId, refType: 'TITLE_TRANSFER', refId: record.id, remark: dto.remark },
      });

      return record;
    });
  }

  private async writeTransaction(
    tx: TxClient,
    args: {
      ownerId: string;
      inventoryId: string;
      txnType: string;
      qtyDelta: Prisma.Decimal;
      qtyBefore: Prisma.Decimal;
      qtyAfter: Prisma.Decimal;
      locationIdFrom?: string;
      locationIdTo?: string;
      goodsStatusBefore?: string;
      goodsStatusAfter?: string;
      ctx: InventoryChangeContext;
    },
  ) {
    return tx.inventoryTransaction.create({
      data: {
        ownerId: args.ownerId,
        inventoryId: args.inventoryId,
        txnType: args.txnType,
        qtyDelta: args.qtyDelta,
        qtyBefore: args.qtyBefore,
        qtyAfter: args.qtyAfter,
        locationIdFrom: args.locationIdFrom ?? null,
        locationIdTo: args.locationIdTo ?? null,
        goodsStatusBefore: args.goodsStatusBefore ?? null,
        goodsStatusAfter: args.goodsStatusAfter ?? null,
        refType: args.ctx.refType,
        refId: args.ctx.refId,
        refLineId: args.ctx.refLineId ?? null,
        idempotencyKey: args.ctx.idempotencyKey ?? null,
        operatorId: args.ctx.operatorId ?? null,
        remark: args.ctx.remark ?? null,
      },
    });
  }
}
