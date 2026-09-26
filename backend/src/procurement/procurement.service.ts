import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.module';
import { DataScopeService } from '../auth/data-scope.service';
import { WorkflowService } from '../workflow/workflow.service';
import { EmailService } from './email.service';
import {
  CreateMaterialCategoryDto,
  CreateMaterialDto,
  CreateMaterialReceiptDto,
  CreateOrderMaterialLineDto,
  CreatePurchaseRequestDto,
  UpdateMaterialCategoryDto,
  UpdateMaterialDto,
} from './dto/procurement.dto';

const PRESET_CATEGORIES: { code: string; name: string; children?: { code: string; name: string }[] }[] = [
  { code: 'PKG', name: '包装材料', children: [
    { code: 'PKG-BOX', name: '纸箱' },
    { code: 'PKG-FILM', name: '缠绕膜' },
    { code: 'PKG-BUBBLE', name: '气泡袋' },
    { code: 'PKG-PALLET', name: '托盘' },
  ]},
  { code: 'LBL', name: '标识耗材', children: [
    { code: 'LBL-PAPER', name: '标签纸' },
    { code: 'LBL-RIBBON', name: '条码色带' },
  ]},
  { code: 'PPE', name: '劳保用品', children: [
    { code: 'PPE-GLOVE', name: '手套' },
    { code: 'PPE-MASK', name: '口罩' },
    { code: 'PPE-HELMET', name: '安全帽' },
  ]},
  { code: 'OFF', name: '办公耗材', children: [
    { code: 'OFF-PAPER', name: '打印纸' },
    { code: 'OFF-INK', name: '墨盒' },
  ]},
  { code: 'SPARE', name: '设备备件', children: [
    { code: 'SPARE-FORK', name: '叉车配件' },
    { code: 'SPARE-BELT', name: '输送带配件' },
  ]},
  { code: 'OTHER', name: '其他' },
];

@Injectable()
export class ProcurementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly workflow: WorkflowService,
    private readonly dataScope: DataScopeService,
  ) {}

  private async defaultOwnerId() {
    const ids = this.dataScope.allowedOwnerIds();
    const owner = await this.prisma.owner.findFirst({
      where: ids ? { id: { in: ids } } : undefined,
      orderBy: { code: 'asc' },
    });
    if (!owner) throw new BadRequestException('系统中尚无客户/货主，请先在客户档案中创建客户');
    this.dataScope.assertOwner(owner.id);
    return owner.id;
  }

  private dec(n: number | Prisma.Decimal) {
    return Number(n);
  }

  private async generateMaterialCode(ownerId: string) {
    const count = await this.prisma.procurementMaterial.count({ where: { ownerId } });
    return `M${String(count + 1).padStart(4, '0')}`;
  }

  private async generateReceiptNo() {
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const prefix = `MR-${today}-`;
    const count = await this.prisma.materialReceipt.count({
      where: { receiptNo: { startsWith: prefix } },
    });
    return `${prefix}${String(count + 1).padStart(3, '0')}`;
  }

  private async generateRequestNo() {
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const prefix = `MPR-${today}-`;
    const count = await this.prisma.materialPurchaseRequest.count({
      where: { requestNo: { startsWith: prefix } },
    });
    return `${prefix}${String(count + 1).padStart(3, '0')}`;
  }

  private async generateApprovalBatchNo() {
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const prefix = `MA-${today}-`;
    const count = await this.prisma.materialApproval.count({
      where: { batchNo: { startsWith: prefix } },
    });
    return `${prefix}${String(count + 1).padStart(3, '0')}`;
  }

  async seedPresetCategories(ownerId?: string) {
    const oid = ownerId ?? (await this.defaultOwnerId());
    const existing = await this.prisma.materialCategory.count({ where: { ownerId: oid } });
    if (existing > 0) return { seeded: 0 };

    let seeded = 0;
    for (let i = 0; i < PRESET_CATEGORIES.length; i++) {
      const cat = PRESET_CATEGORIES[i];
      const parent = await this.prisma.materialCategory.create({
        data: {
          ownerId: oid,
          code: cat.code,
          name: cat.name,
          level: 1,
          sortOrder: i,
        },
      });
      seeded++;
      if (cat.children) {
        for (let j = 0; j < cat.children.length; j++) {
          const child = cat.children[j];
          await this.prisma.materialCategory.create({
            data: {
              ownerId: oid,
              parentId: parent.id,
              code: child.code,
              name: child.name,
              level: 2,
              sortOrder: j,
            },
          });
          seeded++;
        }
      }
    }
    return { seeded };
  }

  // ---------- Categories ----------
  async listCategories(tree?: boolean) {
    const ownerId = await this.defaultOwnerId();
    const rows = await this.prisma.materialCategory.findMany({
      where: { ownerId },
      orderBy: [{ level: 'asc' }, { sortOrder: 'asc' }, { code: 'asc' }],
    });
    if (!tree) return rows;
    return this.buildCategoryTree(rows);
  }

  private buildCategoryTree(rows: { id: string; parentId: string | null; [key: string]: unknown }[]) {
    const map = new Map<string, Record<string, unknown>>();
    const roots: Record<string, unknown>[] = [];
    for (const row of rows) {
      map.set(row.id, { ...row, children: [] });
    }
    for (const row of rows) {
      const node = map.get(row.id)!;
      if (row.parentId && map.has(row.parentId)) {
        (map.get(row.parentId)!.children as Record<string, unknown>[]).push(node);
      } else {
        roots.push(node);
      }
    }
    return roots;
  }

  async createCategory(dto: CreateMaterialCategoryDto) {
    const ownerId = await this.defaultOwnerId();
    let level = dto.level ?? 1;
    if (dto.parentId) {
      const parent = await this.prisma.materialCategory.findUnique({ where: { id: dto.parentId } });
      if (!parent) throw new NotFoundException('父分类不存在');
      level = parent.level + 1;
    }
    return this.prisma.materialCategory.create({
      data: { ownerId, ...dto, level },
    });
  }

  async updateCategory(id: string, dto: UpdateMaterialCategoryDto) {
    await this.findCategory(id);
    return this.prisma.materialCategory.update({ where: { id }, data: dto });
  }

  async deleteCategory(id: string) {
    await this.findCategory(id);
    const childCount = await this.prisma.materialCategory.count({ where: { parentId: id } });
    if (childCount > 0) throw new BadRequestException('存在子分类，无法删除');
    const matCount = await this.prisma.procurementMaterial.count({ where: { categoryId: id } });
    if (matCount > 0) throw new BadRequestException('分类下存在物料，无法删除');
    return this.prisma.materialCategory.delete({ where: { id } });
  }

  private async findCategory(id: string) {
    const row = await this.prisma.materialCategory.findUnique({ where: { id } });
    if (!row) throw new NotFoundException(`Category ${id} not found`);
    this.dataScope.assertOwner(row.ownerId);
    return row;
  }

  // ---------- Materials ----------
  async listMaterials(query?: { keyword?: string; categoryId?: string; stockPolicy?: string }) {
    const ownerId = await this.defaultOwnerId();
    const where: Prisma.ProcurementMaterialWhereInput = { ownerId };
    if (query?.categoryId) where.categoryId = query.categoryId;
    if (query?.stockPolicy) where.stockPolicy = query.stockPolicy;
    const kw = query?.keyword?.trim();
    if (kw) {
      where.OR = [
        { name: { contains: kw, mode: 'insensitive' } },
        { code: { contains: kw, mode: 'insensitive' } },
        { spec: { contains: kw, mode: 'insensitive' } },
      ];
    }
    const materials = await this.prisma.procurementMaterial.findMany({
      where,
      include: {
        category: true,
        defaultSupplier: true,
        inventories: true,
      },
      orderBy: [{ code: 'asc' }],
    });
    return materials.map((m) => this.enrichMaterial(m));
  }

  async getMaterial(id: string) {
    const m = await this.prisma.procurementMaterial.findUnique({
      where: { id },
      include: {
        category: true,
        defaultSupplier: true,
        warehouse: true,
        location: true,
        inventories: { include: { warehouse: true, location: true } },
      },
    });
    if (!m) throw new NotFoundException(`Material ${id} not found`);
    this.dataScope.assertOwner(m.ownerId);
    return this.enrichMaterial(m);
  }

  private enrichMaterial(m: {
    inventories?: { qtyOnHand: Prisma.Decimal; qtyReserved: Prisma.Decimal }[];
    stockPolicy: string;
    safetyStockQty: Prisma.Decimal | null;
    [key: string]: unknown;
  }) {
    const inventories = m.inventories ?? [];
    const qtyOnHand = inventories.reduce((s, i) => s + this.dec(i.qtyOnHand), 0);
    const qtyReserved = inventories.reduce((s, i) => s + this.dec(i.qtyReserved), 0);
    const qtyAvailable = qtyOnHand - qtyReserved;
    let stockStatus = 'NORMAL';
    if (m.stockPolicy === 'STOCKED') {
      const safety = m.safetyStockQty ? this.dec(m.safetyStockQty) : 0;
      if (qtyAvailable <= 0) stockStatus = 'OUT_OF_STOCK';
      else if (qtyAvailable < safety) stockStatus = 'WARNING';
    }
    return { ...m, qtyOnHand, qtyReserved, qtyAvailable, stockStatus };
  }

  async createMaterial(dto: CreateMaterialDto) {
    const ownerId = await this.defaultOwnerId();
    const code = dto.code?.trim() || (await this.generateMaterialCode(ownerId));
    return this.prisma.procurementMaterial.create({
      data: {
        ownerId,
        code,
        name: dto.name.trim(),
        categoryId: dto.categoryId,
        spec: dto.spec,
        unit: dto.unit,
        stockPolicy: dto.stockPolicy ?? 'STOCKED',
        safetyStockQty: dto.safetyStockQty,
        maxStockQty: dto.maxStockQty,
        defaultSupplierId: dto.defaultSupplierId,
        unitPrice: dto.unitPrice,
        warehouseId: dto.warehouseId,
        locationId: dto.locationId,
        remark: dto.remark,
        isActive: dto.isActive ?? true,
      },
      include: { category: true, defaultSupplier: true, inventories: true },
    });
  }

  async updateMaterial(id: string, dto: UpdateMaterialDto) {
    await this.getMaterial(id);
    return this.prisma.procurementMaterial.update({
      where: { id },
      data: dto,
      include: { category: true, defaultSupplier: true, inventories: true },
    });
  }

  async listLowStock() {
    const all = await this.listMaterials({ stockPolicy: 'STOCKED' });
    return all.filter((m) => m.stockStatus === 'WARNING' || m.stockStatus === 'OUT_OF_STOCK');
  }

  // ---------- Inventory ----------
  async listInventory(query?: { materialId?: string; warehouseId?: string }) {
    const ownerId = await this.defaultOwnerId();
    const where: Prisma.MaterialInventoryWhereInput = { ownerId };
    if (query?.materialId) where.materialId = query.materialId;
    if (query?.warehouseId) where.warehouseId = query.warehouseId;
    const rows = await this.prisma.materialInventory.findMany({
      where,
      include: { material: true, warehouse: true, location: true },
    });
    return rows.map((r) => ({
      ...r,
      qtyAvailable: this.dec(r.qtyOnHand) - this.dec(r.qtyReserved),
    }));
  }

  private async getOrCreateInventory(
    ownerId: string,
    materialId: string,
    warehouseId: string,
    locationId?: string | null,
  ) {
    const existing = await this.prisma.materialInventory.findFirst({
      where: { ownerId, materialId, warehouseId, locationId: locationId ?? null },
    });
    if (existing) return existing;
    return this.prisma.materialInventory.create({
      data: { ownerId, materialId, warehouseId, locationId: locationId ?? null },
    });
  }

  // ---------- Receipts ----------
  async listReceipts() {
    return this.prisma.materialReceipt.findMany({
      include: {
        supplier: true,
        warehouse: true,
        lines: { include: { material: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createReceipt(dto: CreateMaterialReceiptDto) {
    const receiptNo = await this.generateReceiptNo();
    return this.prisma.materialReceipt.create({
      data: {
        receiptNo,
        supplierId: dto.supplierId,
        warehouseId: dto.warehouseId,
        remark: dto.remark,
        lines: {
          create: dto.lines.map((l) => ({
            materialId: l.materialId,
            expectedQty: l.expectedQty,
            receivedQty: l.receivedQty ?? 0,
            unitPrice: l.unitPrice,
            batchNo: l.batchNo,
          })),
        },
      },
      include: { supplier: true, warehouse: true, lines: { include: { material: true } } },
    });
  }

  async receiveReceipt(id: string) {
    const receipt = await this.prisma.materialReceipt.findUnique({
      where: { id },
      include: { lines: { include: { material: true } }, warehouse: true },
    });
    if (!receipt) throw new NotFoundException('入库单不存在');
    if (receipt.status === 'RECEIVED') throw new BadRequestException('已收货入账');
    if (receipt.status === 'CANCELLED') throw new BadRequestException('入库单已取消');

    const material = receipt.lines[0]?.material;
    const ownerId = material?.ownerId ?? (await this.defaultOwnerId());

    await this.prisma.$transaction(async (tx) => {
      for (const line of receipt.lines) {
        const qty = this.dec(line.expectedQty);
        if (qty <= 0) continue;

        const inv = await this.getOrCreateInventoryTx(
          tx,
          ownerId,
          line.materialId,
          receipt.warehouseId,
          line.material.warehouseId === receipt.warehouseId ? line.material.locationId : null,
        );

        await tx.materialInventory.update({
          where: { id: inv.id },
          data: {
            qtyOnHand: { increment: qty },
            version: { increment: 1 },
          },
        });

        await tx.materialReceiptLine.update({
          where: { id: line.id },
          data: { receivedQty: qty },
        });

        await tx.materialInventoryTransaction.create({
          data: {
            materialId: line.materialId,
            txnType: 'RECEIPT',
            qtyDelta: qty,
            refType: 'MATERIAL_RECEIPT',
            refId: receipt.id,
            remark: `入库单 ${receipt.receiptNo}`,
          },
        });
      }

      await tx.materialReceipt.update({
        where: { id },
        data: { status: 'RECEIVED', receivedAt: new Date() },
      });
    });

    return this.prisma.materialReceipt.findUnique({
      where: { id },
      include: { supplier: true, warehouse: true, lines: { include: { material: true } } },
    });
  }

  private async getOrCreateInventoryTx(
    tx: Prisma.TransactionClient,
    ownerId: string,
    materialId: string,
    warehouseId: string,
    locationId?: string | null,
  ) {
    const existing = await tx.materialInventory.findFirst({
      where: { ownerId, materialId, warehouseId, locationId: locationId ?? null },
    });
    if (existing) return existing;
    return tx.materialInventory.create({
      data: { ownerId, materialId, warehouseId, locationId: locationId ?? null },
    });
  }

  // ---------- Order material lines ----------
  async listOrderMaterialLines(refType: string, refId: string) {
    return this.prisma.orderMaterialLine.findMany({
      where: { refType, refId },
      include: { material: true, materialRequest: true, approval: true },
      orderBy: { createdAt: 'asc' },
    });
  }

  async addOrderMaterialLine(refType: string, refId: string, dto: CreateOrderMaterialLineDto) {
    const material = await this.prisma.procurementMaterial.findUnique({
      where: { id: dto.materialId },
    });
    if (!material) throw new NotFoundException(`Material ${dto.materialId} not found`);
    return this.prisma.orderMaterialLine.create({
      data: {
        refType,
        refId,
        materialId: dto.materialId,
        requestedQty: dto.requestedQty,
        unit: dto.unit ?? material.unit,
        remark: dto.remark,
        status: 'DRAFT',
      },
      include: { material: true },
    });
  }

  async deleteOrderMaterialLine(id: string) {
    const line = await this.prisma.orderMaterialLine.findUnique({ where: { id } });
    if (!line) throw new NotFoundException('材料行不存在');
    if (line.status !== 'DRAFT' && line.status !== 'REJECTED') {
      throw new BadRequestException('仅草稿或已驳回状态可删除');
    }
    return this.prisma.orderMaterialLine.delete({ where: { id } });
  }

  async checkStock(lineIds: string[]) {
    const lines = await this.prisma.orderMaterialLine.findMany({
      where: { id: { in: lineIds } },
      include: { material: { include: { inventories: true } } },
    });

    const results: {
      lineId: string;
      materialId: string;
      materialName: string;
      requestedQty: number;
      availableQty: number;
      shortageQty: number;
      canFulfill: boolean;
    }[] = [];
    for (const line of lines) {
      const invs = line.material.inventories;
      const available = invs.reduce(
        (s, i) => s + this.dec(i.qtyOnHand) - this.dec(i.qtyReserved),
        0,
      );
      const requested = this.dec(line.requestedQty);
      const shortage = Math.max(0, requested - available);
      const canFulfill = available >= requested;

      await this.prisma.orderMaterialLine.update({
        where: { id: line.id },
        data: { shortageQty: shortage > 0 ? shortage : null },
      });

      results.push({
        lineId: line.id,
        materialId: line.materialId,
        materialName: line.material.name,
        requestedQty: requested,
        availableQty: available,
        shortageQty: shortage,
        canFulfill,
      });
    }
    return results;
  }

  async submitApproval(refType: string, refId: string, lineIds: string[]) {
    const lines = await this.prisma.orderMaterialLine.findMany({
      where: { id: { in: lineIds }, refType, refId },
      include: { material: { include: { inventories: true } } },
    });
    if (lines.length === 0) throw new BadRequestException('无有效材料行');

    const batchNo = await this.generateApprovalBatchNo();
    const approval = await this.prisma.materialApproval.create({
      data: { batchNo, refType, refId, status: 'PENDING' },
    });

    const ownerId = await this.defaultOwnerId();

    for (const line of lines) {
      const invs = line.material.inventories;
      const available = invs.reduce(
        (s, i) => s + this.dec(i.qtyOnHand) - this.dec(i.qtyReserved),
        0,
      );
      const requested = this.dec(line.requestedQty) - this.dec(line.fulfilledQty);
      const reserveQty = Math.min(requested, Math.max(0, available));

      if (reserveQty > 0 && line.material.warehouseId) {
        const inv = await this.getOrCreateInventory(
          ownerId,
          line.materialId,
          line.material.warehouseId,
          line.material.locationId,
        );
        await this.prisma.materialInventory.update({
          where: { id: inv.id },
          data: { qtyReserved: { increment: reserveQty } },
        });
        await this.prisma.materialInventoryTransaction.create({
          data: {
            materialId: line.materialId,
            txnType: 'RESERVE',
            qtyDelta: reserveQty,
            refType,
            refId,
            remark: `审批预留 ${batchNo}`,
          },
        });
      }

      await this.prisma.orderMaterialLine.update({
        where: { id: line.id },
        data: { status: 'PENDING_APPROVAL', approvalId: approval.id },
      });
    }

    const warehouseId = await this.resolveRefWarehouseId(refType, refId);
    await this.workflow.startInstance({
      workflowCode: 'WF-09',
      businessType: 'MATERIAL_APPROVAL',
      businessId: approval.id,
      warehouseId: warehouseId ?? undefined,
      context: {
        batchNo,
        refType,
        refId,
        lineCount: lines.length,
        summary: lines.map((l) => l.material.name).join('、'),
      },
    });

    return approval;
  }

  private async resolveRefWarehouseId(refType: string, refId: string): Promise<string | null> {
    if (refType === 'INBOUND_ORDER') {
      const order = await this.prisma.inboundOrder.findUnique({
        where: { id: refId },
        select: { warehouseId: true },
      });
      return order?.warehouseId ?? null;
    }
    if (refType === 'OUTBOUND_ORDER') {
      const order = await this.prisma.outboundOrder.findUnique({
        where: { id: refId },
        select: { warehouseId: true },
      });
      return order?.warehouseId ?? null;
    }
    return null;
  }

  async approveLine(id: string, comment?: string) {
    const line = await this.prisma.orderMaterialLine.findUnique({
      where: { id },
      include: { approval: true },
    });
    if (!line) throw new NotFoundException('材料行不存在');
    if (line.status !== 'PENDING_APPROVAL') throw new BadRequestException('状态不允许审批');

    await this.prisma.orderMaterialLine.update({
      where: { id },
      data: { status: 'APPROVED' },
    });

    if (line.approvalId) {
      const pending = await this.prisma.orderMaterialLine.count({
        where: { approvalId: line.approvalId, status: 'PENDING_APPROVAL' },
      });
      if (pending === 0) {
        await this.prisma.materialApproval.update({
          where: { id: line.approvalId },
          data: { status: 'APPROVED', approvedAt: new Date(), comment },
        });
      }
    }

    return this.prisma.orderMaterialLine.findUnique({
      where: { id },
      include: { material: true, approval: true },
    });
  }

  async rejectLine(id: string, comment?: string) {
    const line = await this.prisma.orderMaterialLine.findUnique({
      where: { id },
      include: { material: { include: { inventories: true } } },
    });
    if (!line) throw new NotFoundException('材料行不存在');
    if (line.status !== 'PENDING_APPROVAL') throw new BadRequestException('状态不允许驳回');

    const ownerId = await this.defaultOwnerId();
    const invs = line.material.inventories;
    const reserved = invs.reduce((s, i) => s + this.dec(i.qtyReserved), 0);
    const releaseQty = Math.min(reserved, this.dec(line.requestedQty) - this.dec(line.fulfilledQty));

    if (releaseQty > 0 && line.material.warehouseId) {
      const inv = await this.getOrCreateInventory(
        ownerId,
        line.materialId,
        line.material.warehouseId,
        line.material.locationId,
      );
      await this.prisma.materialInventory.update({
        where: { id: inv.id },
        data: { qtyReserved: { decrement: releaseQty } },
      });
      await this.prisma.materialInventoryTransaction.create({
        data: {
          materialId: line.materialId,
          txnType: 'RELEASE',
          qtyDelta: -releaseQty,
          refType: line.refType,
          refId: line.refId,
          remark: '审批驳回释放预留',
        },
      });
    }

    await this.prisma.orderMaterialLine.update({
      where: { id },
      data: { status: 'REJECTED' },
    });

    if (line.approvalId) {
      await this.prisma.materialApproval.update({
        where: { id: line.approvalId },
        data: { status: 'REJECTED', approvedAt: new Date(), comment },
      });
    }

    return this.prisma.orderMaterialLine.findUnique({
      where: { id },
      include: { material: true },
    });
  }

  async fulfillLines(lineIds: string[]) {
    const lines = await this.prisma.orderMaterialLine.findMany({
      where: { id: { in: lineIds }, status: 'APPROVED' },
      include: { material: { include: { inventories: true, defaultSupplier: true } } },
    });
    if (lines.length === 0) throw new BadRequestException('无待扣账的已审批行');

    const ownerId = await this.defaultOwnerId();
    const results: NonNullable<Awaited<ReturnType<typeof this.prisma.orderMaterialLine.findUnique>>>[] = [];

    for (const line of lines) {
      const warehouseId = line.material.warehouseId;
      if (!warehouseId) {
        throw new BadRequestException(`物料 ${line.material.code} 未配置默认仓库`);
      }

      const inv = await this.getOrCreateInventory(
        ownerId,
        line.materialId,
        warehouseId,
        line.material.locationId,
      );

      const available = this.dec(inv.qtyOnHand) - this.dec(inv.qtyReserved);
      const need = this.dec(line.requestedQty) - this.dec(line.fulfilledQty);
      const fulfill = Math.min(need, Math.max(0, available + this.dec(inv.qtyReserved)));
      const actualFulfill = Math.min(fulfill, this.dec(inv.qtyOnHand));

      if (actualFulfill > 0) {
        await this.prisma.materialInventory.update({
          where: { id: inv.id },
          data: {
            qtyOnHand: { decrement: actualFulfill },
            qtyReserved: { decrement: Math.min(actualFulfill, this.dec(inv.qtyReserved)) },
          },
        });
        await this.prisma.materialInventoryTransaction.create({
          data: {
            materialId: line.materialId,
            txnType: 'ISSUE',
            qtyDelta: -actualFulfill,
            refType: line.refType,
            refId: line.refId,
            remark: '订单领料扣账',
          },
        });
      }

      const newFulfilled = this.dec(line.fulfilledQty) + actualFulfill;
      const shortage = this.dec(line.requestedQty) - newFulfilled;

      let status = 'FULFILLED';
      let materialRequestId = line.materialRequestId;

      if (shortage > 0) {
        const supplierId = line.material.defaultSupplierId;
        if (!supplierId) {
          throw new BadRequestException(`物料 ${line.material.code} 缺货且无默认供应商`);
        }
        const req = await this.createPurchaseRequestInternal({
          materialId: line.materialId,
          supplierId,
          shortageQty: shortage,
          refType: line.refType,
          refId: line.refId,
          autoEmail: true,
        });
        materialRequestId = req.id;
        status = actualFulfill > 0 ? 'PARTIAL' : 'WAITING_SUPPLY';
      }

      const updated = await this.prisma.orderMaterialLine.update({
        where: { id: line.id },
        data: {
          fulfilledQty: newFulfilled,
          shortageQty: shortage > 0 ? shortage : null,
          status,
          materialRequestId,
        },
        include: { material: true, materialRequest: true },
      });
      results.push(updated);
    }

    return results;
  }

  // ---------- Purchase requests ----------
  async listPurchaseRequests(status?: string) {
    const where: Prisma.MaterialPurchaseRequestWhereInput = {};
    if (status) where.status = status;
    return this.prisma.materialPurchaseRequest.findMany({
      where,
      include: { material: true, supplier: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createPurchaseRequest(dto: CreatePurchaseRequestDto) {
    const material = await this.prisma.procurementMaterial.findUnique({
      where: { id: dto.materialId },
    });
    if (!material) throw new NotFoundException('物料不存在');
    const supplierId = dto.supplierId ?? material.defaultSupplierId;
    if (!supplierId) throw new BadRequestException('请指定供应商或维护物料默认供应商');
    return this.createPurchaseRequestInternal({ ...dto, supplierId, autoEmail: false });
  }

  private async createPurchaseRequestInternal(params: {
    materialId: string;
    supplierId: string;
    shortageQty: number;
    refType?: string;
    refId?: string;
    expectedDeliveryDate?: string;
    autoEmail?: boolean;
  }) {
    const material = await this.prisma.procurementMaterial.findUnique({
      where: { id: params.materialId },
      include: { defaultSupplier: true },
    });
    if (!material) throw new NotFoundException('物料不存在');

    const supplier = await this.prisma.supplier.findUnique({ where: { id: params.supplierId } });
    if (!supplier) throw new NotFoundException('供应商不存在');

    const contactInfo = supplier.contactInfo as { email?: string } | null;
    const emailTo = contactInfo?.email ?? '';
    const requestNo = await this.generateRequestNo();
    const warehouse = material.warehouseId
      ? await this.prisma.warehouse.findUnique({ where: { id: material.warehouseId } })
      : null;

    const emailSubject = `【物料需求】${warehouse?.name ?? '仓库'} - ${material.name} x ${params.shortageQty}${material.unit}`;
    const emailBody = [
      `需求单号：${requestNo}`,
      `需求日期：${new Date().toISOString().slice(0, 10)}`,
      `物料编码：${material.code}`,
      `物料名称：${material.name}`,
      `规格型号：${material.spec ?? '-'}`,
      `需求数量：${params.shortageQty} ${material.unit}`,
      `关联单号：${params.refType ?? '-'} ${params.refId ?? ''}`,
      `收货仓库：${warehouse?.name ?? '-'}`,
      '',
      '请确认供货安排并回复预计到货日期。',
    ].join('\n');

    const req = await this.prisma.materialPurchaseRequest.create({
      data: {
        requestNo,
        materialId: params.materialId,
        supplierId: params.supplierId,
        shortageQty: params.shortageQty,
        refType: params.refType,
        refId: params.refId,
        emailTo: emailTo || null,
        emailSubject,
        emailBody,
        expectedDeliveryDate: params.expectedDeliveryDate
          ? new Date(params.expectedDeliveryDate)
          : undefined,
      },
      include: { material: true, supplier: true },
    });

    if (params.autoEmail && emailTo) {
      await this.sendPurchaseRequestEmail(req.id);
    }

    return req;
  }

  async sendPurchaseRequestEmail(id: string) {
    const req = await this.prisma.materialPurchaseRequest.findUnique({
      where: { id },
      include: { material: true, supplier: true },
    });
    if (!req) throw new NotFoundException('需求单不存在');
    if (!req.emailTo) {
      throw new BadRequestException('供应商未维护联系邮箱，请先在供应商档案中维护 contact_info.email');
    }

    const result = await this.email.send({
      to: req.emailTo,
      subject: req.emailSubject ?? `【物料需求】${req.material.name}`,
      body: req.emailBody ?? '',
    });

    const status = result.sent ? 'EMAILED' : 'OPEN';
    return this.prisma.materialPurchaseRequest.update({
      where: { id },
      data: {
        status,
        emailedAt: result.sent ? new Date() : undefined,
      },
      include: { material: true, supplier: true },
    });
  }

  // ---------- Approvals ----------
  async listPendingApprovals() {
    return this.prisma.materialApproval.findMany({
      where: { status: 'PENDING' },
      include: {
        lines: { include: { material: true } },
      },
      orderBy: { appliedAt: 'desc' },
    });
  }
}
