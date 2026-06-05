import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.module';
import {
  CHEMICAL_CLASS_PRICES,
  FEE_CATALOG_SEEDS,
  isChemicalCargo,
  mapCargoTypeToClass,
  resolveTempCoeff,
} from './billing-fee-catalog';
import {
  CHEM_PALLET_SERVICE_PRICES,
  CONTAINER_UNPACK_PRICES,
  calcTieredPickFee,
  inferPalletServiceItem,
} from './billing-rules';

export interface OrderBillingElements {
  orderType: 'INBOUND' | 'OUTBOUND';
  orderNo: string;
  orderStatus: string;
  lineCount: number;
  pieceCount: number;
  cartonCount: number;
  palletCount: number;
  volumeCbm: number;
  weightTon: number;
  cargoClass: string;
  tempZone: string;
  tempCoeff: number;
  isChemical: boolean;
  verifyCount: number;
  palletLabelCount: number;
  iqcCount: number;
  iqcPieceCount: number;
  hasContainerOp: boolean;
  containerType?: string;
  containerOp?: '拆箱' | '装箱';
  palletServiceItems: Array<{ serviceItem: string; count: number }>;
  skuSummary: Array<{ materialNo: string; nameCn: string; cargoTypeCode: string; qty: number }>;
}

interface FeeLineDraft {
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
  formula: string;
  elements: Record<string, unknown>;
}

type QuoteResolver = (
  feeName: string,
  unit: string,
  serviceItem?: string,
) => Promise<{ unitPrice: number; costUnitPrice: number }>;

@Injectable()
export class BillingEngineService {
  constructor(private readonly prisma: PrismaService) {}

  async extractInboundElements(orderId: string): Promise<OrderBillingElements> {
    const order = await this.prisma.inboundOrder.findUnique({
      where: { id: orderId },
      include: {
        lines: { include: { sku: true } },
        receiveLines: true,
        palletLabels: true,
        iqcInspections: true,
        appointment: true,
      },
    });
    if (!order) throw new Error('入库单不存在');

    let pieceCount = 0;
    let volumeCbm = 0;
    let weightTon = 0;
    let cargoClass = '普货';
    let tempZone = '常温';
    const skuSummary: OrderBillingElements['skuSummary'] = [];
    const palletServiceMap = new Map<string, number>();

    for (const line of order.lines) {
      const qty = Number(line.receivedQty || line.expectedQty);
      pieceCount += qty;
      const sku = line.sku;
      if (sku) {
        volumeCbm += Number(sku.baseVolume ?? 0) * qty;
        weightTon += Number(sku.grossWeight ?? sku.baseWeight ?? 0) * qty / 1000;
        const cls = mapCargoTypeToClass(sku.cargoTypeCode, sku.isDangerousGoods);
        if (isChemicalCargo(cls) || (cargoClass === '普货' && cls !== '普货')) {
          cargoClass = cls;
        }
        if (sku.temperatureControlType) tempZone = sku.temperatureControlType;
        skuSummary.push({
          materialNo: line.ownerMaterialNo,
          nameCn: sku.nameCn,
          cargoTypeCode: sku.cargoTypeCode,
          qty,
        });
      }
    }

    const palletBarcodes = new Set<string>();
    for (const rl of order.receiveLines) {
      if (rl.palletBarcode) palletBarcodes.add(rl.palletBarcode);
    }
    const cartonNos = new Set<string>();
    for (const rl of order.receiveLines) {
      if (rl.cartonNo) cartonNos.add(rl.cartonNo);
    }

    const palletCount =
      palletBarcodes.size || order.palletLabels.length || (pieceCount > 0 ? 1 : 0);
    const cartonCount =
      cartonNos.size || order.receiveLines.filter((r) => r.cartonNo).length;

    for (const label of order.palletLabels) {
      const line = order.lines.find((l) => l.id === label.lineId);
      const serviceItem = inferPalletServiceItem(line?.sku?.palletStandard);
      palletServiceMap.set(serviceItem, (palletServiceMap.get(serviceItem) ?? 0) + 1);
    }
    if (palletServiceMap.size === 0 && palletCount > 0) {
      palletServiceMap.set('标准打托', palletCount);
    }

    const { containerType, containerOp } = this.inferContainerFromAppointment(
      order.appointment,
      'INBOUND',
    );

    const completedIqc = order.iqcInspections.filter((i) => i.status === 'COMPLETED' || i.result);
    const iqcPieceCount = completedIqc.reduce(
      (s, i) => s + Number(i.sampleQty ?? i.requiredQty ?? 0),
      0,
    );

    return {
      orderType: 'INBOUND',
      orderNo: order.orderNo,
      orderStatus: order.status,
      lineCount: order.lines.length,
      pieceCount,
      cartonCount,
      palletCount,
      volumeCbm: Math.round(volumeCbm * 1000) / 1000,
      weightTon: Math.round(weightTon * 1000) / 1000,
      cargoClass,
      tempZone,
      tempCoeff: resolveTempCoeff(tempZone),
      isChemical: isChemicalCargo(cargoClass),
      verifyCount: 0,
      palletLabelCount: order.palletLabels.length,
      iqcCount: completedIqc.length,
      iqcPieceCount,
      hasContainerOp: !!containerType,
      containerType,
      containerOp,
      palletServiceItems: Array.from(palletServiceMap.entries()).map(([serviceItem, count]) => ({
        serviceItem,
        count,
      })),
      skuSummary,
    };
  }

  async extractOutboundElements(orderId: string): Promise<OrderBillingElements> {
    const order = await this.prisma.outboundOrder.findUnique({
      where: { id: orderId },
      include: {
        lines: { include: { sku: true } },
        pickTasks: true,
        verifyRecords: true,
        appointment: true,
      },
    });
    if (!order) throw new Error('出库单不存在');

    let pieceCount = 0;
    let volumeCbm = 0;
    let weightTon = 0;
    let cargoClass = '普货';
    let tempZone = '常温';
    const skuSummary: OrderBillingElements['skuSummary'] = [];

    for (const line of order.lines) {
      const qty = Number(line.pickedQty || line.allocatedQty || line.orderedQty);
      pieceCount += qty;
      const sku = line.sku;
      if (sku) {
        volumeCbm += Number(sku.baseVolume ?? 0) * qty;
        weightTon += Number(sku.grossWeight ?? sku.baseWeight ?? 0) * qty / 1000;
        const cls = mapCargoTypeToClass(sku.cargoTypeCode, sku.isDangerousGoods);
        if (isChemicalCargo(cls) || (cargoClass === '普货' && cls !== '普货')) {
          cargoClass = cls;
        }
        if (sku.temperatureControlType) tempZone = sku.temperatureControlType;
        skuSummary.push({
          materialNo: line.ownerMaterialNo,
          nameCn: sku.nameCn,
          cargoTypeCode: sku.cargoTypeCode,
          qty,
        });
      }
    }

    const palletCount =
      order.pickTasks.length > 0
        ? Math.ceil(order.pickTasks.length / 2)
        : pieceCount > 0
          ? 1
          : 0;
    const cartonCount = Math.ceil(pieceCount / 10) || 0;

    const { containerType, containerOp } = this.inferContainerFromAppointment(
      order.appointment,
      'OUTBOUND',
    );

    return {
      orderType: 'OUTBOUND',
      orderNo: order.orderNo,
      orderStatus: order.status,
      lineCount: order.lines.length,
      pieceCount,
      cartonCount,
      palletCount,
      volumeCbm: Math.round(volumeCbm * 1000) / 1000,
      weightTon: Math.round(weightTon * 1000) / 1000,
      cargoClass,
      tempZone,
      tempCoeff: resolveTempCoeff(tempZone),
      isChemical: isChemicalCargo(cargoClass),
      verifyCount: order.verifyRecords.length,
      palletLabelCount: 0,
      iqcCount: 0,
      iqcPieceCount: 0,
      hasContainerOp: !!containerType,
      containerType,
      containerOp,
      palletServiceItems: [],
      skuSummary,
    };
  }

  private inferContainerFromAppointment(
    appointment: {
      plateNumber?: string | null;
      isHazmat?: boolean;
      vehicleInspectionStatus?: string | null;
    } | null,
    orderType: 'INBOUND' | 'OUTBOUND',
  ): { containerType?: string; containerOp?: '拆箱' | '装箱' } {
    if (!appointment) return {};
    const plate = (appointment.plateNumber ?? '').toUpperCase();
    let containerType: string | undefined;
    if (plate.includes('40') || plate.includes("40'")) containerType = "40'";
    else if (plate.includes('20') || plate.includes("20'")) containerType = "20'";
    else if (plate.includes('集装箱') || plate.includes('CNTR')) containerType = "20'";

    if (!containerType) return {};
    return {
      containerType,
      containerOp: orderType === 'INBOUND' ? '拆箱' : '装箱',
    };
  }

  async resolveQuotePrice(
    customerId: string | null | undefined,
    feeName: string,
    billingUnit: string,
    cargoClass: string,
    serviceItem?: string,
  ): Promise<{ unitPrice: number; source: string }> {
    if (customerId) {
      const quote = await this.prisma.customerServiceQuote.findFirst({
        where: {
          customerId,
          feeName,
          billingUnit,
          cargoClass,
          ...(serviceItem ? { serviceItem } : {}),
          isActive: true,
        },
        orderBy: { updatedAt: 'desc' },
      });
      if (quote) return { unitPrice: Number(quote.unitPrice), source: 'customer_quote' };
    }

    const cost = await this.prisma.serviceCostPrice.findFirst({
      where: {
        feeName,
        billingUnit,
        cargoClass,
        ...(serviceItem ? { serviceItem } : {}),
        isActive: true,
      },
      orderBy: { updatedAt: 'desc' },
    });
    if (cost) {
      return { unitPrice: Number(cost.unitPrice) * 1.2, source: 'cost_markup' };
    }

    if (serviceItem && CHEM_PALLET_SERVICE_PRICES[serviceItem]) {
      return { unitPrice: CHEM_PALLET_SERVICE_PRICES[serviceItem], source: 'pallet_service_table' };
    }

    const catalog = FEE_CATALOG_SEEDS.find(
      (f) =>
        f.name === feeName &&
        f.billingUnit === billingUnit &&
        (!serviceItem || f.serviceItem === serviceItem),
    );
    if (catalog?.defaultQuote) {
      return { unitPrice: catalog.defaultQuote, source: 'catalog_default' };
    }

    if (isChemicalCargo(cargoClass) && CHEMICAL_CLASS_PRICES[feeName]?.[cargoClass]) {
      return { unitPrice: CHEMICAL_CLASS_PRICES[feeName][cargoClass], source: 'chemical_table' };
    }

    return { unitPrice: 0, source: 'missing' };
  }

  async resolveCostPrice(
    feeName: string,
    billingUnit: string,
    cargoClass: string,
    serviceItem?: string,
  ): Promise<number> {
    const cost = await this.prisma.serviceCostPrice.findFirst({
      where: {
        feeName,
        billingUnit,
        cargoClass,
        ...(serviceItem ? { serviceItem } : {}),
        isActive: true,
      },
      orderBy: { updatedAt: 'desc' },
    });
    if (cost) return Number(cost.unitPrice);

    if (serviceItem && CHEM_PALLET_SERVICE_PRICES[serviceItem]) {
      return CHEM_PALLET_SERVICE_PRICES[serviceItem];
    }

    const catalog = FEE_CATALOG_SEEDS.find(
      (f) =>
        f.name === feeName &&
        f.billingUnit === billingUnit &&
        (!serviceItem || f.serviceItem === serviceItem),
    );
    if (catalog?.defaultCost) return catalog.defaultCost;

    if (isChemicalCargo(cargoClass) && CHEMICAL_CLASS_PRICES[feeName]?.[cargoClass]) {
      return CHEMICAL_CLASS_PRICES[feeName][cargoClass];
    }

    if (
      serviceItem &&
      (feeName === '拆箱费' || feeName === '装箱费') &&
      billingUnit &&
      CONTAINER_UNPACK_PRICES[billingUnit]?.[cargoClass]
    ) {
      return CONTAINER_UNPACK_PRICES[billingUnit][cargoClass];
    }

    return 0;
  }

  buildFeeLines(
    elements: OrderBillingElements,
    quoteResolver: QuoteResolver,
  ): Promise<FeeLineDraft[]> {
    return this.buildFeeLinesAsync(elements, quoteResolver);
  }

  private async buildFeeLinesAsync(
    elements: OrderBillingElements,
    quoteResolver: QuoteResolver,
  ): Promise<FeeLineDraft[]> {
    const lines: FeeLineDraft[] = [];
    const coeff = elements.isChemical ? elements.tempCoeff : 1;

    const addLine = async (
      feeName: string,
      category: string,
      billingUnit: string,
      quantity: number,
      formulaSuffix: string,
      serviceItem?: string,
      fixedAmount?: number,
    ) => {
      if (quantity <= 0 && fixedAmount === undefined) return;
      const prices = await quoteResolver(feeName, billingUnit, serviceItem);
      if (prices.unitPrice <= 0 && prices.costUnitPrice <= 0 && fixedAmount === undefined) return;

      const unitPrice = prices.unitPrice || prices.costUnitPrice * 1.2;
      const costUnitPrice = prices.costUnitPrice;

      let amount: number;
      let costAmount: number;
      let formula: string;

      if (fixedAmount !== undefined) {
        amount = fixedAmount;
        costAmount = Math.round(fixedAmount * 0.82 * 100) / 100;
        formula = fixedAmount.toString();
      } else {
        amount = Math.round(unitPrice * quantity * coeff * 100) / 100;
        costAmount = Math.round(costUnitPrice * quantity * coeff * 100) / 100;
        formula = `${unitPrice} × ${quantity}${coeff !== 1 ? ` × ${coeff}` : ''} = ${amount}`;
      }

      lines.push({
        feeName,
        category,
        billingUnit,
        serviceItem,
        cargoClass: elements.cargoClass,
        quantity: fixedAmount !== undefined ? 1 : quantity,
        unitPrice: fixedAmount !== undefined ? amount : unitPrice,
        costUnitPrice,
        tempCoeff: coeff,
        amount,
        costAmount,
        formula,
        elements: { ...elements, formulaSuffix },
      });
    };

    if (elements.orderType === 'INBOUND') {
      if (elements.isChemical) {
        if (elements.palletCount > 0)
          await addLine('进（出）仓费', 'LOADING', '托', elements.palletCount, 'chem_in_pallet');
        else if (elements.weightTon > 0)
          await addLine('进（出）仓费', 'LOADING', '吨', elements.weightTon, 'chem_in_ton');
        else if (elements.lineCount > 0)
          await addLine('进（出）仓费', 'LOADING', '订单行', elements.lineCount, 'chem_in_line');
      } else {
        if (elements.palletCount > 0)
          await addLine('进仓费', 'LOADING', '托', elements.palletCount, 'in_pallet');
        else if (elements.cartonCount > 0)
          await addLine('进仓费', 'LOADING', '箱', elements.cartonCount, 'in_carton');
        else if (elements.pieceCount > 0)
          await addLine('进仓费', 'LOADING', '件', elements.pieceCount, 'in_piece');
        else if (elements.volumeCbm > 0)
          await addLine('进仓费', 'LOADING', '立方', elements.volumeCbm, 'in_cbm');
        else if (elements.weightTon > 0)
          await addLine('进仓费', 'LOADING', '吨', elements.weightTon, 'in_ton');
      }
      if (elements.palletCount > 0)
        await addLine('卸货费', 'LOADING', '托', elements.palletCount, 'unload');

      if (elements.hasContainerOp && elements.containerType) {
        const feeName = elements.containerOp === '装箱' ? '装箱费' : '拆箱费';
        await addLine(
          feeName,
          'LOADING',
          elements.containerType,
          1,
          'container_op',
          elements.containerOp,
        );
      }

      for (const ps of elements.palletServiceItems) {
        await addLine('打托费', 'VALUE_ADD', '托', ps.count, 'palletize', ps.serviceItem);
      }

      if (elements.iqcPieceCount > 0) {
        await addLine('质检费', 'VALUE_ADD', '件', elements.iqcPieceCount, 'iqc');
      }

      if (elements.isChemical && elements.palletLabelCount > 0) {
        await addLine('标签费', 'VALUE_ADD', '张', elements.palletLabelCount, 'dg_label', '货物危标');
      }

      await addLine('订单管理费', 'ORDER_MGMT', '票', 1, 'order_mgmt');
    }

    if (elements.orderType === 'OUTBOUND') {
      if (elements.isChemical) {
        if (elements.palletCount > 0)
          await addLine('进（出）仓费', 'LOADING', '托', elements.palletCount, 'chem_out_pallet');
        else if (elements.weightTon > 0)
          await addLine('进（出）仓费', 'LOADING', '吨', elements.weightTon, 'chem_out_ton');
        else if (elements.lineCount > 0)
          await addLine('进（出）仓费', 'LOADING', '订单行', elements.lineCount, 'chem_out_line');
      } else {
        if (elements.palletCount > 0)
          await addLine('出仓费', 'LOADING', '托', elements.palletCount, 'out_pallet');
        else if (elements.cartonCount > 0)
          await addLine('出仓费', 'LOADING', '箱', elements.cartonCount, 'out_carton');
        else if (elements.pieceCount > 0)
          await addLine('出仓费', 'LOADING', '件', elements.pieceCount, 'out_piece');
        else if (elements.volumeCbm > 0)
          await addLine('出仓费', 'LOADING', '立方', elements.volumeCbm, 'out_cbm');
      }

      if (elements.pieceCount > 0 && !elements.isChemical) {
        const tiered = calcTieredPickFee(elements.pieceCount);
        if (tiered.amount > 0) {
          const costBase = await this.resolveCostPrice('拣货费', '单', elements.cargoClass, '阶梯计费');
          const quote = await quoteResolver('拣货费', '单', '阶梯计费');
          const amount = tiered.amount;
          const unitPrice = quote.unitPrice || tiered.amount;
          const costAmount = costBase > 0 ? costBase : Math.round(amount * 0.82 * 100) / 100;
          lines.push({
            feeName: '拣货费',
            category: 'OUTBOUND',
            billingUnit: '单',
            serviceItem: '阶梯计费',
            cargoClass: elements.cargoClass,
            quantity: 1,
            unitPrice: amount,
            costUnitPrice: costAmount,
            tempCoeff: 1,
            amount,
            costAmount,
            formula: tiered.formula,
            elements: { ...elements, formulaSuffix: 'pick_tier', pickTier: tiered.tier.label },
          });
        }
      } else {
        if (elements.lineCount > 0)
          await addLine('拣货费', 'OUTBOUND', '行', elements.lineCount, 'pick_line');
        if (elements.pieceCount > 0)
          await addLine('拣货费', 'OUTBOUND', '件', elements.pieceCount, 'pick_piece');
      }

      await addLine('打包费', 'OUTBOUND', '单', 1, 'pack');
      await addLine('出库操作费', 'OUTBOUND', '单', 1, 'out_op');

      if (elements.verifyCount > 0) {
        await addLine('面单打印费', 'OUTBOUND', '张', elements.verifyCount, 'label_print');
      }

      if (elements.palletCount > 0)
        await addLine('装车费', 'LOADING', '托', elements.palletCount, 'load');

      if (elements.hasContainerOp && elements.containerType) {
        const feeName = elements.containerOp === '装箱' ? '装箱费' : '拆箱费';
        await addLine(
          feeName,
          'LOADING',
          elements.containerType,
          1,
          'container_op',
          elements.containerOp,
        );
      }

      await addLine('订单管理费', 'ORDER_MGMT', '票', 1, 'order_mgmt');
    }

    return lines;
  }

  toDecimal(n: number): Prisma.Decimal {
    return new Prisma.Decimal(n);
  }
}
