import {
  BadRequestException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.module';
import { BillingEngineService } from './billing-engine.service';
import { BillingStorageService } from './billing-storage.service';
import {
  BILLING_UNIT_PRESETS,
  FEE_CATALOG_SEEDS,
  isChemicalCargo,
} from './billing-fee-catalog';
import {
  BindOrdersDto,
  BillableOrderQueryDto,
  CostPriceQueryDto,
  CreateStatementDto,
  CustomerQuoteQueryDto,
  StatementQueryDto,
  UpsertCostPriceDto,
  UpsertCustomerQuoteDto,
} from './dto/billing.dto';

@Injectable()
export class BillingService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly engine: BillingEngineService,
    private readonly storage: BillingStorageService,
  ) {}

  async onModuleInit() {
    await this.ensureBillingFoundation();
  }

  /** 确保计费目录、单位配置、默认成本价存在 */
  async ensureBillingFoundation() {
    for (const seed of FEE_CATALOG_SEEDS) {
      await this.prisma.billingFeeCatalog.upsert({
        where: { code: seed.code },
        create: {
          code: seed.code,
          name: seed.name,
          category: seed.category,
          billingUnit: seed.billingUnit,
          serviceItem: seed.serviceItem,
          triggerEvent: seed.triggerEvent,
          dataSource: seed.dataSource,
          formulaType: seed.formulaType ?? 'UNIT_TIMES_QTY',
          isChemicalOnly: seed.isChemicalOnly ?? false,
          defaultCost: seed.defaultCost,
          defaultQuote: seed.defaultQuote,
          sortOrder: seed.sortOrder ?? 0,
        },
        update: {
          name: seed.name,
          category: seed.category,
          billingUnit: seed.billingUnit,
          defaultCost: seed.defaultCost,
          defaultQuote: seed.defaultQuote,
        },
      });
    }

    for (const preset of BILLING_UNIT_PRESETS) {
      const existing = await this.prisma.unitDefinition.findFirst({
        where: {
          category: 'BILLING',
          subCategory: preset.subCategory,
          unitCode: preset.unitCode,
        },
      });
      if (!existing) {
        await this.prisma.unitDefinition.create({
          data: {
            category: 'BILLING',
            subCategory: preset.subCategory,
            unitCode: preset.unitCode,
            unitSymbol: preset.unitSymbol,
            nameCn: preset.nameCn,
            nameEn: preset.billingUnit,
            remark: '计费体系自动创建',
          },
        });
      }
    }

    const costCount = await this.prisma.serviceCostPrice.count();
    if (costCount === 0) {
      let seq = 1;
      for (const seed of FEE_CATALOG_SEEDS) {
        if (!seed.defaultCost) continue;
        const code = `CP-${String(seq++).padStart(4, '0')}`;
        await this.prisma.serviceCostPrice.create({
          data: {
            code,
            feeCode: seed.code,
            feeName: seed.name,
            category: seed.category,
            billingUnit: seed.billingUnit,
            serviceItem: seed.serviceItem,
            cargoClass: seed.isChemicalOnly ? '高危' : '普货',
            unitPrice: seed.defaultCost,
            priceMin: seed.defaultCost * 0.8,
            priceMax: seed.defaultCost * 1.2,
          },
        });
      }
    }
  }

  async listFeeCatalog() {
    const rows = await this.prisma.billingFeeCatalog.findMany({
      where: { isActive: true },
      orderBy: [{ category: 'asc' }, { sortOrder: 'asc' }],
    });
    return { data: rows };
  }

  async listCostPrices(query: CostPriceQueryDto) {
    const where: Prisma.ServiceCostPriceWhereInput = {};
    if (query.category) where.category = query.category;
    if (query.cargoClass) where.cargoClass = query.cargoClass;
    if (query.keyword) {
      where.OR = [
        { feeName: { contains: query.keyword } },
        { code: { contains: query.keyword } },
        { billingUnit: { contains: query.keyword } },
      ];
    }
    const rows = await this.prisma.serviceCostPrice.findMany({
      where,
      orderBy: [{ category: 'asc' }, { feeName: 'asc' }],
    });
    return { data: rows };
  }

  async createCostPrice(dto: UpsertCostPriceDto) {
    const code = dto.code ?? (await this.nextCode('CP'));
    return {
      data: await this.prisma.serviceCostPrice.create({
        data: this.mapCostPriceData(dto, code),
      }),
    };
  }

  async updateCostPrice(id: string, dto: UpsertCostPriceDto) {
    const existing = await this.prisma.serviceCostPrice.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('成本价格不存在');
    return {
      data: await this.prisma.serviceCostPrice.update({
        where: { id },
        data: this.mapCostPriceData(dto, existing.code, true),
      }),
    };
  }

  async deleteCostPrice(id: string) {
    await this.prisma.serviceCostPrice.delete({ where: { id } });
    return { data: { ok: true } };
  }

  private mapCostPriceData(dto: UpsertCostPriceDto, code: string, partial = false) {
    const data: Prisma.ServiceCostPriceUpdateInput = {};
    if (!partial || dto.feeName !== undefined) data.feeName = dto.feeName;
    if (!partial || dto.category !== undefined) data.category = dto.category;
    if (!partial || dto.billingUnit !== undefined) data.billingUnit = dto.billingUnit;
    if (!partial || dto.feeCode !== undefined) data.feeCode = dto.feeCode;
    if (!partial || dto.serviceItem !== undefined) data.serviceItem = dto.serviceItem;
    if (!partial || dto.cargoClass !== undefined) data.cargoClass = dto.cargoClass ?? '普货';
    if (!partial || dto.unitPrice !== undefined) data.unitPrice = dto.unitPrice;
    if (!partial || dto.priceMin !== undefined) data.priceMin = dto.priceMin;
    if (!partial || dto.priceMax !== undefined) data.priceMax = dto.priceMax;
    if (!partial || dto.tempCoeff !== undefined) data.tempCoeff = dto.tempCoeff ?? 1;
    if (!partial || dto.effectiveFrom !== undefined) {
      data.effectiveFrom = dto.effectiveFrom ? new Date(dto.effectiveFrom) : null;
    }
    if (!partial || dto.effectiveTo !== undefined) {
      data.effectiveTo = dto.effectiveTo ? new Date(dto.effectiveTo) : null;
    }
    if (!partial || dto.remark !== undefined) data.remark = dto.remark;
    if (!partial || dto.isActive !== undefined) data.isActive = dto.isActive ?? true;
    if (!partial) (data as Prisma.ServiceCostPriceCreateInput).code = code;
    return data as Prisma.ServiceCostPriceCreateInput;
  }

  async listCustomerQuotes(customerId: string, query: CustomerQuoteQueryDto) {
    const where: Prisma.CustomerServiceQuoteWhereInput = { customerId };
    if (query.keyword) {
      where.OR = [
        { feeName: { contains: query.keyword } },
        { code: { contains: query.keyword } },
      ];
    }
    const rows = await this.prisma.customerServiceQuote.findMany({
      where,
      orderBy: [{ category: 'asc' }, { feeName: 'asc' }],
    });
    return { data: rows };
  }

  async createCustomerQuote(customerId: string, dto: UpsertCustomerQuoteDto) {
    const customer = await this.prisma.customer.findUnique({ where: { id: customerId } });
    if (!customer) throw new NotFoundException('客户不存在');
    const code = dto.code ?? (await this.nextCode('Q'));
    return {
      data: await this.prisma.customerServiceQuote.create({
        data: {
          code,
          customerId,
          feeCode: dto.feeCode,
          feeName: dto.feeName,
          category: dto.category,
          billingUnit: dto.billingUnit,
          serviceItem: dto.serviceItem,
          cargoClass: dto.cargoClass ?? '普货',
          unitPrice: dto.unitPrice,
          tempCoeff: dto.tempCoeff ?? 1,
          effectiveFrom: dto.effectiveFrom ? new Date(dto.effectiveFrom) : null,
          effectiveTo: dto.effectiveTo ? new Date(dto.effectiveTo) : null,
          remark: dto.remark,
          isActive: dto.isActive ?? true,
        },
      }),
    };
  }

  async updateCustomerQuote(customerId: string, id: string, dto: UpsertCustomerQuoteDto) {
    const existing = await this.prisma.customerServiceQuote.findFirst({
      where: { id, customerId },
    });
    if (!existing) throw new NotFoundException('客户报价不存在');
    return {
      data: await this.prisma.customerServiceQuote.update({
        where: { id },
        data: {
          feeCode: dto.feeCode,
          feeName: dto.feeName,
          category: dto.category,
          billingUnit: dto.billingUnit,
          serviceItem: dto.serviceItem,
          cargoClass: dto.cargoClass ?? existing.cargoClass,
          unitPrice: dto.unitPrice,
          tempCoeff: dto.tempCoeff ?? existing.tempCoeff,
          effectiveFrom: dto.effectiveFrom ? new Date(dto.effectiveFrom) : existing.effectiveFrom,
          effectiveTo: dto.effectiveTo ? new Date(dto.effectiveTo) : existing.effectiveTo,
          remark: dto.remark,
          isActive: dto.isActive ?? existing.isActive,
        },
      }),
    };
  }

  async deleteCustomerQuote(customerId: string, id: string) {
    const existing = await this.prisma.customerServiceQuote.findFirst({
      where: { id, customerId },
    });
    if (!existing) throw new NotFoundException('客户报价不存在');
    await this.prisma.customerServiceQuote.delete({ where: { id } });
    return { data: { ok: true } };
  }

  async copyDefaultQuotesToCustomer(customerId: string) {
    const customer = await this.prisma.customer.findUnique({ where: { id: customerId } });
    if (!customer) throw new NotFoundException('客户不存在');

    const existing = await this.prisma.customerServiceQuote.count({ where: { customerId } });
    if (existing > 0) throw new BadRequestException('客户已有报价，请先清空或手动维护');

    const costs = await this.prisma.serviceCostPrice.findMany({ where: { isActive: true } });
    const created: Awaited<ReturnType<typeof this.prisma.customerServiceQuote.create>>[] = [];
    let seq = 1;
    for (const cost of costs) {
      const code = `Q-${String(seq++).padStart(4, '0')}`;
      const row = await this.prisma.customerServiceQuote.create({
        data: {
          code,
          customerId,
          feeCode: cost.feeCode,
          feeName: cost.feeName,
          category: cost.category,
          billingUnit: cost.billingUnit,
          serviceItem: cost.serviceItem,
          cargoClass: cost.cargoClass,
          unitPrice: Number(cost.unitPrice) * 1.2,
          tempCoeff: cost.tempCoeff,
          remark: '从成本价自动生成（加价20%）',
        },
      });
      created.push(row);
    }
    return { data: created };
  }

  async listStatements(query: StatementQueryDto) {
    const where: Prisma.BillingStatementWhereInput = {};
    if (query.ownerId) where.ownerId = query.ownerId;
    if (query.customerId) where.customerId = query.customerId;
    if (query.status) where.status = query.status;
    if (query.keyword) {
      where.OR = [
        { statementNo: { contains: query.keyword } },
        { remark: { contains: query.keyword } },
      ];
    }
    const rows = await this.prisma.billingStatement.findMany({
      where,
      include: {
        orders: true,
        lines: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    return { data: rows };
  }

  async getStatement(id: string) {
    const row = await this.prisma.billingStatement.findUnique({
      where: { id },
      include: {
        orders: { orderBy: { createdAt: 'asc' } },
        lines: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!row) throw new NotFoundException('费用单不存在');
    return { data: row };
  }

  async createStatement(dto: CreateStatementDto) {
    const statementNo = await this.nextStatementNo();
    const row = await this.prisma.billingStatement.create({
      data: {
        statementNo,
        ownerId: dto.ownerId,
        customerId: dto.customerId,
        periodStart: dto.periodStart ? new Date(dto.periodStart) : null,
        periodEnd: dto.periodEnd ? new Date(dto.periodEnd) : null,
        billingMode: dto.billingMode ?? 'T+0',
        remark: dto.remark,
        status: 'DRAFT',
      },
    });
    return { data: row };
  }

  async bindOrders(statementId: string, dto: BindOrdersDto) {
    const statement = await this.prisma.billingStatement.findUnique({
      where: { id: statementId },
    });
    if (!statement) throw new NotFoundException('费用单不存在');
    if (statement.status === 'CONFIRMED') {
      throw new BadRequestException('已确认的费用单不可修改绑定');
    }

    const bindings: Awaited<ReturnType<typeof this.prisma.billingStatementOrder.upsert>>[] = [];
    for (const item of dto.orders) {
      let elements;
      let orderNo: string;
      let orderStatus: string;
      let cargoClass: string | undefined;
      let tempZone: string | undefined;

      if (item.orderType === 'INBOUND') {
        const el = await this.engine.extractInboundElements(item.orderId);
        elements = el;
        orderNo = el.orderNo;
        orderStatus = el.orderStatus;
        cargoClass = el.cargoClass;
        tempZone = el.tempZone;
      } else {
        const el = await this.engine.extractOutboundElements(item.orderId);
        elements = el;
        orderNo = el.orderNo;
        orderStatus = el.orderStatus;
        cargoClass = el.cargoClass;
        tempZone = el.tempZone;
      }

      const binding = await this.prisma.billingStatementOrder.upsert({
        where: {
          statementId_orderType_orderId: {
            statementId,
            orderType: item.orderType,
            orderId: item.orderId,
          },
        },
        create: {
          statementId,
          orderType: item.orderType,
          orderId: item.orderId,
          orderNo,
          orderStatus,
          cargoClass,
          tempZone,
          elements: elements as unknown as Prisma.InputJsonValue,
        },
        update: {
          orderNo,
          orderStatus,
          cargoClass,
          tempZone,
          elements: elements as unknown as Prisma.InputJsonValue,
        },
      });
      bindings.push(binding);
    }

    await this.prisma.billingStatement.update({
      where: { id: statementId },
      data: { orderCount: bindings.length },
    });

    return { data: bindings };
  }

  async unbindOrder(statementId: string, bindingId: string) {
    const statement = await this.prisma.billingStatement.findUnique({
      where: { id: statementId },
    });
    if (!statement) throw new NotFoundException('费用单不存在');
    if (statement.status === 'CONFIRMED') {
      throw new BadRequestException('已确认的费用单不可解绑');
    }

    await this.prisma.billingStatementLine.deleteMany({
      where: { orderBindingId: bindingId },
    });
    await this.prisma.billingStatementOrder.delete({ where: { id: bindingId } });

    const count = await this.prisma.billingStatementOrder.count({
      where: { statementId },
    });
    await this.prisma.billingStatement.update({
      where: { id: statementId },
      data: { orderCount: count },
    });

    return { data: { ok: true } };
  }

  async calculateStatement(statementId: string) {
    const statement = await this.prisma.billingStatement.findUnique({
      where: { id: statementId },
      include: { orders: true },
    });
    if (!statement) throw new NotFoundException('费用单不存在');
    if (!statement.orders.length) {
      throw new BadRequestException('请先绑定进出仓订单');
    }

    await this.prisma.billingStatementLine.deleteMany({ where: { statementId } });

    let totalAmount = 0;
    let totalCost = 0;
    const allLines: Awaited<ReturnType<typeof this.prisma.billingStatementLine.create>>[] = [];

    for (const binding of statement.orders) {
      const elements = binding.elements as Record<string, unknown> | null;
      if (!elements) continue;

      const el = elements as unknown as import('./billing-engine.service').OrderBillingElements;

      const quoteResolver = async (
        feeName: string,
        billingUnit: string,
        serviceItem?: string,
      ) => {
        const quote = await this.engine.resolveQuotePrice(
          statement.customerId,
          feeName,
          billingUnit,
          el.cargoClass,
          serviceItem,
        );
        const costUnitPrice = await this.engine.resolveCostPrice(
          feeName,
          billingUnit,
          el.cargoClass,
          serviceItem,
        );
        return { unitPrice: quote.unitPrice, costUnitPrice };
      };

      const drafts = await this.engine.buildFeeLines(el, quoteResolver);

      for (const draft of drafts) {
        const line = await this.createStatementLine(statementId, binding.id, el.orderNo, draft);
        allLines.push(line);
        totalAmount += draft.amount;
        totalCost += draft.costAmount;
      }
    }

    const storageSnapshot = await this.storage.computeStorageSnapshot({
      ownerId: statement.ownerId,
      customerId: statement.customerId,
      periodStart: statement.periodStart,
      periodEnd: statement.periodEnd,
      billingMode: statement.billingMode,
    });

    const storageQuoteResolver = async (
      feeName: string,
      billingUnit: string,
      serviceItem?: string,
    ) => {
      const quote = await this.engine.resolveQuotePrice(
        statement.customerId,
        feeName,
        billingUnit,
        storageSnapshot.cargoClass,
        serviceItem,
      );
      const costUnitPrice = await this.engine.resolveCostPrice(
        feeName,
        billingUnit,
        storageSnapshot.cargoClass,
        serviceItem,
      );
      return { unitPrice: quote.unitPrice, costUnitPrice };
    };

    const storageDrafts = await this.storage.buildStorageFeeLines(
      storageSnapshot,
      storageQuoteResolver,
    );

    for (const draft of storageDrafts) {
      const line = await this.createStatementLine(statementId, null, 'STORAGE', draft);
      allLines.push(line);
      totalAmount += draft.amount;
      totalCost += draft.costAmount;
    }

    const updated = await this.prisma.billingStatement.update({
      where: { id: statementId },
      data: {
        status: 'CALCULATED',
        totalAmount: Math.round(totalAmount * 100) / 100,
        totalCost: Math.round(totalCost * 100) / 100,
        calculatedAt: new Date(),
      },
      include: { orders: true, lines: true },
    });

    return {
      data: updated,
      meta: {
        lineCount: allLines.length,
        storageSnapshot,
      },
    };
  }

  async previewStorage(statementId: string) {
    const statement = await this.prisma.billingStatement.findUnique({
      where: { id: statementId },
    });
    if (!statement) throw new NotFoundException('费用单不存在');

    const snapshot = await this.storage.computeStorageSnapshot({
      ownerId: statement.ownerId,
      customerId: statement.customerId,
      periodStart: statement.periodStart,
      periodEnd: statement.periodEnd,
      billingMode: statement.billingMode,
    });

    const quoteResolver = async (
      feeName: string,
      billingUnit: string,
      serviceItem?: string,
    ) => {
      const quote = await this.engine.resolveQuotePrice(
        statement.customerId,
        feeName,
        billingUnit,
        snapshot.cargoClass,
        serviceItem,
      );
      const costUnitPrice = await this.engine.resolveCostPrice(
        feeName,
        billingUnit,
        snapshot.cargoClass,
        serviceItem,
      );
      return { unitPrice: quote.unitPrice, costUnitPrice };
    };

    const lines = await this.storage.buildStorageFeeLines(snapshot, quoteResolver);
    const totalAmount = lines.reduce((s, l) => s + l.amount, 0);

    return { data: { snapshot, lines, totalAmount } };
  }

  private async createStatementLine(
    statementId: string,
    orderBindingId: string | null,
    orderNo: string,
    draft: {
      feeName: string;
      category: string;
      billingUnit: string;
      serviceItem?: string;
      cargoClass: string;
      quantity: number;
      unitPrice: number;
      costUnitPrice: number;
      tempCoeff: number;
      amount: number;
      costAmount: number;
      formula?: string;
      elements?: Record<string, unknown>;
    },
  ) {
    return this.prisma.billingStatementLine.create({
      data: {
        statementId,
        orderBindingId,
        feeName: draft.feeName,
        category: draft.category,
        billingUnit: draft.billingUnit,
        cargoClass: draft.cargoClass,
        quantity: draft.quantity,
        unitPrice: draft.unitPrice,
        costUnitPrice: draft.costUnitPrice,
        tempCoeff: draft.tempCoeff,
        amount: draft.amount,
        costAmount: draft.costAmount,
        formula: draft.serviceItem
          ? `${draft.formula ?? ''} [${draft.serviceItem}]`
          : draft.formula,
        elements: {
          orderNo,
          serviceItem: draft.serviceItem,
          ...draft.elements,
        } as unknown as Prisma.InputJsonValue,
      },
    });
  }

  async confirmStatement(statementId: string) {
    const statement = await this.prisma.billingStatement.findUnique({
      where: { id: statementId },
    });
    if (!statement) throw new NotFoundException('费用单不存在');
    if (statement.status !== 'CALCULATED') {
      throw new BadRequestException('请先完成自动计费');
    }
    const updated = await this.prisma.billingStatement.update({
      where: { id: statementId },
      data: { status: 'CONFIRMED', confirmedAt: new Date() },
      include: { orders: true, lines: true },
    });
    return { data: updated };
  }

  async listBillableOrders(query: BillableOrderQueryDto) {
    const billableInboundStatuses = ['RECEIVED', 'PUTAWAY_DONE', 'COMPLETED', 'CLOSED'];
    const billableOutboundStatuses = ['PICKED', 'VERIFIED', 'SHIPPED', 'COMPLETED', 'CLOSED'];

    const results: Array<{
      orderType: string;
      orderId: string;
      orderNo: string;
      status: string;
      customerId?: string;
      customerName?: string;
      ownerId: string;
      createdAt: Date;
    }> = [];

    if (!query.orderType || query.orderType === 'INBOUND') {
      const where: Prisma.InboundOrderWhereInput = {};
      if (query.ownerId) where.ownerId = query.ownerId;
      if (query.status) where.status = query.status;
      else where.status = { in: billableInboundStatuses };
      if (query.keyword) where.orderNo = { contains: query.keyword };

      const inbound = await this.prisma.inboundOrder.findMany({
        where,
        select: {
          id: true,
          orderNo: true,
          status: true,
          ownerId: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
      for (const o of inbound) {
        results.push({
          orderType: 'INBOUND',
          orderId: o.id,
          orderNo: o.orderNo,
          status: o.status,
          ownerId: o.ownerId,
          createdAt: o.createdAt,
        });
      }
    }

    if (!query.orderType || query.orderType === 'OUTBOUND') {
      const where: Prisma.OutboundOrderWhereInput = {};
      if (query.ownerId) where.ownerId = query.ownerId;
      if (query.customerId) where.customerId = query.customerId;
      if (query.status) where.status = query.status;
      else where.status = { in: billableOutboundStatuses };
      if (query.keyword) where.orderNo = { contains: query.keyword };

      const outbound = await this.prisma.outboundOrder.findMany({
        where,
        include: { customer: { select: { id: true, name: true } } },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
      for (const o of outbound) {
        results.push({
          orderType: 'OUTBOUND',
          orderId: o.id,
          orderNo: o.orderNo,
          status: o.status,
          customerId: o.customer?.id,
          customerName: o.customer?.name,
          ownerId: o.ownerId,
          createdAt: o.createdAt,
        });
      }
    }

    results.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return { data: results.slice(0, 100) };
  }

  private async nextCode(prefix: string): Promise<string> {
    const count = prefix === 'CP'
      ? await this.prisma.serviceCostPrice.count()
      : await this.prisma.customerServiceQuote.count();
    return `${prefix}-${String(count + 1).padStart(4, '0')}`;
  }

  private async nextStatementNo(): Promise<string> {
    const today = new Date();
    const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '');
    const prefix = `FB-${dateStr}`;
    const count = await this.prisma.billingStatement.count({
      where: { statementNo: { startsWith: prefix } },
    });
    return `${prefix}-${String(count + 1).padStart(4, '0')}`;
  }
}
