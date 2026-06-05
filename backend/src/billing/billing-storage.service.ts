import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.module';
import { BillingEngineService } from './billing-engine.service';
import {
  isChemicalCargo,
  mapCargoTypeToClass,
  resolveTempCoeff,
} from './billing-fee-catalog';
import { resolveAgingSurcharge } from './billing-rules';

export interface StorageBillingSnapshot {
  palletCount: number;
  cartonCount: number;
  volumeCbm: number;
  weightTon: number;
  cargoClass: string;
  tempZone: string;
  tempCoeff: number;
  isChemical: boolean;
  billingDays: number;
  maxAgeDays: number;
  avgAgeDays: number;
  agingLabel: string;
  agingSurchargeRate: number;
  inventoryLineCount: number;
}

export interface StorageFeeLineDraft {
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

@Injectable()
export class BillingStorageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly engine: BillingEngineService,
  ) {}

  resolveBillingDays(periodStart?: Date | null, periodEnd?: Date | null): number {
    if (!periodStart && !periodEnd) return 1;
    const start = periodStart ?? periodEnd ?? new Date();
    const end = periodEnd ?? periodStart ?? new Date();
    const ms = Math.max(end.getTime() - start.getTime(), 0);
    const days = Math.ceil(ms / (24 * 60 * 60 * 1000)) + 1;
    return Math.max(days, 1);
  }

  async computeStorageSnapshot(params: {
    ownerId: string;
    customerId?: string | null;
    periodStart?: Date | null;
    periodEnd?: Date | null;
    billingMode?: string | null;
  }): Promise<StorageBillingSnapshot> {
    const where: {
      ownerId: string;
      qty: { gt: number };
      customerOrderNo?: string;
    } = {
      ownerId: params.ownerId,
      qty: { gt: 0 },
    };

    if (params.customerId) {
      const customer = await this.prisma.customer.findUnique({
        where: { id: params.customerId },
        select: { code: true },
      });
      if (customer?.code) {
        where.customerOrderNo = customer.code;
      }
    }

    const inventories = await this.prisma.inventory.findMany({
      where,
      include: { sku: true },
    });

    const palletBarcodes = new Set<string>();
    const cartonNos = new Set<string>();
    let volumeCbm = 0;
    let weightTon = 0;
    let cargoClass = '普货';
    let tempZone = '常温';
    let maxAgeDays = 0;
    let totalAgeDays = 0;
    const today = params.periodEnd ?? new Date();

    for (const inv of inventories) {
      const qty = Number(inv.qty);
      if (inv.palletBarcode) palletBarcodes.add(inv.palletBarcode);
      if (inv.cartonNo) cartonNos.add(inv.cartonNo);

      if (inv.sku) {
        volumeCbm += Number(inv.sku.baseVolume ?? 0) * qty;
        weightTon +=
          Number(inv.sku.grossWeight ?? inv.sku.baseWeight ?? 0) * qty / 1000;
        const cls = mapCargoTypeToClass(
          inv.sku.cargoTypeCode,
          inv.sku.isDangerousGoods,
        );
        if (isChemicalCargo(cls) || (cargoClass === '普货' && cls !== '普货')) {
          cargoClass = cls;
        }
        if (inv.sku.temperatureControlType) {
          tempZone = inv.sku.temperatureControlType;
        }
      } else if (inv.cargoCategory) {
        const cls = mapCargoTypeToClass(inv.cargoCategory, false);
        if (isChemicalCargo(cls)) cargoClass = cls;
      }

      if (inv.inboundDate) {
        const age = Math.floor(
          (today.getTime() - inv.inboundDate.getTime()) / (24 * 60 * 60 * 1000),
        );
        maxAgeDays = Math.max(maxAgeDays, age);
        totalAgeDays += age;
      }
    }

    const billingDays = this.resolveBillingDays(
      params.periodStart,
      params.periodEnd,
    );
    const avgAgeDays =
      inventories.length > 0
        ? Math.round(totalAgeDays / inventories.length)
        : 0;
    const agingTier = resolveAgingSurcharge(maxAgeDays);

    return {
      palletCount: palletBarcodes.size || (inventories.length > 0 ? 1 : 0),
      cartonCount: cartonNos.size,
      volumeCbm: Math.round(volumeCbm * 1000) / 1000,
      weightTon: Math.round(weightTon * 1000) / 1000,
      cargoClass,
      tempZone,
      tempCoeff: resolveTempCoeff(tempZone),
      isChemical: isChemicalCargo(cargoClass),
      billingDays,
      maxAgeDays,
      avgAgeDays,
      agingLabel: agingTier.label,
      agingSurchargeRate: agingTier.surchargeRate,
      inventoryLineCount: inventories.length,
    };
  }

  async buildStorageFeeLines(
    snapshot: StorageBillingSnapshot,
    quoteResolver: (
      feeName: string,
      unit: string,
      serviceItem?: string,
    ) => Promise<{ unitPrice: number; costUnitPrice: number }>,
  ): Promise<StorageFeeLineDraft[]> {
    const lines: StorageFeeLineDraft[] = [];
    const coeff = snapshot.isChemical ? snapshot.tempCoeff : 1;
    const days = snapshot.billingDays;

    const pushLine = async (
      feeName: string,
      category: string,
      billingUnit: string,
      quantity: number,
      serviceItem?: string,
      fixedAmount?: number,
    ) => {
      if (quantity <= 0 && fixedAmount === undefined) return;
      const prices = await quoteResolver(feeName, billingUnit, serviceItem);
      const unitPrice = prices.unitPrice || prices.costUnitPrice * 1.2;
      const costUnitPrice = prices.costUnitPrice;
      if (unitPrice <= 0 && costUnitPrice <= 0 && fixedAmount === undefined) return;

      let amount: number;
      let costAmount: number;
      let formula: string;

      if (fixedAmount !== undefined) {
        amount = fixedAmount;
        costAmount = Math.round(fixedAmount * 0.8 * 100) / 100;
        formula = `固定金额 ${amount}`;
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
        cargoClass: snapshot.cargoClass,
        quantity: fixedAmount !== undefined ? 1 : quantity,
        unitPrice: fixedAmount !== undefined ? amount : unitPrice,
        costUnitPrice,
        tempCoeff: coeff,
        amount,
        costAmount,
        formula,
        elements: { ...snapshot, storageFeeType: feeName },
      });
    };

    if (snapshot.inventoryLineCount === 0) return lines;

    if (snapshot.isChemical) {
      const qty =
        snapshot.palletCount > 0
          ? snapshot.palletCount * days
          : snapshot.weightTon * days;
      const unit = snapshot.palletCount > 0 ? '托/天' : '托/天';
      if (qty > 0) {
        await pushLine('仓储费', 'STORAGE', unit, qty, '流量');
      }
    } else {
      if (snapshot.palletCount > 0) {
        await pushLine(
          '托盘存储费',
          'STORAGE',
          '托/天',
          snapshot.palletCount * days,
        );
      } else if (snapshot.cartonCount > 0) {
        await pushLine(
          '箱存储费',
          'STORAGE',
          '箱/天',
          snapshot.cartonCount * days,
        );
      } else if (snapshot.volumeCbm > 0) {
        await pushLine(
          '立方米存储费',
          'STORAGE',
          'm³/天',
          snapshot.volumeCbm * days,
        );
      }
    }

    if (snapshot.agingSurchargeRate > 0 && lines.length > 0) {
      const baseStorage = lines.reduce((s, l) => s + l.amount, 0);
      const surcharge =
        Math.round(baseStorage * snapshot.agingSurchargeRate * 100) / 100;
      if (surcharge > 0) {
        lines.push({
          feeName: '超库龄附加费',
          category: 'STORAGE',
          billingUnit: '%',
          serviceItem: snapshot.agingLabel,
          cargoClass: snapshot.cargoClass,
          quantity: snapshot.agingSurchargeRate,
          unitPrice: baseStorage,
          costUnitPrice: baseStorage * 0.8,
          tempCoeff: 1,
          amount: surcharge,
          costAmount: Math.round(surcharge * 0.8 * 100) / 100,
          formula: `基础存储费 ${baseStorage} × ${snapshot.agingSurchargeRate * 100}%（${snapshot.agingLabel}）`,
          elements: {
            ...snapshot,
            baseStorageAmount: baseStorage,
            maxAgeDays: snapshot.maxAgeDays,
          },
        });
      }
    }

    return lines;
  }
}
