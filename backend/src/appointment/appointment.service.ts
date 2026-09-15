import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.module';
import { DataScopeService } from '../auth/data-scope.service';
import {
  AppointmentStatus,
  BusyLevel,
  GEO_FENCE_RADIUS_M,
  VehicleInspectionStatus,
  VehiclePhotoType,
} from './appointment.constants';
import { BusyLevelService } from './busy-level.service';
import { WorkflowService } from '../workflow/workflow.service';
import {
  ApproveGateEntryDto,
  ConfirmUnloadDto,
  CreateAppointmentDto,
  CreateDockBerthDto,
  GateExitDto,
  GateVerifyDto,
  GeoCheckInDto,
  MatchPoOrderDto,
  OcrPoOrderDto,
  ReviewVehicleInspectionDto,
  SubmitAppointmentDto,
  UploadVehiclePhotoDto,
  VehiclePhotoBatchDto,
} from './dto/appointment.dto';

function genApptNo(): string {
  const d = new Date();
  const ymd =
    `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}` +
    `${String(d.getDate()).padStart(2, '0')}`;
  return `AP${ymd}${Math.floor(Math.random() * 9000 + 1000)}`;
}

function haversineM(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371000;
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

@Injectable()
export class AppointmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly busyLevel: BusyLevelService,
    private readonly workflow: WorkflowService,
    private readonly dataScope: DataScopeService,
  ) {}

  async list(params: {
    warehouseId?: string;
    ownerId?: string;
    status?: string;
    plateNumber?: string;
    slotDate?: string;
  }) {
    const where: Prisma.DriverAppointmentWhereInput = {
      ...this.dataScope.ownerWhere(params.ownerId),
    };
    if (params.warehouseId) where.warehouseId = params.warehouseId;
    if (params.status) where.status = params.status;
    if (params.plateNumber) {
      where.plateNumber = {
        contains: params.plateNumber,
        mode: 'insensitive',
      };
    }
    if (params.slotDate) where.slotDate = new Date(params.slotDate);

    const rows = await this.prisma.driverAppointment.findMany({
      where,
      include: {
        warehouse: { select: { code: true, name: true } },
        vehiclePhotos: true,
        inboundOrder: { select: { orderNo: true, status: true } },
      },
      orderBy: [{ slotDate: 'desc' }, { slotStart: 'asc' }],
    });
    return { data: rows };
  }

  async get(id: string) {
    const row = await this.prisma.driverAppointment.findUnique({
      where: { id },
      include: {
        warehouse: { select: { code: true, name: true, address: true } },
        dockBerth: true,
        vehiclePhotos: true,
        inboundOrder: {
          include: {
            lines: { include: { sku: { select: { materialNo: true, nameCn: true } } } },
          },
        },
      },
    });
    if (!row) throw new NotFoundException('预约不存在');
    if (row.ownerId) this.dataScope.assertOwner(row.ownerId);
    return { data: row };
  }

  async getTimeSlots(warehouseId: string, date: string) {
    const slots = await this.busyLevel.listDaySlots(warehouseId, date);
    return { data: slots };
  }

  async create(dto: CreateAppointmentDto) {
    if (dto.ownerId) this.dataScope.assertOwner(dto.ownerId);
    if (dto.isHazmat) {
      if (!dto.transportPermitUrl) {
        throw new BadRequestException('危险品车辆须上传道路运输许可证');
      }
      if (!dto.escortCertUrl) {
        throw new BadRequestException('危险品车辆须上传押运员证');
      }
    }
    if (!dto.idCardUrl || !dto.drivingLicenseUrl || !dto.vehicleLicenseUrl) {
      throw new BadRequestException('身份证、驾驶证、行驶证为必传项');
    }

    const slotDate = new Date(dto.slotDate);
    const busy = await this.busyLevel.computeSlotBusy(
      dto.warehouseId,
      slotDate,
      dto.slotStart,
      dto.slotEnd,
    );

    if (
      (busy.busyLevel === BusyLevel.HIGH ||
        busy.busyLevel === BusyLevel.CRITICAL) &&
      !dto.confirmedBusyWarning
    ) {
      throw new BadRequestException({
        message: busy.recommendation,
        busyLevel: busy.busyLevel,
        busyScore: busy.busyScore,
        requireConfirm: true,
      });
    }

    let inboundOrderId = dto.inboundOrderId;
    if (!inboundOrderId && (dto.poOrderNo || dto.deliveryNoteNo)) {
      const matched = await this.matchInboundOrder({
        poOrderNo: dto.poOrderNo,
        deliveryNoteNo: dto.deliveryNoteNo,
        ownerId: dto.ownerId,
      });
      inboundOrderId = matched.data?.[0]?.id;
    }

    const row = await this.prisma.driverAppointment.create({
      data: {
        appointmentNo: genApptNo(),
        ownerId: dto.ownerId,
        inboundOrderId,
        warehouseId: dto.warehouseId,
        driverName: dto.driverName,
        driverPhone: dto.driverPhone,
        plateNumber: dto.plateNumber.toUpperCase(),
        isHazmat: dto.isHazmat ?? false,
        slotDate,
        slotStart: dto.slotStart,
        slotEnd: dto.slotEnd,
        busyLevel: busy.busyLevel,
        busyScore: busy.busyScore,
        confirmedBusyWarning: dto.confirmedBusyWarning ?? false,
        status: AppointmentStatus.SUBMITTED,
        poOrderNo: dto.poOrderNo,
        deliveryNoteNo: dto.deliveryNoteNo,
        idCardUrl: dto.idCardUrl,
        drivingLicenseUrl: dto.drivingLicenseUrl,
        vehicleLicenseUrl: dto.vehicleLicenseUrl,
        transportPermitUrl: dto.transportPermitUrl,
        escortCertUrl: dto.escortCertUrl,
        orderPhotoUrl: dto.orderPhotoUrl,
        vehicleInspectionStatus: VehicleInspectionStatus.PENDING,
      },
    });

    return { data: row, busy };
  }

  async submit(id: string, dto: SubmitAppointmentDto) {
    const appt = await this.getOrThrow(id);
    if (appt.status !== AppointmentStatus.DRAFT) {
      throw new BadRequestException('仅草稿状态可提交');
    }

    const busy = await this.busyLevel.computeSlotBusy(
      appt.warehouseId,
      appt.slotDate,
      appt.slotStart,
      appt.slotEnd,
    );
    if (
      (busy.busyLevel === BusyLevel.HIGH ||
        busy.busyLevel === BusyLevel.CRITICAL) &&
      !dto.confirmedBusyWarning
    ) {
      throw new BadRequestException({
        message: busy.recommendation,
        busyLevel: busy.busyLevel,
        requireConfirm: true,
      });
    }

    const updated = await this.prisma.driverAppointment.update({
      where: { id },
      data: {
        status: AppointmentStatus.VEHICLE_CHECK,
        busyLevel: busy.busyLevel,
        busyScore: busy.busyScore,
        confirmedBusyWarning: dto.confirmedBusyWarning ?? false,
      },
    });
    return { data: updated };
  }

  async uploadVehiclePhotos(id: string, dto: VehiclePhotoBatchDto) {
    await this.getOrThrow(id);
    const required = [
      VehiclePhotoType.EXTERIOR,
      VehiclePhotoType.TIRE,
      VehiclePhotoType.SAFETY,
    ];
    const types = new Set(dto.photos.map((p) => p.photoType));
    for (const t of required) {
      if (!types.has(t)) {
        throw new BadRequestException(`缺少车辆检查照片: ${t}`);
      }
    }

    const created = await this.prisma.$transaction(
      dto.photos.map((p) =>
        this.prisma.vehicleInspectionPhoto.create({
          data: {
            appointmentId: id,
            photoType: p.photoType,
            photoUrl: p.photoUrl,
          },
        }),
      ),
    );

    await this.prisma.driverAppointment.update({
      where: { id },
      data: { status: AppointmentStatus.PENDING_REVIEW },
    });

    return { data: created };
  }

  async reviewVehicleInspection(
    id: string,
    dto: ReviewVehicleInspectionDto,
  ) {
    const appt = await this.getOrThrow(id);
    if (appt.status !== AppointmentStatus.PENDING_REVIEW) {
      throw new BadRequestException('当前状态不允许车检审核');
    }

    await this.prisma.vehicleInspectionPhoto.updateMany({
      where: { appointmentId: id },
      data: {
        reviewStatus: dto.status,
        reviewNote: dto.reviewNote,
        reviewedBy: dto.reviewedBy,
      },
    });

    const nextStatus =
      dto.status === VehicleInspectionStatus.APPROVED
        ? AppointmentStatus.APPROVED
        : AppointmentStatus.REJECTED;

    const updated = await this.prisma.driverAppointment.update({
      where: { id },
      data: {
        status: nextStatus,
        vehicleInspectionStatus: dto.status,
      },
    });
    return { data: updated };
  }

  async matchInboundOrder(dto: MatchPoOrderDto) {
    const where: Prisma.InboundOrderWhereInput = {
      status: { in: ['DRAFT', 'PENDING', 'RECEIVING'] },
    };
    if (dto.ownerId) where.ownerId = dto.ownerId;

    const or: Prisma.InboundOrderWhereInput[] = [];
    if (dto.poOrderNo?.trim()) {
      or.push(
        { purchaseOrderNo: { equals: dto.poOrderNo.trim(), mode: 'insensitive' } },
        { orderNo: { equals: dto.poOrderNo.trim(), mode: 'insensitive' } },
      );
    }
    if (dto.deliveryNoteNo?.trim()) {
      or.push({
        deliveryNoteNo: { equals: dto.deliveryNoteNo.trim(), mode: 'insensitive' },
      });
    }
    if (!or.length) {
      throw new BadRequestException('请提供 PO 单号或送货单号');
    }
    where.OR = or;

    const rows = await this.prisma.inboundOrder.findMany({
      where,
      include: {
        lines: { include: { sku: { select: { materialNo: true, nameCn: true } } } },
        owner: { select: { code: true, name: true } },
      },
      take: 10,
    });
    return { data: rows };
  }

  /** OCR 识别 PO 订单（预留接口，当前为规则匹配 stub） */
  async ocrPoOrder(dto: OcrPoOrderDto) {
    // 生产环境对接 OCR/LLM；demo 从 URL 或文件名提取 PO 模式
    const text = dto.imageUrl;
    const poMatch = text.match(/PO[-_]?\d{6,}/i);
    const dnMatch = text.match(/DN[-_]?\d{6,}/i);
    return {
      data: {
        poOrderNo: poMatch?.[0]?.toUpperCase() ?? null,
        deliveryNoteNo: dnMatch?.[0]?.toUpperCase() ?? null,
        rawText: text,
        confidence: poMatch || dnMatch ? 0.85 : 0.3,
        note: 'OCR 接口预留：当前为规则匹配 demo，生产需对接微信/OCR 服务',
      },
    };
  }

  async geoCheckIn(id: string, dto: GeoCheckInDto) {
    const appt = await this.getOrThrow(id);
    const warehouse = await this.prisma.warehouse.findUnique({
      where: { id: appt.warehouseId },
    });
    if (!warehouse?.address) {
      throw new BadRequestException('仓库未配置地址/坐标，无法校验电子围栏');
    }

    // Demo: 若仓库无坐标，使用固定 demo 坐标（上海某物流园）
    const whLat = 31.2304;
    const whLng = 121.4737;
    const distance = haversineM(dto.lat, dto.lng, whLat, whLng);
    const inFence = distance <= GEO_FENCE_RADIUS_M;

    if (inFence) {
      await this.prisma.driverAppointment.update({
        where: { id },
        data: {
          geoLat: dto.lat,
          geoLng: dto.lng,
          geoEnteredAt: new Date(),
        },
      });
    }

    const canEnter =
      inFence &&
      appt.status === AppointmentStatus.APPROVED &&
      this.isWithinTimeSlot(appt);

    return {
      data: {
        inFence,
        distanceM: Math.round(distance),
        canEnter,
        appointmentStatus: appt.status,
        alertMessage: inFence
          ? `司机 ${appt.driverName}（${appt.plateNumber}）已进入电子围栏 ${Math.round(distance)}m，请确认是否放行`
          : `距离仓库 ${Math.round(distance)}m，未进入 ${GEO_FENCE_RADIUS_M}m 围栏范围`,
        linkedOrder: appt.inboundOrderId,
        requiresManualConfirm: inFence && !canEnter,
      },
    };
  }

  async approveGateEntry(id: string, dto: ApproveGateEntryDto) {
    const appt = await this.getOrThrow(id);
    if (appt.status !== AppointmentStatus.APPROVED) {
      throw new BadRequestException('预约未审核通过，无法放行');
    }

    const updated = await this.prisma.driverAppointment.update({
      where: { id },
      data: {
        status: AppointmentStatus.CHECKED_IN,
        gateApprovedAt: new Date(),
        gateApprovedBy: dto.operatorId,
        checkedInAt: new Date(),
      },
    });

    return {
      data: updated,
      gateCommand: { action: 'OPEN', plateNumber: appt.plateNumber },
    };
  }

  async gateVerify(dto: GateVerifyDto) {
    const today = dto.date ? new Date(dto.date) : new Date();
    today.setHours(0, 0, 0, 0);

    const appt = await this.prisma.driverAppointment.findFirst({
      where: {
        plateNumber: dto.plateNumber.toUpperCase(),
        slotDate: today,
        status: { in: [AppointmentStatus.APPROVED, AppointmentStatus.CHECKED_IN] },
      },
      orderBy: { slotStart: 'asc' },
    });

    if (!appt) {
      return {
        data: {
          allowed: false,
          reason: '未找到今日有效预约',
          gateCommand: { action: 'DENY' },
        },
      };
    }

    const inSlot = this.isWithinTimeSlot(appt);
    const allowed =
      appt.status === AppointmentStatus.APPROVED ||
      appt.status === AppointmentStatus.CHECKED_IN;

    return {
      data: {
        allowed: allowed && (inSlot || appt.gateApprovedAt != null),
        appointmentNo: appt.appointmentNo,
        inTimeSlot: inSlot,
        status: appt.status,
        gateCommand: allowed ? { action: 'OPEN' } : { action: 'DENY' },
      },
    };
  }

  async gateExit(dto: GateExitDto) {
    const appt = await this.prisma.driverAppointment.findFirst({
      where: {
        plateNumber: dto.plateNumber.toUpperCase(),
        status: { in: [AppointmentStatus.CHECKED_IN, AppointmentStatus.COMPLETED] },
      },
      orderBy: { checkedInAt: 'desc' },
    });

    if (!appt) {
      return {
        data: { allowed: false, reason: '未找到在场车辆预约', gateCommand: { action: 'DENY' } },
      };
    }

    const feeOk = appt.feePaid || dto.feePaid || appt.feeApproved || dto.feeApproved;
    if (!feeOk) {
      return {
        data: {
          allowed: false,
          reason: '未完成缴费，需提交审批后放行',
          requireFeeApproval: true,
          gateCommand: { action: 'DENY' },
        },
      };
    }

    if (dto.feePaid || dto.feeApproved) {
      await this.prisma.driverAppointment.update({
        where: { id: appt.id },
        data: {
          feePaid: dto.feePaid ?? appt.feePaid,
          feeApproved: dto.feeApproved ?? appt.feeApproved,
        },
      });
    }

    await this.prisma.driverAppointment.update({
      where: { id: appt.id },
      data: { status: AppointmentStatus.COMPLETED, completedAt: new Date() },
    });

    return {
      data: {
        allowed: true,
        appointmentNo: appt.appointmentNo,
        gateCommand: { action: 'OPEN' },
      },
    };
  }

  async confirmUnload(id: string, dto: ConfirmUnloadDto) {
    const appt = await this.getOrThrow(id);
    if (appt.status !== AppointmentStatus.CHECKED_IN) {
      throw new BadRequestException('车辆未进场，无法确认装卸');
    }

    const updated = await this.prisma.driverAppointment.update({
      where: { id },
      data: {
        feePaid: dto.feePaid ?? appt.feePaid,
      },
    });
    return { data: updated };
  }

  async requestFeeExitApproval(id: string, operatorId?: string) {
    const appt = await this.getOrThrow(id);
    if (appt.feePaid) {
      throw new BadRequestException('已完成缴费，无需审批');
    }
    const existing = await this.workflow.getInstanceByBusiness('APPOINTMENT_FEE', id);
    if (existing.data && ['PENDING', 'IN_APPROVAL'].includes(existing.data.status)) {
      return { data: existing.data, message: '审批已在进行中' };
    }
    const started = await this.workflow.startInstance({
      workflowCode: 'WF-07',
      businessType: 'APPOINTMENT_FEE',
      businessId: id,
      warehouseId: appt.warehouseId,
      creatorId: operatorId,
      context: { appointmentNo: appt.appointmentNo, plateNumber: appt.plateNumber },
    });
    return started;
  }

  async approveFeeExit(id: string, operatorId?: string) {
    const updated = await this.prisma.driverAppointment.update({
      where: { id },
      data: { feeApproved: true, gateApprovedBy: operatorId },
    });
    return { data: updated };
  }

  async cancel(id: string) {
    const appt = await this.getOrThrow(id);
    if ([AppointmentStatus.COMPLETED, AppointmentStatus.CHECKED_IN].includes(appt.status as 'COMPLETED')) {
      throw new BadRequestException('已进场预约不可取消');
    }
    const updated = await this.prisma.driverAppointment.update({
      where: { id },
      data: { status: AppointmentStatus.CANCELLED },
    });
    return { data: updated };
  }

  async listDockBerths(warehouseId?: string) {
    const where: Prisma.DockBerthWhereInput = { isActive: true };
    if (warehouseId) where.warehouseId = warehouseId;
    const rows = await this.prisma.dockBerth.findMany({
      where,
      include: { warehouse: { select: { code: true, name: true } } },
    });
    return { data: rows };
  }

  async createDockBerth(dto: CreateDockBerthDto) {
    const row = await this.prisma.dockBerth.create({ data: dto });
    return { data: row };
  }

  /** 待处理的进场提醒（PC/PDA 轮询） */
  async listGeoAlerts(warehouseId?: string) {
    const since = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const where: Prisma.DriverAppointmentWhereInput = {
      geoEnteredAt: { gte: since },
      gateApprovedAt: null,
      status: AppointmentStatus.APPROVED,
    };
    if (warehouseId) where.warehouseId = warehouseId;

    const rows = await this.prisma.driverAppointment.findMany({
      where,
      include: {
        warehouse: { select: { code: true, name: true } },
        inboundOrder: { select: { orderNo: true, status: true } },
      },
      orderBy: { geoEnteredAt: 'desc' },
    });
    return { data: rows };
  }

  private isWithinTimeSlot(appt: {
    slotDate: Date;
    slotStart: string;
    slotEnd: string;
  }): boolean {
    const now = new Date();
    const slotDay = new Date(appt.slotDate);
    slotDay.setHours(0, 0, 0, 0);
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    if (slotDay.getTime() !== today.getTime()) return false;

    const [sh, sm] = appt.slotStart.split(':').map(Number);
    const [eh, em] = appt.slotEnd.split(':').map(Number);
    const start = new Date(now);
    start.setHours(sh, sm, 0, 0);
    const end = new Date(now);
    end.setHours(eh, em, 0, 0);
    // 允许提前30分钟
    start.setMinutes(start.getMinutes() - 30);
    return now >= start && now <= end;
  }

  private async getOrThrow(id: string) {
    const row = await this.prisma.driverAppointment.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('预约不存在');
    return row;
  }
}
