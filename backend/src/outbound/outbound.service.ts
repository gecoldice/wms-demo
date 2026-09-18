import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.module';
import {
  INVENTORY_SERVICE,
  InventoryService,
} from '../inventory/inventory.service.interface';
import { GoodsStatusValidator } from '../inventory/goods-status.validator';
import {
  OUTBOUND_REF_TYPE,
  OUTBOUND_SHIP_REF_TYPE,
  OutboundOrderStatus,
  PickTaskStatus,
} from './outbound.constants';
import {
  ConfirmShipDto,
  CreateOutboundExceptionDto,
  CreateOutboundOrderDto,
  HandleOutboundExceptionDto,
  OutboundOrderQueryDto,
  PickOutboundDto,
  PublishOutboundOrderDto,
  ScanPickDto,
  VerifyOutboundDto,
} from './dto/outbound.dto';
import {
  ExceptionHandleStatus,
  OutboundExceptionHandleResult,
  OutboundExceptionType,
} from './outbound-exception.constants';

function genNo(prefix: string): string {
  const d = new Date();
  const ymd =
    `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}` +
    `${String(d.getDate()).padStart(2, '0')}`;
  const rnd = Math.floor(Math.random() * 9000 + 1000);
  return `${prefix}${ymd}${rnd}`;
}

function dec(n: Prisma.Decimal | number): number {
  return typeof n === 'number' ? n : n.toNumber();
}

const CLAIMED_BY_OTHER = '任务已被他人领取';

const pickTaskInclude = {
  inventory: {
    include: {
      location: { select: { id: true, code: true } },
      sku: {
        select: {
          id: true,
          barcode: true,
          nameCn: true,
          companyMaterialNo: true,
          materialNo: true,
        },
      },
    },
  },
} satisfies Prisma.PickTaskInclude;

type OutboundWithLines = Prisma.OutboundOrderGetPayload<{
  include: {
    lines: { include: { sku: true } };
    pickTasks: { include: typeof pickTaskInclude };
    verifyRecords: true;
    owner: { select: { id: true; code: true; name: true } };
    customer: { select: { id: true; code: true; name: true } };
  };
}>;

@Injectable()
export class OutboundService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(INVENTORY_SERVICE)
    private readonly inventory: InventoryService,
    private readonly goodsStatus: GoodsStatusValidator,
  ) {}

  async listOrders(ownerId?: string, status?: string) {
    const where: Prisma.OutboundOrderWhereInput = {};
    if (ownerId) where.ownerId = ownerId;
    if (status) where.status = status;
    const rows = await this.prisma.outboundOrder.findMany({
      where,
      include: {
        lines: true,
        owner: { select: { code: true, name: true } },
        customer: { select: { code: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return { data: rows };
  }

  async queryOrders(dto: OutboundOrderQueryDto) {
    const page = dto.page ?? 1;
    const pageSize = Math.min(dto.pageSize ?? 20, 200);
    const where: Prisma.OutboundOrderWhereInput = {};
    if (dto.ownerId) where.ownerId = dto.ownerId;
    if (dto.status) where.status = dto.status;
    if (dto.orderNo) where.orderNo = { contains: dto.orderNo };
    if (dto.customerOrderNo) where.customerOrderNo = dto.customerOrderNo;
    if (dto.ownerMaterialNo || dto.batchNo) {
      where.lines = {
        some: {
          ...(dto.ownerMaterialNo
            ? { ownerMaterialNo: dto.ownerMaterialNo }
            : {}),
          ...(dto.batchNo ? { batchNo: dto.batchNo } : {}),
        },
      };
    }

    const [total, rows] = await Promise.all([
      this.prisma.outboundOrder.count({ where }),
      this.prisma.outboundOrder.findMany({
        where,
        include: {
          lines: true,
          pickTasks: { include: { inventory: { include: { location: true } } } },
          verifyRecords: true,
          owner: { select: { code: true, name: true } },
          customer: { select: { code: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    return { data: rows, total, page, pageSize };
  }

  async getOrder(id: string) {
    const order = await this.loadOrder(id);
    return { data: order };
  }

  async createOrder(dto: CreateOutboundOrderDto) {
    const owner = await this.prisma.owner.findUnique({
      where: { id: dto.ownerId },
    });
    if (!owner?.isActive) {
      throw new BadRequestException('货主不存在或已停用');
    }
    if (!dto.lines?.length) {
      throw new BadRequestException('出库单明细不能为空');
    }

    if (dto.customerOrderNo?.trim()) {
      const dup = await this.prisma.outboundOrder.findFirst({
        where: {
          customerOrderNo: dto.customerOrderNo.trim(),
          ownerId: dto.ownerId,
          status: { notIn: [OutboundOrderStatus.CANCELLED, OutboundOrderStatus.COMPLETED] },
        },
      });
      if (dup) {
        await this.createExceptionRecord({
          ownerId: dto.ownerId,
          refType: OUTBOUND_REF_TYPE,
          refId: dup.id,
          refNo: dup.orderNo,
          exceptionType: OutboundExceptionType.ORDER_DUPLICATE,
          description: `客户订单号 ${dto.customerOrderNo} 重复`,
        });
        throw new BadRequestException(
          `客户订单号 ${dto.customerOrderNo} 已存在，请勿重复录入`,
        );
      }
    }

    for (const line of dto.lines) {
      const sku = await this.prisma.sku.findUnique({
        where: { id: line.skuId },
      });
      if (!sku) {
        await this.createExceptionRecord({
          ownerId: dto.ownerId,
          refType: OUTBOUND_REF_TYPE,
          refId: dto.ownerId,
          exceptionType: OutboundExceptionType.SKU_NOT_FOUND,
          ownerMaterialNo: line.ownerMaterialNo,
          description: `SKU 不存在: ${line.ownerMaterialNo}`,
        });
        throw new BadRequestException(`SKU 不存在: ${line.ownerMaterialNo}`);
      }
      if (sku.ownerId !== dto.ownerId) {
        throw new BadRequestException(
          `SKU 与货主不匹配: ${line.ownerMaterialNo}`,
        );
      }
      if (sku.materialNo !== line.ownerMaterialNo) {
        throw new BadRequestException(
          `货主物料号不匹配: 期望 ${sku.materialNo}, 收到 ${line.ownerMaterialNo}`,
        );
      }
    }

    if (dto.customerId) {
      const customer = await this.prisma.customer.findUnique({
        where: { id: dto.customerId },
      });
      if (!customer || customer.ownerId !== dto.ownerId) {
        throw new BadRequestException('客户与货主不匹配');
      }
    }

    const order = await this.prisma.outboundOrder.create({
      data: {
        ownerId: dto.ownerId,
        warehouseId: dto.warehouseId,
        customerId: dto.customerId,
        customerOrderNo: dto.customerOrderNo?.trim(),
        driverPhone: dto.driverPhone?.trim(),
        driverName: dto.driverName?.trim(),
        orderNo: genNo('OUT'),
        status: OutboundOrderStatus.DRAFT,
        lines: {
          create: dto.lines.map((l) => ({
            skuId: l.skuId,
            ownerMaterialNo: l.ownerMaterialNo,
            batchNo: l.batchNo,
            orderedQty: l.orderedQty,
          })),
        },
      },
      include: { lines: true, owner: true, customer: true },
    });
    return { data: order };
  }

  /** 发布出库单：进入待分配，推送司机提货预约提醒 */
  async publishOrder(id: string, dto: PublishOutboundOrderDto) {
    const order = await this.getOrderOrThrow(id);
    this.assertStatus(order, [OutboundOrderStatus.DRAFT], '发布');
    if (!order.lines.length) {
      throw new BadRequestException('出库单无明细');
    }

    const notifyPayload = {
      driverPhone: order.driverPhone,
      orderNo: order.orderNo,
      customerOrderNo: order.customerOrderNo,
      message: `您的出库订单 ${order.orderNo} 已发布，请通过小程序预约提货时段`,
    };

    const updated = await this.prisma.outboundOrder.update({
      where: { id },
      data: {
        status: OutboundOrderStatus.ALLOC_PENDING,
        notifySentAt: dto.skipNotify ? undefined : new Date(),
        version: { increment: 1 },
      },
    });

    return {
      data: updated,
      notification: dto.skipNotify
        ? null
        : {
            ...notifyPayload,
            sent: true,
            channel: 'SMS/WECHAT_STUB',
            note: '推送接口预留：生产环境对接短信/微信模板消息',
          },
    };
  }

  async submitOrder(id: string) {
    return this.publishOrder(id, {});
  }

  async cancelOrder(id: string) {
    const order = await this.getOrderOrThrow(id);
    this.assertStatus(
      order,
      [
        OutboundOrderStatus.DRAFT,
        OutboundOrderStatus.ALLOC_PENDING,
        OutboundOrderStatus.SHORTAGE,
      ],
      '作废',
    );

    await this.prisma.$transaction(async (tx) => {
      await tx.pickTask.deleteMany({ where: { outboundOrderId: id } });
      await tx.outboundOrderLine.updateMany({
        where: { outboundOrderId: id },
        data: { allocatedQty: 0, pickedQty: 0, verifiedQty: 0 },
      });
      await tx.outboundOrder.update({
        where: { id },
        data: {
          status: OutboundOrderStatus.CANCELLED,
          lockedBy: null,
          lockedAt: null,
          version: { increment: 1 },
        },
      });
    });

    return this.getOrder(id);
  }

  /** FIFO 自动配货：库存不足时部分分配并标记缺货 */
  async allocate(id: string) {
    const order = await this.getOrderOrThrow(id);
    this.assertStatus(
      order,
      [OutboundOrderStatus.ALLOC_PENDING, OutboundOrderStatus.SHORTAGE],
      '分配',
    );

    await this.assertAllocationNotFrozen(order.ownerId, order.warehouseId);

    const allocations: Array<{
      lineId: string;
      inventoryId: string;
      locationId: string;
      qty: number;
    }> = [];
    let hasShortage = false;

    for (const line of order.lines) {
      let remaining = dec(line.orderedQty) - dec(line.allocatedQty);
      if (remaining <= 0) continue;

      const candidates = await this.findAllocatableInventory(order, line);
      if (line.batchNo && !candidates.length) {
        await this.createExceptionRecord({
          ownerId: order.ownerId,
          refType: OUTBOUND_REF_TYPE,
          refId: order.id,
          refNo: order.orderNo,
          skuId: line.skuId,
          ownerMaterialNo: line.ownerMaterialNo,
          exceptionType: OutboundExceptionType.BATCH_NOT_FOUND,
          exceptionQty: remaining,
          description: `指定批次 ${line.batchNo} 库存不足或不存在`,
        });
        hasShortage = true;
        continue;
      }

      for (const inv of candidates) {
        if (remaining <= 0) break;
        const available = dec(inv.qty);
        if (available <= 0) continue;
        const take = Math.min(available, remaining);
        allocations.push({
          lineId: line.id,
          inventoryId: inv.id,
          locationId: inv.locationId,
          qty: take,
        });
        remaining -= take;
      }

      if (remaining > 0.000001) {
        hasShortage = true;
        await this.createExceptionRecord({
          ownerId: order.ownerId,
          refType: OUTBOUND_REF_TYPE,
          refId: order.id,
          refNo: order.orderNo,
          skuId: line.skuId,
          ownerMaterialNo: line.ownerMaterialNo,
          exceptionType: OutboundExceptionType.STOCK_SHORTAGE,
          exceptionQty: remaining,
          description: `物料 ${line.ownerMaterialNo} 库存不足，缺口 ${remaining}`,
        });
      }
    }

    if (!allocations.length) {
      throw new BadRequestException('无可用库存，无法分配');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.pickTask.deleteMany({
        where: {
          outboundOrderId: id,
          status: PickTaskStatus.PENDING,
        },
      });

      for (const alloc of allocations) {
        await tx.pickTask.create({
          data: {
            outboundOrderId: id,
            lineId: alloc.lineId,
            inventoryId: alloc.inventoryId,
            locationId: alloc.locationId,
            qty: alloc.qty,
            status: PickTaskStatus.PENDING,
          },
        });
      }

      for (const line of order.lines) {
        const lineAlloc = allocations
          .filter((a) => a.lineId === line.id)
          .reduce((s, a) => s + a.qty, 0);
        if (lineAlloc > 0) {
          await tx.outboundOrderLine.update({
            where: { id: line.id },
            data: { allocatedQty: lineAlloc },
          });
        }
      }

      const nextStatus = hasShortage
        ? OutboundOrderStatus.SHORTAGE
        : OutboundOrderStatus.PICK_PENDING;

      await tx.outboundOrder.update({
        where: { id },
        data: {
          status: nextStatus,
          version: { increment: 1 },
        },
      });
    });

    const result = await this.getOrder(id);
    return {
      ...result,
      shortage: hasShortage,
      warning: hasShortage
        ? '部分物料库存不足，已生成缺货异常单，可先行拣货已分配部分'
        : undefined,
    };
  }

  async printPickList(id: string) {
    const order = await this.loadOrder(id);
    const printable: string[] = [
      OutboundOrderStatus.PICK_PENDING,
      OutboundOrderStatus.SHORTAGE,
      OutboundOrderStatus.PICKING,
      OutboundOrderStatus.PICKED,
    ];
    if (!printable.includes(order.status)) {
      throw new BadRequestException('当前状态不可打印拣货单，请先完成库存分配');
    }

    const locationIds = [...new Set(order.pickTasks.map((t) => t.locationId))];
    const locations = await this.prisma.location.findMany({
      where: { id: { in: locationIds } },
    });
    const locMap = new Map(locations.map((l) => [l.id, l.code]));

    const items = order.pickTasks
      .filter((t) => t.status === PickTaskStatus.PENDING)
      .map((t) => {
        const line = order.lines.find((l) => l.id === t.lineId);
        return {
          pickTaskId: t.id,
          ownerMaterialNo: line?.ownerMaterialNo,
          batchNo: line?.batchNo,
          locationCode: locMap.get(t.locationId) ?? t.locationId,
          qty: dec(t.qty),
          skuName: line?.sku?.nameCn,
        };
      });

    return {
      data: {
        orderNo: order.orderNo,
        customerOrderNo: order.customerOrderNo,
        customer: order.customer?.name,
        printedAt: new Date().toISOString(),
        items,
      },
    };
  }

  async claim(id: string, operatorId: string) {
    const order = await this.getOrderOrThrow(id);
    this.assertStatus(
      order,
      [
        OutboundOrderStatus.PICK_PENDING,
        OutboundOrderStatus.SHORTAGE,
        OutboundOrderStatus.PICKING,
      ],
      '领取拣货任务',
    );
    if (order.lockedBy && order.lockedBy !== operatorId) {
      throw new ConflictException(CLAIMED_BY_OTHER);
    }

    const nextStatus =
      order.status === OutboundOrderStatus.PICK_PENDING
        ? OutboundOrderStatus.PICKING
        : order.status;

    const updated = await this.prisma.outboundOrder.updateMany({
      where: {
        id,
        OR: [{ lockedBy: null }, { lockedBy: operatorId }],
        status: {
          in: [
            OutboundOrderStatus.PICK_PENDING,
            OutboundOrderStatus.SHORTAGE,
            OutboundOrderStatus.PICKING,
          ],
        },
      },
      data: {
        lockedBy: operatorId,
        lockedAt: new Date(),
        status: nextStatus,
        version: { increment: 1 },
      },
    });
    if (updated.count === 0) {
      throw new ConflictException(CLAIMED_BY_OTHER);
    }
    return this.getOrder(id);
  }

  /** 按拣货任务（或出库单）认领整单；冲突返回 403 以匹配作业任务 claim */
  async claimWorkTask(taskOrOrderId: string, operatorId: string) {
    const task = await this.prisma.pickTask.findUnique({
      where: { id: taskOrOrderId },
      select: { outboundOrderId: true },
    });
    const orderId = task?.outboundOrderId ?? taskOrOrderId;
    const order = await this.prisma.outboundOrder.findUnique({
      where: { id: orderId },
      select: { id: true },
    });
    if (!order) {
      throw new NotFoundException('作业任务不存在');
    }
    try {
      return await this.claim(order.id, operatorId);
    } catch (e) {
      if (e instanceof ConflictException) {
        throw new ForbiddenException(e.message);
      }
      throw e;
    }
  }

  async pick(id: string, dto: PickOutboundDto) {
    const order = await this.getOrderOrThrow(id);
    this.assertStatus(
      order,
      [
        OutboundOrderStatus.PICK_PENDING,
        OutboundOrderStatus.SHORTAGE,
        OutboundOrderStatus.PICKING,
      ],
      '拣货',
    );
    this.assertNotHeldByOther(order, dto.operatorId);
    if (!dto.tasks?.length) {
      throw new BadRequestException('拣货任务不能为空');
    }

    await this.prisma.$transaction(async (tx) => {
      for (const item of dto.tasks) {
        const task = order.pickTasks.find((t) => t.id === item.pickTaskId);
        if (!task) {
          throw new NotFoundException(`拣货任务不存在: ${item.pickTaskId}`);
        }
        if (task.status === PickTaskStatus.PICKED) {
          if (item.idempotencyKey && task.idempotencyKey === item.idempotencyKey) {
            continue;
          }
          await this.createExceptionRecord({
            ownerId: order.ownerId,
            refType: OUTBOUND_REF_TYPE,
            refId: order.id,
            refNo: order.orderNo,
            exceptionType: OutboundExceptionType.DUPLICATE_PICK,
            description: `拣货任务 ${task.id} 重复扫码`,
          });
          throw new ConflictException(`拣货任务已确认，防重复拣货: ${task.id}`);
        }
        if (task.status !== PickTaskStatus.PENDING) {
          throw new BadRequestException(`拣货任务状态不可拣货: ${task.status}`);
        }

        const taskQty = dec(task.qty);
        const pickedQty = item.pickedQty ?? taskQty;

        if (pickedQty > taskQty + 0.000001) {
          await this.createExceptionRecord({
            ownerId: order.ownerId,
            refType: OUTBOUND_REF_TYPE,
            refId: order.id,
            refNo: order.orderNo,
            exceptionType: OutboundExceptionType.PICK_OVER,
            exceptionQty: pickedQty - taskQty,
            description: `多拣 ${pickedQty - taskQty}，超额部分须退回原库`,
          });
          throw new BadRequestException(
            `拣货数量 ${pickedQty} 超过任务数量 ${taskQty}，多拣不可录入`,
          );
        }

        const inv = await tx.inventory.findUnique({
          where: { id: task.inventoryId },
          include: { location: true, goodsStatus: true, sku: true },
        });
        if (!inv || inv.ownerId !== order.ownerId) {
          throw new BadRequestException('库存货主不匹配');
        }
        if (
          !this.goodsStatus.isAllocatable(
            inv.goodsStatusCode,
            inv.goodsStatus.allocatable,
          )
        ) {
          throw new BadRequestException(
            `货物状态 ${inv.goodsStatusCode} 不可出库拣货`,
          );
        }
        if (item.locationCode && inv.location.code !== item.locationCode) {
          await this.createExceptionRecord({
            ownerId: order.ownerId,
            refType: OUTBOUND_REF_TYPE,
            refId: order.id,
            refNo: order.orderNo,
            exceptionType: OutboundExceptionType.WRONG_LOCATION,
            description: `扫库位 ${item.locationCode} 与分配库位 ${inv.location.code} 不符`,
          });
          throw new BadRequestException(
            `库位不符，正确储位: ${inv.location.code}`,
          );
        }
        if (item.cartonNo && inv.cartonNo && inv.cartonNo !== item.cartonNo) {
          throw new BadRequestException('箱号扫码不匹配');
        }
        if (dec(inv.qty) < pickedQty) {
          throw new BadRequestException('库存数量不足，无法拣货');
        }

        if (pickedQty < taskQty - 0.000001) {
          await this.createExceptionRecord({
            ownerId: order.ownerId,
            refType: OUTBOUND_REF_TYPE,
            refId: order.id,
            refNo: order.orderNo,
            skuId: inv.skuId,
            ownerMaterialNo: inv.ownerMaterialNo,
            exceptionType: OutboundExceptionType.PICK_SHORT,
            exceptionQty: taskQty - pickedQty,
            description: `短拣 ${taskQty - pickedQty}`,
          });
        }

        const idempotencyKey = item.idempotencyKey ?? `pick-${task.id}`;

        await tx.pickTask.update({
          where: { id: task.id },
          data: {
            status: PickTaskStatus.PICKED,
            qty: pickedQty,
            pickedAt: new Date(),
            operatorId: dto.operatorId,
            idempotencyKey,
          },
        });

        await tx.outboundOrderLine.update({
          where: { id: task.lineId },
          data: { pickedQty: { increment: pickedQty } },
        });
      }

      const freshTasks = await tx.pickTask.findMany({
        where: { outboundOrderId: id },
      });
      const allPicked = freshTasks.every(
        (t) => t.status === PickTaskStatus.PICKED,
      );
      const anyPicked = freshTasks.some(
        (t) => t.status === PickTaskStatus.PICKED,
      );

      let nextStatus = order.status;
      if (allPicked) nextStatus = OutboundOrderStatus.PICKED;
      else if (anyPicked) nextStatus = OutboundOrderStatus.PICKING;

      await tx.outboundOrder.update({
        where: { id },
        data: {
          status: nextStatus,
          lockedBy: dto.operatorId ?? order.lockedBy,
          lockedAt: anyPicked ? new Date() : order.lockedAt,
          version: { increment: 1 },
        },
      });
    });

    return this.getOrder(id);
  }

  /** PDA 扫码拣货：校验库位 + SKU 条码 + 批次 */
  async scanPick(orderId: string, dto: ScanPickDto) {
    const order = await this.getOrderOrThrow(orderId);
    const task = order.pickTasks.find((t) => t.id === dto.pickTaskId);
    if (!task) throw new NotFoundException('拣货任务不存在');

    const inv = await this.prisma.inventory.findUnique({
      where: { id: task.inventoryId },
      include: { location: true, sku: true },
    });
    if (!inv) throw new NotFoundException('库存不存在');

    if (inv.location.code !== dto.locationCode) {
      await this.createExceptionRecord({
        ownerId: order.ownerId,
        refType: OUTBOUND_REF_TYPE,
        refId: orderId,
        refNo: order.orderNo,
        exceptionType: OutboundExceptionType.WRONG_LOCATION,
        description: `扫库位 ${dto.locationCode} 与分配库位 ${inv.location.code} 不符`,
      });
      throw new BadRequestException(
        `库位不符，请前往 ${inv.location.code}`,
      );
    }

    const skuMatch =
      inv.sku.barcode === dto.skuBarcode ||
      inv.ownerMaterialNo === dto.skuBarcode ||
      inv.sku.companyMaterialNo === dto.skuBarcode ||
      inv.sku.materialNo === dto.skuBarcode ||
      (!!inv.cartonNo && inv.cartonNo === dto.skuBarcode);
    if (!skuMatch) {
      await this.createExceptionRecord({
        ownerId: order.ownerId,
        refType: OUTBOUND_REF_TYPE,
        refId: orderId,
        refNo: order.orderNo,
        skuId: inv.skuId,
        ownerMaterialNo: inv.ownerMaterialNo,
        exceptionType: OutboundExceptionType.WRONG_SKU,
        description: `扫商品码 ${dto.skuBarcode} 与单据 SKU 不一致`,
      });
      throw new BadRequestException('商品条码与单据 SKU 不一致');
    }

    if (dto.batchNo && inv.batchNo && inv.batchNo !== dto.batchNo) {
      await this.createExceptionRecord({
        ownerId: order.ownerId,
        refType: OUTBOUND_REF_TYPE,
        refId: orderId,
        refNo: order.orderNo,
        exceptionType: OutboundExceptionType.WRONG_BATCH,
        description: `批次 ${dto.batchNo} 与分配批次 ${inv.batchNo} 不符`,
      });
      throw new BadRequestException(`批次不符，可用批次: ${inv.batchNo ?? '无'}`);
    }

    return this.pick(orderId, {
      operatorId: dto.operatorId,
      tasks: [
        {
          pickTaskId: dto.pickTaskId,
          pickedQty: dto.pickedQty ?? dec(task.qty),
          idempotencyKey: dto.idempotencyKey,
          locationCode: dto.locationCode,
        },
      ],
    });
  }

  async verify(id: string, dto: VerifyOutboundDto) {
    const order = await this.getOrderOrThrow(id);
    this.assertStatus(order, [OutboundOrderStatus.PICKED], '复核');
    if (!dto.records?.length) {
      throw new BadRequestException('复核记录不能为空');
    }
    this.assertPickVerifySoD(order, dto.operatorId);

    await this.prisma.$transaction(async (tx) => {
      for (const rec of dto.records) {
        const task = order.pickTasks.find((t) => t.id === rec.pickTaskId);
        if (!task) {
          throw new NotFoundException(`拣货任务不存在: ${rec.pickTaskId}`);
        }
        if (task.status !== PickTaskStatus.PICKED) {
          throw new BadRequestException('仅已拣货任务可复核');
        }

        const existing = order.verifyRecords.find(
          (v) => v.pickTaskId === task.id,
        );
        if (existing) {
          const key = rec.idempotencyKey ?? `verify-${task.id}`;
          if (existing.idempotencyKey === key) continue;
          throw new ConflictException('该拣货任务已复核');
        }

        if (Math.abs(rec.verifiedQty - dec(task.qty)) > 0.000001) {
          throw new BadRequestException(
            `复核数量 ${rec.verifiedQty} 与拣货数量 ${dec(task.qty)} 不一致，已拦截`,
          );
        }

        const inv = await tx.inventory.findUnique({
          where: { id: task.inventoryId },
          include: { goodsStatus: true },
        });
        if (!inv) throw new NotFoundException('库存行不存在');
        await this.goodsStatus.validate(inv.goodsStatusCode, {
          requireAllocatable: true,
        });

        const idempotencyKey = rec.idempotencyKey ?? `verify-${task.id}`;

        await tx.verifyRecord.create({
          data: {
            outboundOrderId: id,
            pickTaskId: task.id,
            verifiedQty: rec.verifiedQty,
            idempotencyKey,
            operatorId: dto.operatorId,
          },
        });

        await tx.outboundOrderLine.update({
          where: { id: task.lineId },
          data: { verifiedQty: { increment: rec.verifiedQty } },
        });
      }

      const verifyCount = await tx.verifyRecord.count({
        where: { outboundOrderId: id },
      });
      const pickCount = await tx.pickTask.count({
        where: {
          outboundOrderId: id,
          status: PickTaskStatus.PICKED,
        },
      });

      if (verifyCount >= pickCount && pickCount > 0) {
        await tx.outboundOrder.update({
          where: { id },
          data: {
            status: OutboundOrderStatus.VERIFIED,
            version: { increment: 1 },
          },
        });
      }
    });

    return this.getOrder(id);
  }

  /** 确认出库：复核可选，PDA/手工均可从 PICKED 或 VERIFIED 确认发货 */
  async confirmShip(id: string, dto: ConfirmShipDto) {
    const order = await this.getOrderOrThrow(id);
    this.assertStatus(
      order,
      [OutboundOrderStatus.PICKED, OutboundOrderStatus.VERIFIED],
      '出库确认',
    );

    const tasks = order.pickTasks.filter(
      (t) => t.status === PickTaskStatus.PICKED,
    );
    if (!tasks.length) {
      throw new BadRequestException('无已拣货任务，无法出库');
    }

    if (order.status === OutboundOrderStatus.VERIFIED) {
      const verifiedTaskIds = new Set(
        order.verifyRecords.map((v) => v.pickTaskId),
      );
      for (const task of tasks) {
        if (!verifiedTaskIds.has(task.id)) {
          throw new BadRequestException('存在未复核的拣货任务，禁止出库');
        }
      }
    }

    for (const task of tasks) {
      await this.inventory.decrease(task.inventoryId, dec(task.qty), {
        ownerId: order.ownerId,
        refType: OUTBOUND_SHIP_REF_TYPE,
        refId: order.id,
        refLineId: task.lineId,
        operatorId: dto.operatorId,
        idempotencyKey: dto.idempotencyKey ?? `ship-${task.id}`,
        remark: `出库单 ${order.orderNo}`,
      });
    }

    const updated = await this.prisma.outboundOrder.update({
      where: { id },
      data: {
        status: OutboundOrderStatus.COMPLETED,
        lockedBy: null,
        lockedAt: null,
        version: { increment: 1 },
      },
    });

    return { data: updated };
  }

  async listExceptions(ownerId?: string, handleStatus?: string) {
    const where: Prisma.WmsExceptionWhereInput = {
      refType: OUTBOUND_REF_TYPE,
    };
    if (ownerId) where.ownerId = ownerId;
    if (handleStatus) where.handleStatus = handleStatus;
    const rows = await this.prisma.wmsException.findMany({
      where,
      orderBy: { occurredAt: 'desc' },
      take: 200,
    });
    return { data: rows };
  }

  async handleException(id: string, dto: HandleOutboundExceptionDto) {
    const ex = await this.prisma.wmsException.findUnique({ where: { id } });
    if (!ex) throw new NotFoundException('异常记录不存在');

    const updated = await this.prisma.wmsException.update({
      where: { id },
      data: {
        handleStatus: ExceptionHandleStatus.RESOLVED,
        handleResult: dto.handleResult,
        handleNote: dto.handleNote,
        approvedBy: dto.approvedBy,
        approvedAt: new Date(),
      },
    });
    return { data: updated };
  }

  private async createExceptionRecord(dto: CreateOutboundExceptionDto) {
    return this.prisma.wmsException.create({
      data: {
        ownerId: dto.ownerId,
        refType: dto.refType,
        refId: dto.refId,
        refNo: dto.refNo,
        skuId: dto.skuId,
        ownerMaterialNo: dto.ownerMaterialNo,
        exceptionType: dto.exceptionType,
        exceptionQty: dto.exceptionQty,
        description: dto.description,
        operatorId: dto.operatorId,
        handleStatus: ExceptionHandleStatus.OPEN,
      },
    });
  }

  private async findAllocatableInventory(
    order: OutboundWithLines,
    line: OutboundWithLines['lines'][number],
  ) {
    const rows = await this.prisma.inventory.findMany({
      where: {
        ownerId: order.ownerId,
        skuId: line.skuId,
        ownerMaterialNo: line.ownerMaterialNo,
        warehouseId: order.warehouseId,
        qty: { gt: 0 },
        ...(line.batchNo ? { batchNo: line.batchNo } : {}),
      },
      include: { goodsStatus: true },
      orderBy: [{ inboundDate: 'asc' }, { createdAt: 'asc' }],
    });

    return rows.filter((row) =>
      this.goodsStatus.isAllocatable(
        row.goodsStatusCode,
        row.goodsStatus.allocatable,
      ),
    );
  }

  private async assertAllocationNotFrozen(
    ownerId: string,
    warehouseId: string,
  ) {
    const frozen = await this.prisma.stocktake.findFirst({
      where: {
        ownerId,
        warehouseId,
        freezeAllocation: true,
        status: { in: ['FROZEN', 'COUNTING'] },
      },
    });
    if (frozen) {
      throw new BadRequestException(
        `全盘冻结中（${frozen.stocktakeNo}），暂停出库分配`,
      );
    }
  }

  private async loadOrder(id: string): Promise<OutboundWithLines> {
    const order = await this.prisma.outboundOrder.findUnique({
      where: { id },
      include: {
        lines: { include: { sku: true } },
        pickTasks: { include: pickTaskInclude },
        verifyRecords: true,
        owner: { select: { id: true, code: true, name: true } },
        customer: { select: { id: true, code: true, name: true } },
      },
    });
    if (!order) throw new NotFoundException('出库单不存在');
    return order;
  }

  private async getOrderOrThrow(id: string) {
    return this.loadOrder(id);
  }

  private assertStatus(
    order: { status: string },
    allowed: string[],
    action: string,
  ) {
    if (!allowed.includes(order.status)) {
      throw new BadRequestException(
        `出库单状态 ${order.status} 不允许${action}`,
      );
    }
  }

  private assertNotHeldByOther(
    order: { lockedBy?: string | null },
    operatorId?: string,
  ) {
    if (order.lockedBy && operatorId && order.lockedBy !== operatorId) {
      throw new ConflictException(CLAIMED_BY_OTHER);
    }
  }

  private assertPickVerifySoD(
    order: { pickTasks: Array<{ operatorId?: string | null }> },
    operatorId?: string,
  ) {
    if (process.env.WMS_SOD_PICK_VERIFY === 'false') return;
    if (!operatorId) return;
    const pickers = new Set(
      order.pickTasks
        .map((t) => t.operatorId)
        .filter((id): id is string => !!id),
    );
    if (pickers.has(operatorId)) {
      throw new ForbiddenException('拣货与复核须为不同人员');
    }
  }
}
