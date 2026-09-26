import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, PutawayTask } from '@prisma/client';
import { DataScopeService } from '../auth/data-scope.service';
import { PrismaService } from '../prisma/prisma.module';
import {
  INVENTORY_SERVICE,
  InventoryService,
} from '../inventory/inventory.service.interface';
import { GoodsStatusValidator } from '../inventory/goods-status.validator';
import { WorkflowService } from '../workflow/workflow.service';
import { resolveWorkflowCode } from '../workflow/workflow-exception.mapper';
import {
  assertLocationAcceptsSku,
  assertLocationUsable,
  assertTemperatureMatch,
} from '../master/location-rules';
import { SkuPackService } from '../master/sku-pack.service';
import {
  DEFAULT_RECEIVE_GOODS_STATUS,
  InboundOrderStatus,
  PUTAWAY_STORAGE_STATUSES,
  PutawayTaskStatus,
} from './inbound.constants';
import {
  ConfirmPutawayDto,
  CreateExceptionDto,
  CreateInboundAsnDto,
  CreateInboundOrderDto,
  CreatePutawayTasksDto,
  HandleExceptionDto,
  InboundOrderQueryDto,
  PrintPalletLabelDto,
  PublishOrderDto,
  ReceiveInboundDto,
  ScanReceiveDto,
  StartReceiveDto,
  SubmitIqcDto,
  UpdateInboundOrderDto,
} from './dto/inbound.dto';
import {
  ExceptionHandleStatus,
  ExceptionType,
  IqcResult,
  IqcStatus,
} from './inbound-exception.constants';

function genNo(prefix: string): string {
  const d = new Date();
  const ymd =
    `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}` +
    `${String(d.getDate()).padStart(2, '0')}`;
  const rnd = Math.floor(Math.random() * 9000 + 1000);
  return `${prefix}${ymd}${rnd}`;
}

@Injectable()
export class InboundService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(INVENTORY_SERVICE)
    private readonly inventory: InventoryService,
    private readonly goodsStatus: GoodsStatusValidator,
    private readonly workflow: WorkflowService,
    private readonly skuPack: SkuPackService,
    private readonly dataScope: DataScopeService,
  ) {}

  async listAsn(ownerId?: string) {
    const where: Prisma.InboundAsnWhereInput = {
      ...this.dataScope.ownerWhere(ownerId),
    };
    const rows = await this.prisma.inboundAsn.findMany({
      where,
      include: { owner: { select: { code: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return { data: rows };
  }

  async createAsn(dto: CreateInboundAsnDto) {
    this.dataScope.assertOwner(dto.ownerId);
    const owner = await this.prisma.owner.findUnique({
      where: { id: dto.ownerId },
    });
    if (!owner?.isActive) {
      throw new BadRequestException('货主不存在或已停用');
    }
    const row = await this.prisma.inboundAsn.create({
      data: {
        ownerId: dto.ownerId,
        asnNo: dto.asnNo,
        supplierId: dto.supplierId,
        expectedArrivalDate: dto.expectedArrivalDate
          ? new Date(dto.expectedArrivalDate)
          : undefined,
        purchaseOrderNo: dto.purchaseOrderNo,
        factoryCode: dto.factoryCode,
      },
    });
    return { data: row };
  }

  async listOrders(ownerId?: string, status?: string) {
    const where: Prisma.InboundOrderWhereInput = {
      ...this.dataScope.ownerWhere(ownerId),
    };
    if (status) where.status = status;
    const rows = await this.prisma.inboundOrder.findMany({
      where,
      include: {
        asn: { select: { asnNo: true } },
        lines: true,
        owner: { select: { code: true, name: true } },
        customer: { select: { id: true, code: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return { data: rows };
  }

  async getOrder(id: string) {
    const order = await this.prisma.inboundOrder.findUnique({
      where: { id },
      include: {
        asn: true,
        owner: { select: { id: true, code: true, name: true, defaultGoodsStatus: true } },
        lines: { include: { sku: { select: { materialNo: true, nameCn: true, barcode: true } } } },
        receiveLines: true,
        putawayTasks: true,
        iqcInspections: true,
      },
    });
    if (!order) throw new NotFoundException('入库单不存在');
    this.dataScope.assertOwner(order.ownerId);
    return { data: order };
  }

  async createOrder(dto: CreateInboundOrderDto) {
    this.dataScope.assertOwner(dto.ownerId);
    if (dto.asnId) {
      const asn = await this.prisma.inboundAsn.findUnique({
        where: { id: dto.asnId },
      });
      if (!asn) throw new BadRequestException('ASN 不存在');
      if (asn.ownerId !== dto.ownerId) {
        throw new BadRequestException('ASN 与货主不匹配');
      }
    }

    if (dto.deliveryNoteNo?.trim()) {
      const dup = await this.prisma.inboundOrder.findFirst({
        where: {
          deliveryNoteNo: dto.deliveryNoteNo.trim(),
          status: { notIn: ['CANCELLED'] },
        },
      });
      if (dup) {
        throw new BadRequestException(
          `送货单号 ${dto.deliveryNoteNo} 已存在，DN 须唯一`,
        );
      }
    }

    if (!dto.lines?.length) {
      throw new BadRequestException('入库单明细不能为空');
    }

    for (const line of dto.lines) {
      const sku = await this.prisma.sku.findUnique({ where: { id: line.skuId } });
      if (!sku || sku.ownerId !== dto.ownerId) {
        throw new BadRequestException(`SKU 与货主不匹配: ${line.ownerMaterialNo}`);
      }
      if (sku.materialNo !== line.ownerMaterialNo) {
        throw new BadRequestException(
          `货主物料号不匹配: 期望 ${sku.materialNo}, 收到 ${line.ownerMaterialNo}`,
        );
      }
    }

    if (dto.customerId) {
      await this.assertCustomerSkus(dto.customerId, dto.lines.map((l) => l.skuId));
    }

    const order = await this.prisma.inboundOrder.create({
      data: {
        ownerId: dto.ownerId,
        orderNo: genNo('IN'),
        asnId: dto.asnId,
        warehouseId: dto.warehouseId,
        customerId: dto.customerId,
        purchaseOrderNo: dto.purchaseOrderNo,
        customerOrderNo: dto.customerOrderNo,
        deliveryNoteNo: dto.deliveryNoteNo?.trim(),
        supplierId: dto.supplierId,
        driverPhone: dto.driverPhone,
        driverName: dto.driverName,
        licensePlate: dto.licensePlate,
        expectedArrivalDate: dto.expectedArrivalDate
          ? new Date(dto.expectedArrivalDate)
          : undefined,
        status: InboundOrderStatus.DRAFT,
        lines: {
          create: dto.lines.map((l) => ({
            skuId: l.skuId,
            ownerMaterialNo: l.ownerMaterialNo,
            batchNo: l.batchNo,
            expectedQty: l.expectedQty,
            requiresQc: l.requiresQc ?? false,
            productionDate: l.productionDate ? new Date(l.productionDate) : undefined,
            expiryDate: l.expiryDate ? new Date(l.expiryDate) : undefined,
            serialNumbers: l.serialNumbers?.length ? l.serialNumbers : undefined,
          })),
        },
      },
      include: { lines: true, asn: true, customer: { select: { id: true, code: true, name: true } } },
    });

    await this.ensureIqcChecklist(order.id);
    return { data: order };
  }

  async updateOrder(id: string, dto: UpdateInboundOrderDto) {
    const order = await this.getOrderOrThrow(id);
    this.assertStatus(order, [InboundOrderStatus.DRAFT], '修改');

    if (dto.deliveryNoteNo?.trim()) {
      const dup = await this.prisma.inboundOrder.findFirst({
        where: {
          deliveryNoteNo: dto.deliveryNoteNo.trim(),
          id: { not: id },
          status: { notIn: ['CANCELLED'] },
        },
      });
      if (dup) {
        throw new BadRequestException(
          `送货单号 ${dto.deliveryNoteNo} 已存在，DN 须唯一`,
        );
      }
    }

    if (!dto.lines?.length) {
      throw new BadRequestException('入库单明细不能为空');
    }

    for (const line of dto.lines) {
      const sku = await this.prisma.sku.findUnique({ where: { id: line.skuId } });
      if (!sku || sku.ownerId !== order.ownerId) {
        throw new BadRequestException(`SKU 与货主不匹配: ${line.ownerMaterialNo}`);
      }
      if (sku.materialNo !== line.ownerMaterialNo) {
        throw new BadRequestException(
          `货主物料号不匹配: 期望 ${sku.materialNo}, 收到 ${line.ownerMaterialNo}`,
        );
      }
    }

    if (dto.customerId) {
      await this.assertCustomerSkus(dto.customerId, dto.lines.map((l) => l.skuId));
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.inboundOrderLine.deleteMany({ where: { inboundOrderId: id } });
      return tx.inboundOrder.update({
        where: { id },
        data: {
          asnId: dto.asnId,
          warehouseId: dto.warehouseId,
          customerId: dto.customerId ?? null,
          purchaseOrderNo: dto.purchaseOrderNo,
          customerOrderNo: dto.customerOrderNo,
          deliveryNoteNo: dto.deliveryNoteNo?.trim(),
          supplierId: dto.supplierId,
          driverPhone: dto.driverPhone,
          driverName: dto.driverName,
          licensePlate: dto.licensePlate,
          expectedArrivalDate: dto.expectedArrivalDate
            ? new Date(dto.expectedArrivalDate)
            : undefined,
          version: { increment: 1 },
          lines: {
            create: dto.lines.map((l) => ({
              skuId: l.skuId,
              ownerMaterialNo: l.ownerMaterialNo,
              batchNo: l.batchNo,
              expectedQty: l.expectedQty,
              requiresQc: l.requiresQc ?? false,
              productionDate: l.productionDate ? new Date(l.productionDate) : undefined,
              expiryDate: l.expiryDate ? new Date(l.expiryDate) : undefined,
              serialNumbers: l.serialNumbers?.length ? l.serialNumbers : undefined,
            })),
          },
        },
        include: {
          lines: true,
          asn: true,
          customer: { select: { id: true, code: true, name: true } },
        },
      });
    });

    await this.ensureIqcChecklist(updated.id);
    return { data: updated };
  }

  async deleteOrder(id: string) {
    const order = await this.getOrderOrThrow(id);
    this.assertStatus(order, [InboundOrderStatus.DRAFT], '删除');

    const receiveCount = await this.prisma.receiveLine.count({
      where: { inboundOrderId: id },
    });
    if (receiveCount > 0) {
      throw new BadRequestException('已有收货记录，不能删除');
    }

    await this.prisma.inboundOrder.delete({ where: { id } });
    return { data: { id, deleted: true } };
  }

  /** 待收货/收货中且无实收记录时，退回初始状态以便编辑 */
  async revertToDraft(id: string) {
    const order = await this.getOrderOrThrow(id);
    this.assertStatus(
      order,
      [InboundOrderStatus.PENDING, InboundOrderStatus.RECEIVING],
      '退回编辑',
    );

    const receiveCount = await this.prisma.receiveLine.count({
      where: { inboundOrderId: id },
    });
    if (receiveCount > 0) {
      throw new BadRequestException('已有收货记录，无法退回编辑');
    }

    const anyReceived = order.lines.some((l) => l.receivedQty.gt(new Prisma.Decimal(0)));
    if (anyReceived) {
      throw new BadRequestException('已有收货数量，无法退回编辑');
    }

    const updated = await this.prisma.inboundOrder.update({
      where: { id },
      data: {
        status: InboundOrderStatus.DRAFT,
        lockedBy: null,
        lockedAt: null,
        version: { increment: 1 },
      },
      include: {
        lines: true,
        asn: true,
        customer: { select: { id: true, code: true, name: true } },
      },
    });
    return { data: updated };
  }

  private async assertCustomerSkus(customerId: string, skuIds: string[]) {
    const customer = await this.prisma.customer.findUnique({ where: { id: customerId } });
    if (!customer?.isActive) {
      throw new BadRequestException('客户不存在或已停用');
    }
    const links = await this.prisma.customerSku.findMany({
      where: { customerId, skuId: { in: skuIds } },
      select: { skuId: true },
    });
    const linked = new Set(links.map((l) => l.skuId));
    const missing = skuIds.filter((id) => !linked.has(id));
    if (missing.length > 0) {
      throw new BadRequestException('所选 SKU 未关联该客户，请重新选择');
    }
  }

  /** 发布入库单：进入待收货，推送司机预约提醒 */
  async publishOrder(id: string, dto: PublishOrderDto) {
    const order = await this.getOrderOrThrow(id);
    this.assertStatus(order, [InboundOrderStatus.DRAFT], '发布');
    if (!order.lines.length) {
      throw new BadRequestException('入库单无明细');
    }

    const pendingIqc = await this.prisma.iqcInspection.count({
      where: { inboundOrderId: id, status: IqcStatus.PENDING },
    });
    if (pendingIqc > 0) {
      // 需质检物料已生成清单，允许发布但提示
    }

    const notifyPayload = {
      driverPhone: order.driverPhone,
      orderNo: order.orderNo,
      purchaseOrderNo: order.purchaseOrderNo,
      message: `您的入库订单 ${order.orderNo} 已发布，请通过小程序预约送货时段`,
    };

    const updated = await this.prisma.inboundOrder.update({
      where: { id },
      data: {
        status: InboundOrderStatus.PENDING,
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
      [InboundOrderStatus.DRAFT, InboundOrderStatus.PENDING],
      '作废',
    );
    const updated = await this.prisma.inboundOrder.update({
      where: { id },
      data: { status: InboundOrderStatus.CANCELLED, version: { increment: 1 } },
    });
    return { data: updated };
  }

  async startReceive(id: string, dto: StartReceiveDto) {
    const order = await this.getOrderOrThrow(id);
    this.assertStatus(order, [InboundOrderStatus.PENDING], '开始收货');
    const updated = await this.prisma.inboundOrder.update({
      where: { id },
      data: {
        status: InboundOrderStatus.RECEIVING,
        lockedBy: dto.operatorId ?? this.dataScope.actorId(),
        lockedAt: new Date(),
        version: { increment: 1 },
      },
    });
    return { data: updated };
  }

  async receive(id: string, dto: ReceiveInboundDto) {
    const order = await this.prisma.inboundOrder.findUnique({
      where: { id },
      include: {
        owner: true,
        asn: true,
        lines: { include: { sku: true } },
      },
    });
    if (!order) throw new NotFoundException('入库单不存在');
    this.dataScope.assertOwner(order.ownerId);

    // 无 PO 临时收货须走审批
    if (!order.asnId && !order.purchaseOrderNo) {
      const approved = await this.prisma.wmsException.findFirst({
        where: {
          refType: 'INBOUND_ORDER',
          refId: order.id,
          exceptionType: ExceptionType.NO_PO,
          handleStatus: ExceptionHandleStatus.RESOLVED,
          handleResult: 'SPECIAL_RECEIVE',
        },
      });
      if (!approved) {
        await this.createExceptionRecord({
          ownerId: order.ownerId,
          refType: 'INBOUND_ORDER',
          refId: order.id,
          refNo: order.orderNo,
          exceptionType: ExceptionType.NO_PO,
          description: '无 PO 采购订单送货，需审批后方可收货',
        });
        throw new BadRequestException(
          '无 PO 订单不允许正常收货，已创建异常台账，请提交「临时无 PO 收货审批」',
        );
      }
    }

    if (order.deliveryNoteNo) {
      const dupReceive = await this.prisma.inboundOrder.findFirst({
        where: {
          deliveryNoteNo: order.deliveryNoteNo,
          id: { not: order.id },
          status: { in: ['RECEIVED', 'PUTAWAY', 'COMPLETED'] },
        },
      });
      if (dupReceive) {
        await this.createExceptionRecord({
          ownerId: order.ownerId,
          refType: 'INBOUND_ORDER',
          refId: order.id,
          refNo: order.orderNo,
          exceptionType: ExceptionType.DN_DUPLICATE,
          description: `DN ${order.deliveryNoteNo} 重复收货`,
        });
        throw new BadRequestException(`送货单 ${order.deliveryNoteNo} 已收货，DN 重复`);
      }
    }

    this.assertStatus(
      order,
      [InboundOrderStatus.RECEIVING, InboundOrderStatus.PENDING],
      '收货',
    );

    const results: Array<{
      receiveLineId: string;
      inventoryId: string;
      transactionId: string;
      idempotent: boolean;
    }> = [];

    for (const lineDto of dto.lines) {
      const existing = await this.prisma.receiveLine.findUnique({
        where: { idempotencyKey: lineDto.idempotencyKey },
      });
      if (existing) {
        const txn = await this.prisma.inventoryTransaction.findUnique({
          where: { idempotencyKey: lineDto.idempotencyKey },
        });
        results.push({
          receiveLineId: existing.id,
          inventoryId: txn?.inventoryId ?? '',
          transactionId: txn?.id ?? '',
          idempotent: true,
        });
        continue;
      }

      const orderLine = order.lines.find((l) => l.id === lineDto.lineId);
      if (!orderLine) {
        throw new BadRequestException(`入库明细不存在: ${lineDto.lineId}`);
      }
      if (orderLine.ownerMaterialNo !== orderLine.sku.materialNo) {
        throw new BadRequestException('货主物料号与 SKU 不一致');
      }

      const newTotal = orderLine.receivedQty.plus(lineDto.qty);
      if (newTotal.gt(orderLine.expectedQty)) {
        const overQty = newTotal.minus(orderLine.expectedQty);
        await this.createExceptionRecord({
          ownerId: order.ownerId,
          refType: 'INBOUND_ORDER',
          refId: order.id,
          refNo: order.orderNo,
          skuId: orderLine.skuId,
          ownerMaterialNo: orderLine.ownerMaterialNo,
          exceptionType: ExceptionType.OVER_RECEIVE,
          exceptionQty: Number(overQty),
          description: `超收: 预约 ${orderLine.expectedQty}, 累计 ${newTotal}`,
        });
        throw new BadRequestException(
          `实收数量超过预约（超收 ${overQty}），已记录异常台账，需审批后特采收货`,
        );
      }

      if (orderLine.requiresQc) {
        const iqc = await this.prisma.iqcInspection.findFirst({
          where: { lineId: orderLine.id, status: IqcStatus.COMPLETED },
        });
        if (!iqc) {
          throw new BadRequestException(
            `物料 ${orderLine.ownerMaterialNo} 需质检，请先完成 IQC 检验`,
          );
        }
        if (iqc.result === IqcResult.FAIL) {
          throw new BadRequestException('IQC 不合格，不允许收货入库');
        }
      }

      const sku = orderLine.sku;
      if (sku.expiryManaged && !orderLine.batchNo && !orderLine.expiryDate) {
        await this.createExceptionRecord({
          ownerId: order.ownerId,
          refType: 'INBOUND_ORDER',
          refId: order.id,
          refNo: order.orderNo,
          skuId: orderLine.skuId,
          ownerMaterialNo: orderLine.ownerMaterialNo,
          exceptionType: ExceptionType.BATCH_MISSING,
          description: '效期管控物料缺少批次/生产日期',
        });
        throw new BadRequestException('效期管控物料须填写批次号或生产日期');
      }

      const goodsStatusCode =
        lineDto.goodsStatusCode ??
        order.owner.defaultGoodsStatus ??
        DEFAULT_RECEIVE_GOODS_STATUS;
      await this.goodsStatus.validate(goodsStatusCode);

      const location = await this.prisma.location.findUnique({
        where: { id: lineDto.locationId },
        include: { zone: true, compartment: true },
      });
      this.validateLocationForInbound(location, sku);

      const { inventoryId, transactionId } = await this.inventory.increase(
        {
          ownerId: order.ownerId,
          locationId: lineDto.locationId,
          skuId: orderLine.skuId,
          ownerMaterialNo: orderLine.ownerMaterialNo,
          batchNo: orderLine.batchNo ?? undefined,
          goodsStatusCode,
          palletBarcode: lineDto.palletBarcode,
          cartonNo: lineDto.cartonNo,
          purchaseOrderNo: order.asn?.purchaseOrderNo ?? undefined,
          factoryCode: order.asn?.factoryCode ?? undefined,
          inboundDate: new Date(),
        },
        lineDto.qty,
        {
          ownerId: order.ownerId,
          refType: 'RECEIVE_LINE',
          refId: order.id,
          refLineId: orderLine.id,
          operatorId: lineDto.operatorId,
          idempotencyKey: lineDto.idempotencyKey,
        },
      );

      const receiveLine = await this.prisma.$transaction(async (tx) => {
        await tx.inboundOrderLine.update({
          where: { id: orderLine.id },
          data: { receivedQty: { increment: lineDto.qty } },
        });
        return tx.receiveLine.create({
          data: {
            inboundOrderId: order.id,
            lineId: orderLine.id,
            ownerId: order.ownerId,
            locationId: lineDto.locationId,
            qty: lineDto.qty,
            goodsStatusCode,
            palletBarcode: lineDto.palletBarcode,
            cartonNo: lineDto.cartonNo,
            idempotencyKey: lineDto.idempotencyKey,
            operatorId: lineDto.operatorId,
          },
        });
      });

      results.push({
        receiveLineId: receiveLine.id,
        inventoryId,
        transactionId,
        idempotent: false,
      });
    }

    await this.refreshOrderStatusAfterReceive(id);

    const updated = await this.getOrder(id);
    return { data: { results, order: updated.data } };
  }

  async createPutawayTasks(orderId: string, dto: CreatePutawayTasksDto) {
    const order = await this.getOrderOrThrow(orderId);
    this.assertStatus(
      order,
      [InboundOrderStatus.RECEIVED, InboundOrderStatus.PUTAWAY],
      '生成上架任务',
    );

    const created: PutawayTask[] = [];
    for (const task of dto.tasks) {
      const receiveLine = await this.prisma.receiveLine.findUnique({
        where: { id: task.receiveLineId },
        include: {
          putawayTasks: { where: { status: PutawayTaskStatus.PENDING } },
          line: { include: { sku: true } },
        },
      });
      if (!receiveLine || receiveLine.inboundOrderId !== orderId) {
        throw new BadRequestException('收货明细不存在或不属于该入库单');
      }

      const pendingQty = receiveLine.putawayTasks.reduce(
        (sum, t) => sum.plus(t.qty),
        new Prisma.Decimal(0),
      );
      const confirmedQty = await this.prisma.putawayTask.aggregate({
        where: {
          receiveLineId: task.receiveLineId,
          status: PutawayTaskStatus.CONFIRMED,
        },
        _sum: { qty: true },
      });
      const remain = receiveLine.qty
        .minus(confirmedQty._sum.qty ?? 0)
        .minus(pendingQty);
      if (new Prisma.Decimal(task.qty).gt(remain)) {
        throw new BadRequestException(
          `上架数量超过可上架余量: 收货 ${receiveLine.qty}, 剩余 ${remain}`,
        );
      }

      const toLocation = await this.prisma.location.findUnique({
        where: { id: task.toLocationId },
        include: { zone: true, compartment: true },
      });
      this.validateLocationForInbound(toLocation, receiveLine.line.sku);

      if (task.goodsStatusCode) {
        await this.validatePutawayTargetStatus(
          receiveLine.goodsStatusCode,
          toLocation.zone?.zoneType ?? '',
          task.goodsStatusCode,
        );
      } else if (toLocation.zone?.zoneType === 'STORAGE') {
        await this.validatePutawayTargetStatus(
          receiveLine.goodsStatusCode,
          toLocation.zone.zoneType,
          receiveLine.goodsStatusCode,
        );
      }

      const row = await this.prisma.putawayTask.create({
        data: {
          inboundOrderId: orderId,
          receiveLineId: task.receiveLineId,
          fromLocationId: receiveLine.locationId,
          toLocationId: task.toLocationId,
          qty: task.qty,
          status: PutawayTaskStatus.PENDING,
        },
      });
      created.push(row);
    }

    if (order.status === InboundOrderStatus.RECEIVED) {
      await this.prisma.inboundOrder.update({
        where: { id: orderId },
        data: { status: InboundOrderStatus.PUTAWAY, version: { increment: 1 } },
      });
    }

    return { data: created };
  }

  async listPutawayTasks(params: {
    status?: string;
    inboundOrderId?: string;
  }) {
    const where: Prisma.PutawayTaskWhereInput = {};
    if (params.status) where.status = params.status;
    if (params.inboundOrderId) where.inboundOrderId = params.inboundOrderId;
    const ownerIn = this.dataScope.ownerIdInFilter();
    if (ownerIn) {
      where.inboundOrder = { ownerId: ownerIn };
    }
    const rows = await this.prisma.putawayTask.findMany({
      where,
      include: {
        inboundOrder: { select: { orderNo: true, ownerId: true, status: true } },
        receiveLine: {
          include: {
            line: { select: { ownerMaterialNo: true, batchNo: true, skuId: true } },
          },
        },
      },
      orderBy: { id: 'desc' },
    });
    return { data: rows };
  }

  async confirmPutaway(taskId: string, dto: ConfirmPutawayDto) {
    const task = await this.prisma.putawayTask.findUnique({
      where: { id: taskId },
      include: {
        inboundOrder: { include: { owner: true, asn: true } },
        receiveLine: { include: { line: { include: { sku: true } } } },
      },
    });
    if (!task) throw new NotFoundException('上架任务不存在');
    this.dataScope.assertOwner(task.inboundOrder.ownerId);
    if (task.status === PutawayTaskStatus.CONFIRMED) {
      const key = dto.idempotencyKey ?? `putaway-${taskId}`;
      const txn = await this.prisma.inventoryTransaction.findUnique({
        where: { idempotencyKey: `${key}:out` },
      });
      return {
        data: {
          task,
          fromTransactionId: txn?.id,
          toTransactionId: txn?.id,
          idempotent: true,
        },
      };
    }
    if (task.status !== PutawayTaskStatus.PENDING) {
      throw new BadRequestException('上架任务状态不允许确认');
    }

    const toLocation = await this.prisma.location.findUnique({
      where: { id: task.toLocationId },
        include: { zone: true, compartment: true },
      });
    this.validateLocationForInbound(toLocation, task.receiveLine.line.sku);

    const targetStatus =
      dto.goodsStatusCode ?? task.receiveLine.goodsStatusCode;
    await this.validatePutawayTargetStatus(
      task.receiveLine.goodsStatusCode,
      toLocation.zone?.zoneType ?? '',
      targetStatus,
    );

    const fromInventory = await this.findReceiveInventory(task.receiveLine, task.qty);
    const idempotencyKey = dto.idempotencyKey ?? `putaway-${taskId}`;

    const transferResult = await this.inventory.transfer(
      fromInventory.id,
      {
        locationId: task.toLocationId,
        goodsStatusCode: targetStatus,
        skuId: task.receiveLine.line.skuId,
        ownerMaterialNo: task.receiveLine.line.ownerMaterialNo,
        batchNo: task.receiveLine.line.batchNo ?? undefined,
        palletBarcode: task.receiveLine.palletBarcode ?? undefined,
        cartonNo: task.receiveLine.cartonNo ?? undefined,
        purchaseOrderNo: task.inboundOrder.asn?.purchaseOrderNo ?? undefined,
        factoryCode: task.inboundOrder.asn?.factoryCode ?? undefined,
      },
      Number(task.qty),
      {
        ownerId: task.inboundOrder.ownerId,
        refType: 'PUTAWAY',
        refId: task.inboundOrderId,
        refLineId: task.id,
        operatorId: dto.operatorId,
        idempotencyKey,
      },
    );

    const updatedTask = await this.prisma.putawayTask.update({
      where: { id: taskId },
      data: {
        status: PutawayTaskStatus.CONFIRMED,
        confirmedAt: new Date(),
        operatorId: dto.operatorId,
      },
    });

    await this.refreshOrderStatusAfterPutaway(task.inboundOrderId);

    return {
      data: {
        task: updatedTask,
        ...transferResult,
        idempotent: false,
      },
    };
  }

  async queryOrders(dto: InboundOrderQueryDto) {
    const page = dto.page ?? 1;
    const pageSize = Math.min(dto.pageSize ?? 20, 200);
    const where: Prisma.InboundOrderWhereInput = {
      ...this.dataScope.ownerWhere(dto.ownerId),
    };
    if (dto.status) where.status = dto.status;
    if (dto.orderNo?.trim()) {
      where.orderNo = { contains: dto.orderNo.trim(), mode: 'insensitive' };
    }
    if (dto.ownerMaterialNo || dto.batchNo || dto.goodsStatus) {
      where.lines = {
        some: {
          ...(dto.ownerMaterialNo
            ? { ownerMaterialNo: { contains: dto.ownerMaterialNo, mode: 'insensitive' } }
            : {}),
          ...(dto.batchNo ? { batchNo: dto.batchNo } : {}),
        },
      };
    }

    const [total, rows] = await Promise.all([
      this.prisma.inboundOrder.count({ where }),
      this.prisma.inboundOrder.findMany({
        where,
        include: {
          asn: { select: { asnNo: true } },
          lines: true,
          receiveLines: dto.goodsStatus
            ? { where: { goodsStatusCode: dto.goodsStatus } }
            : true,
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return { data: rows, total, page, pageSize };
  }

  async listExceptions(ownerId?: string, handleStatus?: string) {
    const where: Prisma.WmsExceptionWhereInput = {
      ...this.dataScope.ownerWhere(ownerId),
    };
    if (handleStatus) where.handleStatus = handleStatus;
    const rows = await this.prisma.wmsException.findMany({
      where,
      orderBy: { occurredAt: 'desc' },
      take: 200,
    });
    return { data: rows };
  }

  async createException(dto: CreateExceptionDto) {
    this.dataScope.assertOwner(dto.ownerId);
    const row = await this.createExceptionRecord(dto);
    return { data: row };
  }

  async handleException(id: string, dto: HandleExceptionDto) {
    const ex = await this.prisma.wmsException.findUnique({ where: { id } });
    if (!ex) throw new NotFoundException('异常记录不存在');
    this.dataScope.assertOwner(ex.ownerId);

    const wf = await this.workflow.getInstanceByBusiness('WMS_EXCEPTION', id);
    if (wf.data && ['PENDING', 'IN_APPROVAL'].includes(wf.data.status)) {
      throw new BadRequestException('该异常正在审批中，请通过审批待办处理');
    }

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

  async listIqc(orderId: string) {
    await this.ensureIqcChecklist(orderId);
    const rows = await this.prisma.iqcInspection.findMany({
      where: { inboundOrderId: orderId },
      include: {
        sku: { select: { materialNo: true, nameCn: true } },
        line: { select: { ownerMaterialNo: true, expectedQty: true } },
      },
    });
    return { data: rows };
  }

  async submitIqc(orderId: string, dto: SubmitIqcDto) {
    const order = await this.getOrderOrThrow(orderId);
    const line = order.lines.find((l) => l.id === dto.lineId);
    if (!line) throw new BadRequestException('明细不存在');

    const iqc = await this.prisma.iqcInspection.findFirst({
      where: { inboundOrderId: orderId, lineId: dto.lineId },
    });
    if (!iqc) throw new NotFoundException('质检清单不存在');

    const updated = await this.prisma.iqcInspection.update({
      where: { id: iqc.id },
      data: {
        sampleQty: dto.sampleQty,
        result: dto.result,
        status: IqcStatus.COMPLETED,
        inspectedBy: dto.inspectedBy,
        inspectedAt: new Date(),
        remark: dto.remark,
      },
    });
    return { data: updated };
  }

  async printPalletLabel(orderId: string, dto: PrintPalletLabelDto) {
    const order = await this.getOrderOrThrow(orderId);
    const line = order.lines.find((l) => l.id === dto.lineId);
    if (!line) throw new BadRequestException('明细不存在');

    const barcode = `PLT-${order.orderNo}-${line.ownerMaterialNo}-${Date.now()}`;
    const label = await this.prisma.palletLabel.create({
      data: {
        inboundOrderId: orderId,
        lineId: dto.lineId,
        barcode,
        qty: dto.qty,
        printedAt: new Date(),
        printedBy: dto.printedBy,
      },
    });
    return { data: label };
  }

  /** 解析扫码条码：匹配明细行与包装单位（不执行收货） */
  async resolveScanBarcode(orderId: string, barcode: string) {
    const order = await this.prisma.inboundOrder.findUnique({
      where: { id: orderId },
      include: { lines: { include: { sku: true } } },
    });
    if (!order) throw new NotFoundException('入库单不存在');

    const palletLabel = await this.prisma.palletLabel.findUnique({
      where: { barcode },
    });
    if (palletLabel) {
      if (palletLabel.inboundOrderId !== orderId) {
        throw new BadRequestException('托盘码不属于当前入库单');
      }
      const line = order.lines.find((l) => l.id === palletLabel.lineId);
      return {
        data: {
          lineId: palletLabel.lineId,
          ownerMaterialNo: line?.ownerMaterialNo,
          matchType: 'PALLET_LABEL' as const,
          unitCode: 'PALLET',
          eaRatio: 1,
          qtyUnitLabel: '托',
        },
      };
    }

    const resolved = await this.matchScanBarcode(order, barcode);
    return {
      data: {
        lineId: resolved.lineId,
        ownerMaterialNo: resolved.ownerMaterialNo,
        matchType: resolved.matchType,
        unitCode: resolved.packUnit,
        eaRatio: resolved.eaRatio,
        qtyUnitLabel: resolved.packUnit === 'EA' ? 'EA' : resolved.packUnit,
      },
    };
  }

  /** PDA 扫码收货：支持 SKU 条码、wh_sku_pack 箱码/托码、系统托盘码 */
  async scanReceive(orderId: string, dto: ScanReceiveDto) {
    const order = await this.prisma.inboundOrder.findUnique({
      where: { id: orderId },
      include: {
        owner: true,
        asn: true,
        lines: { include: { sku: true } },
      },
    });
    if (!order) throw new NotFoundException('入库单不存在');

    let lineId: string | undefined;
    let palletBarcode: string | undefined;
    let cartonNo: string | undefined;
    let packUnit = 'EA';
    let eaRatio = 1;

    const palletLabel = await this.prisma.palletLabel.findUnique({
      where: { barcode: dto.barcode },
    });
    if (palletLabel) {
      if (palletLabel.inboundOrderId !== orderId) {
        throw new BadRequestException('托盘码不属于当前入库单');
      }
      lineId = palletLabel.lineId;
      palletBarcode = dto.barcode;
      packUnit = 'PALLET';
      if (palletLabel.usedAt) {
        await this.createExceptionRecord({
          ownerId: order.ownerId,
          refType: 'INBOUND_ORDER',
          refId: orderId,
          refNo: order.orderNo,
          exceptionType: ExceptionType.DUPLICATE_PUTAWAY,
          description: `托盘码 ${dto.barcode} 重复扫码`,
        });
        throw new BadRequestException('托盘码已使用，防重复收货');
      }
    } else {
      const resolved = await this.matchScanBarcode(order, dto.barcode);
      lineId = resolved.lineId;
      palletBarcode = resolved.palletBarcode;
      cartonNo = resolved.cartonNo;
      packUnit = resolved.packUnit;
      eaRatio = resolved.eaRatio;
    }

    const eaQty = dto.qty * eaRatio;

    const line = order.lines.find((l) => l.id === lineId);
    if (line?.sku.serialManaged && dto.isPda) {
      if (dto.qty !== 1 || eaQty !== 1) {
        throw new BadRequestException('序列号管理 SKU 在 PDA 上须逐件扫描，每次数量必须为 1');
      }
    }

    const result = await this.receive(orderId, {
      lines: [
        {
          lineId: lineId!,
          locationId: dto.locationId,
          qty: eaQty,
          idempotencyKey: dto.idempotencyKey,
          goodsStatusCode: dto.goodsStatusCode ?? 'GOOD',
          palletBarcode,
          cartonNo,
          operatorId: dto.operatorId,
        },
      ],
    });

    if (palletLabel) {
      await this.prisma.palletLabel.update({
        where: { id: palletLabel.id },
        data: { usedAt: new Date() },
      });
    }

    return {
      ...result,
      packConversion: {
        inputQty: dto.qty,
        unitCode: packUnit,
        eaRatio,
        eaQty,
      },
    };
  }

  private async matchScanBarcode(
    order: {
      id: string;
      ownerId: string;
      orderNo: string;
      lines: Array<{
        id: string;
        skuId: string;
        ownerMaterialNo: string;
        sku: { barcode: string; companyMaterialNo: string };
      }>;
    },
    barcode: string,
  ) {
    const skuIds = order.lines.map((l) => l.skuId);
    const packHit = await this.skuPack.findByBarcodeAmongSkus(skuIds, barcode);
    if (packHit) {
      const line = order.lines.find((l) => l.skuId === packHit.skuId);
      if (!line) {
        throw new BadRequestException('包装条码对应 SKU 不在本入库单');
      }
      const unitCode = packHit.unitCode.toUpperCase();
      const eaRatio = Number(packHit.eaRatio);
      return {
        lineId: line.id,
        ownerMaterialNo: line.ownerMaterialNo,
        matchType: 'PACK_LEVEL' as const,
        packUnit: unitCode,
        eaRatio: eaRatio > 0 ? eaRatio : 1,
        cartonNo:
          unitCode === 'BOX' || packHit.level === 2 ? barcode : undefined,
        palletBarcode:
          unitCode === 'PALLET' || packHit.level >= 3 ? barcode : undefined,
      };
    }

    const matchedLine = order.lines.find(
      (l) =>
        l.sku.barcode === barcode ||
        l.ownerMaterialNo === barcode ||
        l.sku.companyMaterialNo === barcode,
    );
    if (!matchedLine) {
      await this.createExceptionRecord({
        ownerId: order.ownerId,
        refType: 'INBOUND_ORDER',
        refId: order.id,
        refNo: order.orderNo,
        exceptionType: ExceptionType.BARCODE_INVALID,
        description: `条码 ${barcode} 无法匹配入库明细`,
      });
      throw new BadRequestException('条码无法匹配入库单明细');
    }

    return {
      lineId: matchedLine.id,
      ownerMaterialNo: matchedLine.ownerMaterialNo,
      matchType: 'SKU' as const,
      packUnit: 'EA',
      eaRatio: 1,
      cartonNo: barcode.startsWith('CTN') ? barcode : undefined,
      palletBarcode: barcode.startsWith('PLT') ? barcode : undefined,
    };
  }

  private async ensureIqcChecklist(orderId: string) {
    const order = await this.prisma.inboundOrder.findUnique({
      where: { id: orderId },
      include: { lines: { include: { sku: true } } },
    });
    if (!order) return;

    for (const line of order.lines) {
      const needsQc =
        line.requiresQc ||
        line.sku.expiryManaged ||
        line.sku.isChemical ||
        line.sku.isDangerousGoods;
      if (!needsQc) continue;

      const existing = await this.prisma.iqcInspection.findFirst({
        where: { inboundOrderId: orderId, lineId: line.id },
      });
      if (!existing) {
        await this.prisma.iqcInspection.create({
          data: {
            inboundOrderId: orderId,
            lineId: line.id,
            skuId: line.skuId,
            requiredQty: line.expectedQty,
            status: IqcStatus.PENDING,
          },
        });
      }

      if (!line.requiresQc) {
        await this.prisma.inboundOrderLine.update({
          where: { id: line.id },
          data: { requiresQc: true },
        });
      }
    }
  }

  private async createExceptionRecord(
    dto: CreateExceptionDto | Omit<CreateExceptionDto, 'operatorId'> & { operatorId?: string },
  ) {
    const row = await this.prisma.wmsException.create({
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

    const wfCode = resolveWorkflowCode(dto.exceptionType);
    if (wfCode) {
      await this.workflow.startInstance({
        workflowCode: wfCode,
        businessType: 'WMS_EXCEPTION',
        businessId: row.id,
        creatorId: dto.operatorId,
        context: {
          exceptionType: dto.exceptionType,
          refNo: dto.refNo,
          ownerMaterialNo: dto.ownerMaterialNo,
        },
      });
      await this.prisma.wmsException.update({
        where: { id: row.id },
        data: { handleStatus: ExceptionHandleStatus.PENDING_APPROVAL },
      });
      row.handleStatus = ExceptionHandleStatus.PENDING_APPROVAL;
    }

    return row;
  }

  private async getOrderOrThrow(id: string) {
    const order = await this.prisma.inboundOrder.findUnique({
      where: { id },
      include: { lines: true },
    });
    if (!order) throw new NotFoundException('入库单不存在');
    this.dataScope.assertOwner(order.ownerId);
    return order;
  }

  private assertStatus(
    order: { status: string },
    allowed: string[],
    action: string,
  ) {
    if (!allowed.includes(order.status)) {
      throw new ConflictException(
        `当前状态「${order.status}」不允许${action}，允许: ${allowed.join(', ')}`,
      );
    }
  }

  private async refreshOrderStatusAfterReceive(orderId: string) {
    const order = await this.prisma.inboundOrder.findUnique({
      where: { id: orderId },
      include: { lines: true },
    });
    if (!order) return;

    const allReceived = order.lines.every((l) =>
      l.receivedQty.gte(l.expectedQty),
    );
    const anyReceived = order.lines.some((l) =>
      l.receivedQty.gt(new Prisma.Decimal(0)),
    );

    let next = order.status;
    if (allReceived) next = InboundOrderStatus.RECEIVED;
    else if (anyReceived) next = InboundOrderStatus.RECEIVING;

    if (next !== order.status) {
      await this.prisma.inboundOrder.update({
        where: { id: orderId },
        data: { status: next, version: { increment: 1 } },
      });
    }
  }

  private async refreshOrderStatusAfterPutaway(orderId: string) {
    const receiveLines = await this.prisma.receiveLine.findMany({
      where: { inboundOrderId: orderId },
    });
    if (!receiveLines.length) return;

    for (const rl of receiveLines) {
      const confirmed = await this.prisma.putawayTask.aggregate({
        where: { receiveLineId: rl.id, status: PutawayTaskStatus.CONFIRMED },
        _sum: { qty: true },
      });
      if (!rl.qty.eq(confirmed._sum.qty ?? 0)) return;
    }

    await this.prisma.inboundOrder.update({
      where: { id: orderId },
      data: { status: InboundOrderStatus.COMPLETED, version: { increment: 1 } },
    });
  }

  private validateLocationForInbound(
    location: {
      isActive: boolean;
      isLocked: boolean;
      remark?: string | null;
      compartment?: {
        temperatureType?: string | null;
        storageType?: string | null;
      } | null;
    } | null,
    sku: {
      isValuable?: boolean | null;
      temperatureManaged?: boolean | null;
      temperatureControlType?: string | null;
      storageType?: string | null;
    },
  ): asserts location is {
    isActive: boolean;
    isLocked: boolean;
    remark?: string | null;
    compartment?: {
      temperatureType?: string | null;
      storageType?: string | null;
    } | null;
  } {
    if (!location) {
      throw new BadRequestException('库位不存在');
    }
    try {
      assertLocationUsable(location.isActive, location.isLocked);
      assertLocationAcceptsSku(location.remark, { isValuable: sku.isValuable ?? false });
      assertTemperatureMatch(sku, location.compartment);
    } catch (e) {
      throw new BadRequestException(e instanceof Error ? e.message : '库位不可用');
    }
  }

  private async validatePutawayTargetStatus(
    fromStatus: string,
    toZoneType: string,
    targetStatus: string,
  ) {
    await this.goodsStatus.validate(targetStatus);
    if (toZoneType === 'STORAGE' && !PUTAWAY_STORAGE_STATUSES.has(fromStatus)) {
      if (!PUTAWAY_STORAGE_STATUSES.has(targetStatus)) {
        throw new BadRequestException(
          '待检/收货区上架至存储区须将货物状态改为「良好/合格品」',
        );
      }
    }
  }

  private async findReceiveInventory(
    receiveLine: {
      ownerId: string;
      locationId: string;
      goodsStatusCode: string;
      palletBarcode: string | null;
      cartonNo: string | null;
      line: { skuId: string; ownerMaterialNo: string; batchNo: string | null };
    },
    qty: Prisma.Decimal,
  ) {
    const rows = await this.prisma.inventory.findMany({
      where: {
        ownerId: receiveLine.ownerId,
        locationId: receiveLine.locationId,
        skuId: receiveLine.line.skuId,
        ownerMaterialNo: receiveLine.line.ownerMaterialNo,
        goodsStatusCode: receiveLine.goodsStatusCode,
        batchNo: receiveLine.line.batchNo,
        palletBarcode: receiveLine.palletBarcode,
        cartonNo: receiveLine.cartonNo,
        qty: { gte: qty },
      },
      orderBy: { createdAt: 'asc' },
    });
    if (!rows.length) {
      throw new BadRequestException('未找到对应收货库存，无法上架');
    }
    return rows[0];
  }
}
