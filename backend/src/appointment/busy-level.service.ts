import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.module';
import { BusyLevel, DEFAULT_TIME_SLOTS } from './appointment.constants';

export interface TimeSlotBusyInfo {
  slotStart: string;
  slotEnd: string;
  busyScore: number;
  busyLevel: string;
  appointmentCount: number;
  pendingOrderCount: number;
  berthOccupancyPct: number;
  recommendation: string;
}

/**
 * 预约时段繁忙度算法：
 * - 当前时段已有预约数 / 泊位总容量
 * - 仓库待收货/收货中入库单数（作业小组负载）
 * - 历史同星期同时段预约均值（简化：近30天同 weekday+slot 计数）
 * 综合加权得分 0~100，映射 LOW/MEDIUM/HIGH/CRITICAL
 */
@Injectable()
export class BusyLevelService {
  constructor(private readonly prisma: PrismaService) {}

  async computeSlotBusy(
    warehouseId: string,
    slotDate: Date,
    slotStart: string,
    slotEnd: string,
  ): Promise<TimeSlotBusyInfo> {
    const [berths, appointmentCount, pendingOrders, historicalAvg] =
      await Promise.all([
        this.prisma.dockBerth.findMany({
          where: { warehouseId, isActive: true },
        }),
        this.countAppointmentsInSlot(warehouseId, slotDate, slotStart, slotEnd),
        this.countPendingInboundOrders(warehouseId),
        this.historicalSlotAverage(warehouseId, slotDate, slotStart),
      ]);

    const totalCapacity = berths.reduce((s, b) => s + b.capacity, 0) || 4;
    const berthOccupancyPct = Math.min(
      100,
      (appointmentCount / totalCapacity) * 100,
    );

    // 权重：泊位占用 40%，待处理订单 30%，历史均值 30%
    const orderLoadScore = Math.min(100, pendingOrders * 8);
    const historicalScore = Math.min(100, historicalAvg * 15);
    const busyScore = Math.round(
      berthOccupancyPct * 0.4 +
        orderLoadScore * 0.3 +
        historicalScore * 0.3,
    );

    const busyLevel = this.scoreToLevel(busyScore);
    const recommendation = this.buildRecommendation(busyLevel, busyScore);

    return {
      slotStart,
      slotEnd,
      busyScore,
      busyLevel,
      appointmentCount,
      pendingOrderCount: pendingOrders,
      berthOccupancyPct: Math.round(berthOccupancyPct),
      recommendation,
    };
  }

  async listDaySlots(
    warehouseId: string,
    date: string,
  ): Promise<TimeSlotBusyInfo[]> {
    const slotDate = new Date(date);
    const results: TimeSlotBusyInfo[] = [];
    for (const slot of DEFAULT_TIME_SLOTS) {
      results.push(
        await this.computeSlotBusy(
          warehouseId,
          slotDate,
          slot.start,
          slot.end,
        ),
      );
    }
    return results;
  }

  private scoreToLevel(score: number): string {
    if (score >= 85) return BusyLevel.CRITICAL;
    if (score >= 65) return BusyLevel.HIGH;
    if (score >= 40) return BusyLevel.MEDIUM;
    return BusyLevel.LOW;
  }

  private buildRecommendation(level: string, score: number): string {
    switch (level) {
      case BusyLevel.CRITICAL:
        return `当前时段非常繁忙（得分 ${score}），强烈建议选择其他时段`;
      case BusyLevel.HIGH:
        return `当前时段较忙（得分 ${score}），建议选择相邻空闲时段`;
      case BusyLevel.MEDIUM:
        return `当前时段适中（得分 ${score}），可正常预约`;
      default:
        return `当前时段空闲（得分 ${score}），推荐预约`;
    }
  }

  private async countAppointmentsInSlot(
    warehouseId: string,
    slotDate: Date,
    slotStart: string,
    slotEnd: string,
  ): Promise<number> {
    return this.prisma.driverAppointment.count({
      where: {
        warehouseId,
        slotDate,
        slotStart,
        slotEnd,
        status: {
          notIn: ['CANCELLED', 'REJECTED'],
        },
      },
    });
  }

  private async countPendingInboundOrders(warehouseId: string): Promise<number> {
    return this.prisma.inboundOrder.count({
      where: {
        warehouseId,
        status: { in: ['PENDING', 'RECEIVING'] },
      },
    });
  }

  private async historicalSlotAverage(
    warehouseId: string,
    slotDate: Date,
    slotStart: string,
  ): Promise<number> {
    const weekday = slotDate.getDay();
    const since = new Date(slotDate);
    since.setDate(since.getDate() - 30);

    const rows = await this.prisma.driverAppointment.findMany({
      where: {
        warehouseId,
        slotStart,
        slotDate: { gte: since, lt: slotDate },
        status: { notIn: ['CANCELLED', 'REJECTED'] },
      },
      select: { slotDate: true },
    });

    const matching = rows.filter((r) => r.slotDate.getDay() === weekday);
    // 约4周同 weekday 均值
    const weeks = Math.max(1, Math.floor(30 / 7));
    return matching.length / weeks;
  }
}
