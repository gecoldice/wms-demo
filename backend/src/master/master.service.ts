import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { readFileSync } from 'fs';
import { createHash } from 'crypto';
import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';
import { PrismaService } from '../prisma/prisma.module';
import { DataScopeService } from '../auth/data-scope.service';
import {
  CreateCompartmentDto,
  CreateLocationDto,
  CreateRegionDto,
  CreateWarehouseDto,
  CreateZoneDto,
  UpdateCompartmentDto,
  UpdateLocationDto,
  UpdateRegionDto,
  UpdateWarehouseDto,
  UpdateZoneDto,
} from './dto/org.dto';
import {
  CreateOwnerDto,
  CreateSupplierDto,
  UpdateOwnerDto,
  UpdateSupplierDto,
} from './dto/partner.dto';
import {
  CreateCustomerProfileDto,
  UpdateCustomerProfileDto,
} from './dto/customer-profile.dto';
import {
  CreateSupplierProfileDto,
  UpdateSupplierProfileDto,
} from './dto/supplier-profile.dto';
import { CompanyLookupService } from './company-lookup.service';
import { SkuPackService } from './sku-pack.service';
import { CreateSkuDto, SkuDgAttributesDto, SkuQueryDto, UpdateSkuDto } from './dto/sku.dto';
import {
  CreateUnitDefinitionDto,
  UnitDefinitionQueryDto,
  UpdateUnitDefinitionDto,
} from './dto/unit-definition.dto';

function buildLocationCode(
  regionCode: string,
  warehouseCode: string,
  compartmentCode: string,
  aisle: string,
  bay: string,
  level: string,
): string {
  return `${regionCode}${warehouseCode}-${compartmentCode}-${aisle}-${bay}-${level}`;
}

function dgToPrisma(dg?: SkuDgAttributesDto): Prisma.SkuDgAttributesCreateWithoutSkuInput | undefined {
  if (!dg) return undefined;
  return {
    unNo: dg.unNo,
    casNo: dg.casNo,
    flashPoint: dg.flashPoint,
    pg: dg.pg,
    dgClass: dg.dgClass,
    ownerClass: dg.ownerClass,
    subsidiaryRisk: dg.subsidiaryRisk,
    acidBaseType: dg.acidBaseType,
    fireRisk: dg.fireRisk,
    fireFightingMeasures: dg.fireFightingMeasures,
    ghsCategory: dg.ghsCategory,
    psn: dg.psn,
    marinePollutant: dg.marinePollutant,
    organicInorganic: dg.organicInorganic,
    reportThreshold: dg.reportThreshold,
    shanghaiRestrict: dg.shanghaiRestrict,
    density: dg.density,
    densityUnit: dg.densityUnit,
    concentration: dg.concentration,
    tankType: dg.tankType,
    sadtSapt: dg.sadtSapt,
    item2828: dg.item2828,
    mixingTaboo: dg.mixingTaboo,
    physicalForm: dg.physicalForm,
    otherAttrs: dg.otherAttrs,
    monitoredChemical: dg.monitoredChemical ?? false,
    specialControlled: dg.specialControlled ?? false,
    keySupervised: dg.keySupervised ?? false,
    isMixture: dg.isMixture ?? false,
    explosivePrecursor: dg.explosivePrecursor ?? false,
    drugPrecursor: dg.drugPrecursor ?? false,
    highlyToxic: dg.highlyToxic ?? false,
    isRepackaged: dg.isRepackaged ?? false,
    ghsHazardCategories: dg.ghsHazardCategories,
    ghsHazardItems: dg.ghsHazardItems,
    ghsHazardClasses: dg.ghsHazardClasses,
    pictogramCodes: dg.pictogramCodes,
    pictogramNames: dg.pictogramNames,
    signalWord: dg.signalWord,
    hStatements: dg.hStatements,
    pStatements: dg.pStatements,
    hazardSummary: dg.hazardSummary,
    boilingPoint: dg.boilingPoint,
    criticalQty: dg.criticalQty,
    storageZone: dg.storageZone,
    storageConditions: dg.storageConditions,
    stackingLimit: dg.stackingLimit,
    handlingRequirements: dg.handlingRequirements,
    ppeRequirements: dg.ppeRequirements,
    emergencyMeasures: dg.emergencyMeasures,
    msdsFileUrl: dg.msdsFileUrl,
    msdsFileName: dg.msdsFileName,
    msdsParseStatus: dg.msdsParseStatus,
    msdsRevisionDate: dg.msdsRevisionDate,
  };
}

@Injectable()
export class MasterService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly companyLookup: CompanyLookupService,
    private readonly skuPack: SkuPackService,
    private readonly dataScope: DataScopeService,
  ) {}

  // ---------- Region ----------
  listRegions() {
    return this.prisma.region.findMany({ orderBy: { code: 'asc' } });
  }

  getRegion(id: string) {
    return this.findRegion(id);
  }

  createRegion(dto: CreateRegionDto) {
    return this.prisma.region.create({ data: dto });
  }

  async updateRegion(id: string, dto: UpdateRegionDto) {
    await this.findRegion(id);
    return this.prisma.region.update({ where: { id }, data: dto });
  }

  async deleteRegion(id: string) {
    await this.findRegion(id);
    const warehouses = await this.prisma.warehouse.findMany({ where: { regionId: id } });
    for (const wh of warehouses) {
      await this.purgeEmptyWarehouseStructure(wh.id, wh.name);
    }
    const remaining = await this.prisma.warehouse.count({ where: { regionId: id } });
    if (remaining > 0) {
      throw new BadRequestException('大区下仍存在无法自动清理的仓库，请先手动删除');
    }
    return this.prisma.region.delete({ where: { id } });
  }

  /** 递归清理空壳仓间/库区，若仍有库位/泊位/库存则抛错 */
  private async purgeEmptyWarehouseStructure(warehouseId: string, warehouseName: string) {
    const compartments = await this.prisma.compartment.findMany({ where: { warehouseId } });
    for (const c of compartments) {
      await this.purgeEmptyCompartmentStructure(c.id, `${warehouseName}/${c.name}`);
    }
    await this.purgeWarehouseDependencies(warehouseId, warehouseName);
    const compLeft = await this.prisma.compartment.count({ where: { warehouseId } });
    if (compLeft === 0) {
      try {
        await this.prisma.warehouse.delete({ where: { id: warehouseId } });
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2003') {
          throw new BadRequestException(
            `仓库「${warehouseName}」仍有关联业务数据，无法删除（${e.meta?.field_name ?? '外键约束'}）`,
          );
        }
        throw e;
      }
    }
  }

  /** 清理仓库上的预约、泊位、权限范围等主数据关联 */
  private async purgeWarehouseDependencies(warehouseId: string, warehouseName: string) {
    const invCount = await this.prisma.inventory.count({ where: { warehouseId } });
    if (invCount > 0) {
      throw new BadRequestException(`仓库「${warehouseName}」存在 ${invCount} 条库存记录，无法删除`);
    }

    const matInvCount = await this.prisma.materialInventory.count({ where: { warehouseId } });
    if (matInvCount > 0) {
      throw new BadRequestException(`仓库「${warehouseName}」存在物料库存，无法删除`);
    }

    const receiptCount = await this.prisma.materialReceipt.count({ where: { warehouseId } });
    if (receiptCount > 0) {
      throw new BadRequestException(
        `仓库「${warehouseName}」存在 ${receiptCount} 条物料收货单，无法删除`,
      );
    }

    const appointments = await this.prisma.driverAppointment.findMany({
      where: { warehouseId },
      select: { id: true },
    });
    if (appointments.length > 0) {
      const apptIds = appointments.map((a) => a.id);
      await this.prisma.inboundOrder.updateMany({
        where: { appointmentId: { in: apptIds } },
        data: { appointmentId: null },
      });
      await this.prisma.outboundOrder.updateMany({
        where: { appointmentId: { in: apptIds } },
        data: { appointmentId: null },
      });
      await this.prisma.driverAppointment.deleteMany({ where: { warehouseId } });
    }

    await this.prisma.dockBerth.deleteMany({ where: { warehouseId } });
    await this.prisma.roleDataScope.deleteMany({ where: { warehouseId } });
    await this.prisma.procurementMaterial.updateMany({
      where: { warehouseId },
      data: { warehouseId: null, locationId: null },
    });
  }

  private async purgeEmptyCompartmentStructure(compartmentId: string, label: string) {
    const zones = await this.prisma.zone.findMany({ where: { compartmentId } });
    for (const z of zones) {
      const locCount = await this.prisma.location.count({ where: { zoneId: z.id } });
      if (locCount > 0) {
        throw new BadRequestException(`「${label}」库区「${z.zoneType}」仍存在 ${locCount} 个库位，请先删除库位`);
      }
      await this.prisma.zone.delete({ where: { id: z.id } });
    }
    await this.prisma.compartment.delete({ where: { id: compartmentId } });
  }

  private async findRegion(id: string) {
    const row = await this.prisma.region.findUnique({ where: { id } });
    if (!row) throw new NotFoundException(`Region ${id} not found`);
    return row;
  }

  // ---------- Warehouse ----------
  listWarehouses(regionId?: string) {
    return this.prisma.warehouse.findMany({
      where: regionId ? { regionId } : undefined,
      include: { region: true },
      orderBy: { code: 'asc' },
    });
  }

  getWarehouse(id: string) {
    return this.findWarehouse(id);
  }

  createWarehouse(dto: CreateWarehouseDto) {
    return this.prisma.warehouse.create({
      data: dto,
      include: { region: true },
    });
  }

  async updateWarehouse(id: string, dto: UpdateWarehouseDto) {
    await this.findWarehouse(id);
    return this.prisma.warehouse.update({
      where: { id },
      data: dto,
      include: { region: true },
    });
  }

  async deleteWarehouse(id: string) {
    const wh = await this.findWarehouse(id);
    await this.purgeEmptyWarehouseStructure(wh.id, wh.name);
    const still = await this.prisma.warehouse.findUnique({ where: { id } });
    if (still) {
      throw new BadRequestException(`仓库「${wh.name}」下仍存在仓间或关联数据，无法删除`);
    }
    return wh;
  }

  private async findWarehouse(id: string) {
    const row = await this.prisma.warehouse.findUnique({
      where: { id },
      include: { region: true },
    });
    if (!row) throw new NotFoundException(`Warehouse ${id} not found`);
    return row;
  }

  // ---------- Compartment ----------
  listCompartments(warehouseId?: string) {
    return this.prisma.compartment.findMany({
      where: warehouseId ? { warehouseId } : undefined,
      include: { warehouse: { include: { region: true } } },
      orderBy: { code: 'asc' },
    });
  }

  getCompartment(id: string) {
    return this.findCompartment(id);
  }

  createCompartment(dto: CreateCompartmentDto) {
    const { qualifications, ...rest } = dto;
    return this.prisma.compartment.create({
      data: {
        ...rest,
        qualifications: qualifications as Prisma.InputJsonValue | undefined,
      },
      include: { warehouse: true },
    });
  }

  async updateCompartment(id: string, dto: UpdateCompartmentDto) {
    await this.findCompartment(id);
    const { qualifications, ...rest } = dto;
    return this.prisma.compartment.update({
      where: { id },
      data: {
        ...rest,
        ...(qualifications !== undefined
          ? { qualifications: qualifications as Prisma.InputJsonValue }
          : {}),
      },
      include: { warehouse: true },
    });
  }

  async deleteCompartment(id: string) {
    const comp = await this.findCompartment(id);
    const wh = comp.warehouse;
    await this.purgeEmptyCompartmentStructure(comp.id, `${wh.name}/${comp.name}`);
    return comp;
  }

  private async findCompartment(id: string) {
    const row = await this.prisma.compartment.findUnique({
      where: { id },
      include: { warehouse: { include: { region: true } } },
    });
    if (!row) throw new NotFoundException(`Compartment ${id} not found`);
    return row;
  }

  // ---------- Zone ----------
  listZones(compartmentId?: string) {
    return this.prisma.zone.findMany({
      where: compartmentId ? { compartmentId } : undefined,
      include: { compartment: true },
      orderBy: { code: 'asc' },
    });
  }

  getZone(id: string) {
    return this.findZone(id);
  }

  createZone(dto: CreateZoneDto) {
    return this.createZoneWithGeneratedCode(dto);
  }

  private async createZoneWithGeneratedCode(dto: CreateZoneDto) {
    const name = dto.name ?? dto.zoneType;
    let code = dto.code ?? dto.zoneType;
    const existing = await this.prisma.zone.findMany({
      where: { compartmentId: dto.compartmentId },
      select: { code: true },
    });
    const codes = new Set(existing.map((z) => z.code));
    if (codes.has(code)) {
      let i = 2;
      while (codes.has(`${dto.zoneType}-${i}`)) i++;
      code = `${dto.zoneType}-${i}`.slice(0, 32);
    }
    return this.prisma.zone.create({
      data: {
        compartmentId: dto.compartmentId,
        code,
        name,
        zoneType: dto.zoneType,
        isActive: dto.isActive ?? true,
      },
      include: { compartment: true },
    });
  }

  async updateZone(id: string, dto: UpdateZoneDto) {
    await this.findZone(id);
    return this.prisma.zone.update({
      where: { id },
      data: dto,
      include: { compartment: true },
    });
  }

  async deleteZone(id: string) {
    await this.findZone(id);
    const locCount = await this.prisma.location.count({ where: { zoneId: id } });
    if (locCount > 0) {
      throw new BadRequestException(`库区下存在 ${locCount} 个库位，请先删除下属库位后再删除库区`);
    }
    return this.prisma.zone.delete({ where: { id } });
  }

  private async findZone(id: string) {
    const row = await this.prisma.zone.findUnique({
      where: { id },
      include: { compartment: true },
    });
    if (!row) throw new NotFoundException(`Zone ${id} not found`);
    return row;
  }

  // ---------- Location ----------
  listLocations(params?: { zoneId?: string; compartmentId?: string }) {
    return this.prisma.location.findMany({
      where: {
        ...(params?.zoneId ? { zoneId: params.zoneId } : {}),
        ...(params?.compartmentId ? { compartmentId: params.compartmentId } : {}),
      },
      include: {
        zone: true,
        compartment: { include: { warehouse: { include: { region: true } } } },
      },
      orderBy: { code: 'asc' },
    });
  }

  getLocation(id: string) {
    return this.findLocation(id);
  }

  async createLocation(dto: CreateLocationDto) {
    const zone = await this.prisma.zone.findUnique({
      where: { id: dto.zoneId },
      include: {
        compartment: { include: { warehouse: { include: { region: true } } } },
      },
    });
    if (!zone) throw new NotFoundException(`Zone ${dto.zoneId} not found`);
    if (zone.compartmentId !== dto.compartmentId) {
      throw new BadRequestException('库区与仓间不匹配');
    }

    const aisle = dto.aisle ?? '01';
    const bay = dto.bay ?? '01';
    const level = dto.level ?? '01';
    const code =
      dto.code ??
      buildLocationCode(
        zone.compartment.warehouse.region.code,
        zone.compartment.warehouse.code,
        zone.compartment.code,
        aisle,
        bay,
        level,
      );

    return this.prisma.location.create({
      data: {
        zoneId: dto.zoneId,
        compartmentId: dto.compartmentId,
        code,
        aisle,
        bay,
        level,
        maxWeightKg: dto.maxWeightKg,
        maxVolumeCbm: dto.maxVolumeCbm,
        isActive: dto.isActive ?? true,
        isLocked: dto.isLocked ?? false,
        remark: dto.remark,
      } as Prisma.LocationUncheckedCreateInput,
      include: { zone: true, compartment: true },
    });
  }

  async bulkCreateLocations(dto: { zoneId: string; compartmentId: string; codes: string[] }) {
    const data: Awaited<ReturnType<typeof this.createLocation>>[] = [];
    for (const raw of dto.codes) {
      const code = raw.trim();
      if (!code) continue;
      try {
        const row = await this.createLocation({
          zoneId: dto.zoneId,
          compartmentId: dto.compartmentId,
          code,
        });
        data.push(row);
      } catch {
        // skip duplicate or invalid rows
      }
    }
    return { created: data.length, data };
  }

  async listOccupiedLocationIds() {
    const rows = await this.prisma.inventory.findMany({
      where: { qty: { gt: 0 } },
      select: { locationId: true },
      distinct: ['locationId'],
    });
    return rows.map((r) => r.locationId);
  }

  async updateLocation(id: string, dto: UpdateLocationDto) {
    const existing = await this.findLocation(id);
    let code = existing.code;
    const aisle = dto.aisle ?? existing.aisle ?? '01';
    const bay = dto.bay ?? existing.bay ?? '01';
    const level = dto.level ?? existing.level ?? '01';

    if (dto.aisle || dto.bay || dto.level) {
      const full = await this.prisma.location.findUnique({
        where: { id },
        include: {
          compartment: { include: { warehouse: { include: { region: true } } } },
        },
      });
      if (full) {
        code = buildLocationCode(
          full.compartment.warehouse.region.code,
          full.compartment.warehouse.code,
          full.compartment.code,
          aisle,
          bay,
          level,
        );
      }
    }

    return this.prisma.location.update({
      where: { id },
      data: { ...dto, aisle, bay, level, code },
      include: { zone: true, compartment: true },
    });
  }

  async deleteLocation(id: string) {
    await this.findLocation(id);
    const invCount = await this.prisma.inventory.count({ where: { locationId: id } });
    if (invCount > 0) {
      throw new BadRequestException('库位存在库存，无法删除');
    }
    return this.prisma.location.delete({ where: { id } });
  }

  private async findLocation(id: string) {
    const row = await this.prisma.location.findUnique({
      where: { id },
      include: {
        zone: true,
        compartment: { include: { warehouse: { include: { region: true } } } },
      },
    });
    if (!row) throw new NotFoundException(`Location ${id} not found`);
    return row;
  }

  // ---------- Org Tree ----------
  async getOrgTree(regionId?: string, warehouseId?: string) {
    const regions = await this.prisma.region.findMany({
      where: regionId ? { id: regionId } : undefined,
      orderBy: { code: 'asc' },
      include: {
        warehouses: {
          where: warehouseId ? { id: warehouseId } : undefined,
          orderBy: { code: 'asc' },
          include: {
            compartments: {
              orderBy: { code: 'asc' },
              include: {
                zones: {
                  orderBy: { code: 'asc' },
                  include: {
                    locations: { orderBy: { code: 'asc' } },
                  },
                },
                locations: { orderBy: { code: 'asc' } },
              },
            },
          },
        },
      },
    });
    return regions;
  }

  // ---------- Owner ----------
  listOwners() {
    const ids = this.dataScope.allowedOwnerIds();
    return this.prisma.owner.findMany({
      where: ids ? { id: { in: ids } } : undefined,
      orderBy: { code: 'asc' },
    });
  }

  async getOwner(id: string) {
    const row = await this.findOwner(id);
    this.dataScope.assertOwner(row.id);
    return row;
  }

  createOwner(dto: CreateOwnerDto) {
    this.dataScope.assertCanManageOwners();
    const { billingConfig, ...rest } = dto;
    return this.prisma.owner.create({
      data: {
        ...rest,
        billingConfig: billingConfig as Prisma.InputJsonValue | undefined,
      },
    });
  }

  async updateOwner(id: string, dto: UpdateOwnerDto) {
    await this.findOwner(id);
    this.dataScope.assertOwner(id);
    const { billingConfig, ...rest } = dto;
    return this.prisma.owner.update({
      where: { id },
      data: {
        ...rest,
        ...(billingConfig !== undefined
          ? { billingConfig: billingConfig as Prisma.InputJsonValue }
          : {}),
      },
    });
  }

  async deleteOwner(id: string) {
    await this.findOwner(id);
    this.dataScope.assertCanManageOwners();
    const skuCount = await this.prisma.sku.count({ where: { ownerId: id } });
    if (skuCount > 0) {
      throw new BadRequestException('货主下存在 SKU，无法删除');
    }
    return this.prisma.owner.delete({ where: { id } });
  }

  private async findOwner(id: string) {
    const row = await this.prisma.owner.findUnique({ where: { id } });
    if (!row) throw new NotFoundException(`Owner ${id} not found`);
    return row;
  }

  // ---------- Supplier ----------
  listSuppliers(ownerId?: string, keyword?: string) {
    const where: Prisma.SupplierWhereInput = {
      ...this.dataScope.ownerWhere(ownerId),
    };
    const kw = keyword?.trim();
    if (kw) {
      where.OR = [
        { name: { contains: kw, mode: 'insensitive' } },
        { code: { contains: kw, mode: 'insensitive' } },
        { creditCode: { contains: kw, mode: 'insensitive' } },
        { shortName: { contains: kw, mode: 'insensitive' } },
      ];
    }
    return this.prisma.supplier.findMany({
      where,
      orderBy: [{ updatedAt: 'desc' }, { code: 'asc' }],
    });
  }

  getSupplier(id: string) {
    return this.findSupplier(id);
  }

  createSupplier(dto: CreateSupplierDto) {
    this.dataScope.assertOwner(dto.ownerId);
    return this.prisma.supplier.create({
      data: dto,
      include: { owner: true },
    });
  }

  async createSupplierProfile(dto: CreateSupplierProfileDto) {
    const ownerId = dto.ownerId ?? (await this.defaultOwnerId());
    this.dataScope.assertOwner(ownerId);
    const code = dto.code?.trim() || (await this.generateSupplierCode(ownerId));
    const existing = await this.prisma.supplier.findUnique({
      where: { ownerId_code: { ownerId, code } },
    });
    if (existing) throw new BadRequestException(`供应商编码 ${code} 已存在`);

    return this.prisma.supplier.create({
      data: this.buildSupplierCreateData({ ...dto, ownerId, code }),
    });
  }

  async updateSupplier(id: string, dto: UpdateSupplierDto) {
    await this.findSupplier(id);
    return this.prisma.supplier.update({
      where: { id },
      data: dto,
      include: { owner: true },
    });
  }

  async updateSupplierProfile(id: string, dto: UpdateSupplierProfileDto) {
    await this.findSupplier(id);
    return this.prisma.supplier.update({
      where: { id },
      data: this.buildSupplierUpdateData(dto),
    });
  }

  async deleteSupplier(id: string) {
    await this.findSupplier(id);
    const matCount = await this.prisma.procurementMaterial.count({
      where: { defaultSupplierId: id },
    });
    const receiptCount = await this.prisma.materialReceipt.count({
      where: { supplierId: id },
    });
    if (matCount > 0 || receiptCount > 0) {
      return this.prisma.supplier.update({
        where: { id },
        data: { isActive: false, supplierStatus: 'SUSPENDED' },
      });
    }
    return this.prisma.supplier.delete({ where: { id } });
  }

  private async generateSupplierCode(ownerId: string) {
    const count = await this.prisma.supplier.count({ where: { ownerId } });
    return `S${String(count + 1).padStart(4, '0')}`;
  }

  private buildSupplierCreateData(dto: CreateSupplierProfileDto & { ownerId: string; code: string }) {
    const contact = dto.contact ?? dto.contactInfo?.primaryContact;
    return {
      ownerId: dto.ownerId,
      code: dto.code,
      name: dto.name.trim(),
      shortName: dto.shortName,
      creditCode: dto.creditCode,
      legalPerson: dto.legalPerson,
      regAddress: dto.regAddress,
      businessAddress: dto.businessAddress,
      supplierType: dto.supplierType,
      industry: dto.industry,
      supplierStatus: dto.supplierStatus ?? 'ACTIVE',
      contactInfo: (dto.contactInfo ?? Prisma.JsonNull) as Prisma.InputJsonValue,
      procurementRules: (dto.procurementRules ?? Prisma.JsonNull) as Prisma.InputJsonValue,
      financeInfo: (dto.financeInfo ?? Prisma.JsonNull) as Prisma.InputJsonValue,
      complianceInfo: (dto.complianceInfo ?? Prisma.JsonNull) as Prisma.InputJsonValue,
      remark: dto.remark,
      regCapital: dto.regCapital,
      establishDate: dto.establishDate,
      businessScope: dto.businessScope,
      regStatus: dto.regStatus,
      apiSource: dto.apiSource,
      apiFetchedAt: dto.apiSource ? new Date() : undefined,
      contact,
      isActive: dto.isActive ?? true,
    };
  }

  private buildSupplierUpdateData(dto: UpdateSupplierProfileDto) {
    const data: Prisma.SupplierUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.shortName !== undefined) data.shortName = dto.shortName;
    if (dto.creditCode !== undefined) data.creditCode = dto.creditCode;
    if (dto.legalPerson !== undefined) data.legalPerson = dto.legalPerson;
    if (dto.regAddress !== undefined) data.regAddress = dto.regAddress;
    if (dto.businessAddress !== undefined) data.businessAddress = dto.businessAddress;
    if (dto.supplierType !== undefined) data.supplierType = dto.supplierType;
    if (dto.industry !== undefined) data.industry = dto.industry;
    if (dto.supplierStatus !== undefined) data.supplierStatus = dto.supplierStatus;
    if (dto.contactInfo !== undefined) {
      data.contactInfo = dto.contactInfo as Prisma.InputJsonValue;
    }
    if (dto.procurementRules !== undefined) {
      data.procurementRules = dto.procurementRules as Prisma.InputJsonValue;
    }
    if (dto.financeInfo !== undefined) {
      data.financeInfo = dto.financeInfo as Prisma.InputJsonValue;
    }
    if (dto.complianceInfo !== undefined) {
      data.complianceInfo = dto.complianceInfo as Prisma.InputJsonValue;
    }
    if (dto.remark !== undefined) data.remark = dto.remark;
    if (dto.regCapital !== undefined) data.regCapital = dto.regCapital;
    if (dto.establishDate !== undefined) data.establishDate = dto.establishDate;
    if (dto.businessScope !== undefined) data.businessScope = dto.businessScope;
    if (dto.regStatus !== undefined) data.regStatus = dto.regStatus;
    if (dto.apiSource !== undefined) {
      data.apiSource = dto.apiSource;
      data.apiFetchedAt = new Date();
    }
    if (dto.contact !== undefined) data.contact = dto.contact;
    else if (dto.contactInfo?.primaryContact !== undefined) {
      data.contact = dto.contactInfo.primaryContact;
    }
    if (dto.isActive !== undefined) data.isActive = dto.isActive;
    return data;
  }

  private async findSupplier(id: string) {
    const row = await this.prisma.supplier.findUnique({
      where: { id },
      include: { owner: true },
    });
    if (!row) throw new NotFoundException(`Supplier ${id} not found`);
    this.dataScope.assertOwner(row.ownerId);
    return row;
  }

  // ---------- Customer ----------
  lookupCompany(name: string) {
    const trimmed = name?.trim();
    if (!trimmed) throw new BadRequestException('name is required');
    return this.companyLookup.lookup(trimmed);
  }

  listCustomers(ownerId?: string, keyword?: string) {
    const where: Prisma.CustomerWhereInput = {
      ...this.dataScope.ownerWhere(ownerId),
    };
    const kw = keyword?.trim();
    if (kw) {
      where.OR = [
        { name: { contains: kw, mode: 'insensitive' } },
        { code: { contains: kw, mode: 'insensitive' } },
        { creditCode: { contains: kw, mode: 'insensitive' } },
        { shortName: { contains: kw, mode: 'insensitive' } },
      ];
    }
    return this.prisma.customer.findMany({
      where,
      orderBy: [{ updatedAt: 'desc' }, { code: 'asc' }],
    });
  }

  getCustomer(id: string) {
    return this.findCustomer(id);
  }

  async createCustomerProfile(dto: CreateCustomerProfileDto) {
    if (dto.ownerId) this.dataScope.assertOwner(dto.ownerId);
    else this.dataScope.assertCanManageOwners();
    return this.prisma.$transaction(async (tx) => {
      let ownerId = dto.ownerId;
      let code = dto.code?.trim();

      if (!ownerId) {
        code = code || (await this.generateCustomerOwnerCode(tx));
        const dupOwner = await tx.owner.findUnique({ where: { code } });
        if (dupOwner) {
          throw new BadRequestException(`客户编码 ${code} 已在货主档案中使用`);
        }
        const owner = await tx.owner.create({
          data: {
            code,
            name: dto.name.trim(),
            defaultGoodsStatus: 'PENDING_QC',
            isActive: dto.isActive ?? true,
          },
        });
        ownerId = owner.id;
      } else {
        code = code || (await this.generateCustomerCode(ownerId, tx));
      }

      const existing = await tx.customer.findUnique({
        where: { ownerId_code: { ownerId, code } },
      });
      if (existing) throw new BadRequestException(`客户编码 ${code} 已存在`);

      return tx.customer.create({
        data: this.buildCustomerCreateData({ ...dto, ownerId, code }),
      });
    });
  }

  async updateCustomerProfile(id: string, dto: UpdateCustomerProfileDto) {
    const customer = await this.findCustomer(id);
    const updated = await this.prisma.customer.update({
      where: { id },
      data: this.buildCustomerUpdateData(dto),
    });
    if (dto.name !== undefined) {
      await this.prisma.owner.update({
        where: { id: customer.ownerId },
        data: { name: dto.name.trim() },
      });
    }
    return updated;
  }

  async deleteCustomer(id: string) {
    await this.findCustomer(id);
    return this.prisma.customer.delete({ where: { id } });
  }

  private async defaultOwnerId() {
    const ids = this.dataScope.allowedOwnerIds();
    const owner = await this.prisma.owner.findFirst({
      where: ids ? { id: { in: ids } } : undefined,
      orderBy: { code: 'asc' },
    });
    if (!owner) {
      throw new BadRequestException('系统中尚无客户/货主，请先在客户档案中创建客户');
    }
    this.dataScope.assertOwner(owner.id);
    return owner.id;
  }

  private async generateCustomerOwnerCode(tx: Prisma.TransactionClient = this.prisma) {
    const count = await tx.owner.count();
    let n = count + 1;
    while (n < 10000) {
      const code = `C${String(n).padStart(4, '0')}`;
      const exists = await tx.owner.findUnique({ where: { code } });
      if (!exists) return code;
      n++;
    }
    throw new BadRequestException('无法生成客户编码，请手动指定');
  }

  private async generateCustomerCode(ownerId: string, tx: Prisma.TransactionClient = this.prisma) {
    const count = await tx.customer.count({ where: { ownerId } });
    return `C${String(count + 1).padStart(4, '0')}`;
  }

  private buildCustomerCreateData(dto: CreateCustomerProfileDto & { ownerId: string; code: string }) {
    const contact = dto.contact ?? dto.contactInfo?.primaryContact;
    return {
      ownerId: dto.ownerId,
      code: dto.code,
      name: dto.name.trim(),
      shortName: dto.shortName,
      creditCode: dto.creditCode,
      legalPerson: dto.legalPerson,
      regAddress: dto.regAddress,
      businessAddress: dto.businessAddress,
      customerType: dto.customerType,
      industry: dto.industry,
      customerStatus: dto.customerStatus ?? 'ACTIVE',
      contactInfo: (dto.contactInfo ?? Prisma.JsonNull) as Prisma.InputJsonValue,
      financeInfo: (dto.financeInfo ?? Prisma.JsonNull) as Prisma.InputJsonValue,
      contractInfo: (dto.contractInfo ?? Prisma.JsonNull) as Prisma.InputJsonValue,
      businessRules: (dto.businessRules ?? Prisma.JsonNull) as Prisma.InputJsonValue,
      complianceInfo: (dto.complianceInfo ?? Prisma.JsonNull) as Prisma.InputJsonValue,
      customerSource: dto.customerSource,
      customerLevel: dto.customerLevel,
      estimatedOrders: dto.estimatedOrders,
      estimatedFee: dto.estimatedFee,
      remark: dto.remark,
      regCapital: dto.regCapital,
      establishDate: dto.establishDate,
      businessScope: dto.businessScope,
      regStatus: dto.regStatus,
      apiSource: dto.apiSource,
      apiFetchedAt: dto.apiSource ? new Date() : undefined,
      contact,
      isActive: dto.isActive ?? true,
    };
  }

  private buildCustomerUpdateData(dto: UpdateCustomerProfileDto) {
    const data: Prisma.CustomerUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.shortName !== undefined) data.shortName = dto.shortName;
    if (dto.creditCode !== undefined) data.creditCode = dto.creditCode;
    if (dto.legalPerson !== undefined) data.legalPerson = dto.legalPerson;
    if (dto.regAddress !== undefined) data.regAddress = dto.regAddress;
    if (dto.businessAddress !== undefined) data.businessAddress = dto.businessAddress;
    if (dto.customerType !== undefined) data.customerType = dto.customerType;
    if (dto.industry !== undefined) data.industry = dto.industry;
    if (dto.customerStatus !== undefined) data.customerStatus = dto.customerStatus;
    if (dto.contactInfo !== undefined) {
      data.contactInfo = dto.contactInfo as Prisma.InputJsonValue;
    }
    if (dto.financeInfo !== undefined) {
      data.financeInfo = dto.financeInfo as Prisma.InputJsonValue;
    }
    if (dto.contractInfo !== undefined) {
      data.contractInfo = dto.contractInfo as Prisma.InputJsonValue;
    }
    if (dto.businessRules !== undefined) {
      data.businessRules = dto.businessRules as Prisma.InputJsonValue;
    }
    if (dto.complianceInfo !== undefined) {
      data.complianceInfo = dto.complianceInfo as Prisma.InputJsonValue;
    }
    if (dto.customerSource !== undefined) data.customerSource = dto.customerSource;
    if (dto.customerLevel !== undefined) data.customerLevel = dto.customerLevel;
    if (dto.estimatedOrders !== undefined) data.estimatedOrders = dto.estimatedOrders;
    if (dto.estimatedFee !== undefined) data.estimatedFee = dto.estimatedFee;
    if (dto.remark !== undefined) data.remark = dto.remark;
    if (dto.regCapital !== undefined) data.regCapital = dto.regCapital;
    if (dto.establishDate !== undefined) data.establishDate = dto.establishDate;
    if (dto.businessScope !== undefined) data.businessScope = dto.businessScope;
    if (dto.regStatus !== undefined) data.regStatus = dto.regStatus;
    if (dto.apiSource !== undefined) {
      data.apiSource = dto.apiSource;
      data.apiFetchedAt = new Date();
    }
    if (dto.contact !== undefined) data.contact = dto.contact;
    else if (dto.contactInfo?.primaryContact !== undefined) {
      data.contact = dto.contactInfo.primaryContact;
    }
    if (dto.isActive !== undefined) data.isActive = dto.isActive;
    return data;
  }

  private async findCustomer(id: string) {
    const row = await this.prisma.customer.findUnique({ where: { id } });
    if (!row) throw new NotFoundException(`Customer ${id} not found`);
    this.dataScope.assertOwner(row.ownerId);
    return row;
  }

  // ---------- SKU ----------
  listSkus(query?: SkuQueryDto) {
    const where: Prisma.SkuWhereInput = {
      ...this.dataScope.ownerWhere(query?.ownerId),
    };
    if (query?.materialNo) where.materialNo = { contains: query.materialNo, mode: 'insensitive' };
    if (query?.companyMaterialNo) {
      where.companyMaterialNo = { contains: query.companyMaterialNo, mode: 'insensitive' };
    }
    if (query?.nameCn) where.nameCn = { contains: query.nameCn, mode: 'insensitive' };
    if (query?.nameEn) where.nameEn = { contains: query.nameEn, mode: 'insensitive' };
    if (query?.mnemonicCode) {
      where.mnemonicCode = { contains: query.mnemonicCode, mode: 'insensitive' };
    }
    if (query?.cargoCategory) {
      where.cargoCategory = { contains: query.cargoCategory, mode: 'insensitive' };
    }
    if (query?.skuStatus) where.skuStatus = query.skuStatus;
    if (query?.brand) where.brand = { contains: query.brand, mode: 'insensitive' };
    if (query?.goodsStatus) where.goodsStatus = { contains: query.goodsStatus, mode: 'insensitive' };
    if (query?.customerId) {
      where.customerSkus = { some: { customerId: query.customerId } };
    }
    if (query?.keyword?.trim()) {
      const kw = query.keyword.trim();
      where.OR = [
        { materialNo: { contains: kw, mode: 'insensitive' } },
        { companyMaterialNo: { contains: kw, mode: 'insensitive' } },
        { nameCn: { contains: kw, mode: 'insensitive' } },
        { nameEn: { contains: kw, mode: 'insensitive' } },
        { mnemonicCode: { contains: kw, mode: 'insensitive' } },
        { cargoCategory: { contains: kw, mode: 'insensitive' } },
        { barcode: { contains: kw, mode: 'insensitive' } },
        { brand: { contains: kw, mode: 'insensitive' } },
        { goodsStatus: { contains: kw, mode: 'insensitive' } },
      ];
    }
    return this.prisma.sku.findMany({
      where,
      include: {
        owner: true,
        cargoType: true,
        packagingType: true,
        dgAttributes: true,
      },
      orderBy: { materialNo: 'asc' },
    });
  }

  getSku(id: string) {
    return this.findSku(id);
  }

  async createSku(dto: CreateSkuDto) {
    this.dataScope.assertOwner(dto.ownerId);
    const { dgAttributes, companyMaterialNo, extendedAttributes, packLevels, ...rest } = dto;
    const dg = dgToPrisma(dgAttributes);
    const cmNo = companyMaterialNo?.trim() || dto.materialNo;
    const dup = await this.prisma.sku.findUnique({ where: { companyMaterialNo: cmNo } });
    if (dup) {
      throw new BadRequestException(`我司物料号 ${cmNo} 已存在，系统唯一不可重复`);
    }
    const barcode = rest.barcode?.trim() || dto.materialNo;
    const packagingTypeCode = await this.resolvePackagingTypeCode(rest.packagingTypeCode);
    try {
      const sku = await this.prisma.sku.create({
        data: {
          ...rest,
          packagingTypeCode,
          barcode,
          companyMaterialNo: cmNo,
          ...(extendedAttributes != null
            ? { extendedAttributes: extendedAttributes as Prisma.InputJsonValue }
            : {}),
          ...(dg ? { dgAttributes: { create: dg } } : {}),
        },
      });
      const levels =
        packLevels?.length
          ? packLevels
          : [{ level: 1, unitCode: 'EA', eaRatio: 1, barcode }];
      await this.skuPack.syncPackLevels(sku.id, levels);
      return this.findSku(sku.id);
    } catch (e) {
      this.rethrowSkuFkError(e);
      throw e;
    }
  }

  async updateSku(id: string, dto: UpdateSkuDto) {
    await this.findSku(id);
    const { dgAttributes, companyMaterialNo, extendedAttributes, packLevels, ...rest } = dto;
    const dg = dgToPrisma(dgAttributes);

    if (companyMaterialNo) {
      const dup = await this.prisma.sku.findFirst({
        where: { companyMaterialNo, NOT: { id } },
      });
      if (dup) {
        throw new BadRequestException(`我司物料号 ${companyMaterialNo} 已存在，系统唯一不可重复`);
      }
    }

    const packagingTypeCode =
      rest.packagingTypeCode !== undefined
        ? await this.resolvePackagingTypeCode(rest.packagingTypeCode)
        : undefined;

    try {
      await this.prisma.sku.update({
        where: { id },
        data: {
          ...rest,
          ...(packagingTypeCode !== undefined ? { packagingTypeCode } : {}),
          ...(companyMaterialNo ? { companyMaterialNo } : {}),
          ...(extendedAttributes !== undefined
            ? { extendedAttributes: extendedAttributes as Prisma.InputJsonValue }
            : {}),
          ...(dg
            ? {
                dgAttributes: {
                  upsert: {
                    create: dg,
                    update: dg,
                  },
                },
              }
            : {}),
        },
      });
      if (packLevels !== undefined) {
        await this.skuPack.syncPackLevels(id, packLevels);
      }
      return this.findSku(id);
    } catch (e) {
      this.rethrowSkuFkError(e);
      throw e;
    }
  }

  convertSkuPackUnit(skuId: string, qty: number, fromUnit: string, toUnit: string) {
    return this.skuPack.convertUnit(skuId, qty, fromUnit, toUnit);
  }

  private async resolvePackagingTypeCode(code?: string | null) {
    const c = code?.trim();
    if (!c) return undefined;
    const row = await this.prisma.dictPackagingType.findUnique({ where: { code: c } });
    if (!row) {
      throw new BadRequestException(`包装类型「${c}」不存在，请从包装类型字典中选择`);
    }
    return c;
  }

  private rethrowSkuFkError(e: unknown) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2003') {
      const field = String(e.meta?.field_name ?? '');
      if (field.includes('packaging_type_code')) {
        throw new BadRequestException('包装类型无效，请从包装类型字典中选择');
      }
      if (field.includes('cargo_type_code')) {
        throw new BadRequestException('货物类型无效，请从货物类型字典中选择');
      }
      throw new BadRequestException('关联主数据无效，请检查下拉选项是否来自系统字典');
    }
  }

  async deleteSku(id: string) {
    await this.findSku(id);
    const invCount = await this.prisma.inventory.count({ where: { skuId: id } });
    if (invCount > 0) {
      throw new BadRequestException('SKU 存在库存记录，无法删除');
    }
    return this.prisma.sku.delete({ where: { id } });
  }

  private async findSku(id: string) {
    const row = await this.prisma.sku.findUnique({
      where: { id },
      include: {
        owner: true,
        cargoType: true,
        packagingType: true,
        dgAttributes: true,
        packLevels: { orderBy: { level: 'asc' } },
      },
    });
    if (!row) throw new NotFoundException(`SKU ${id} not found`);
    this.dataScope.assertOwner(row.ownerId);
    return row;
  }

  // ---------- Dicts ----------
  getSkuMasterOptions() {
    const configPath = join(process.cwd(), '..', 'config', 'sku-master-options.json');
    try {
      const raw = readFileSync(configPath, 'utf-8');
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      throw new NotFoundException(
        'SKU 主数据配置未找到，请检查 config/sku-master-options.json',
      );
    }
  }

  async saveSkuImage(file: Express.Multer.File): Promise<{ fileUrl: string; fileName: string }> {
    const uploadDir = join(process.cwd(), 'uploads', 'sku-images');
    await mkdir(uploadDir, { recursive: true });
    const hash = createHash('md5').update(file.buffer).digest('hex').slice(0, 8);
    const ext = file.mimetype === 'image/png' ? '.png' : '.jpg';
    const stored = `${Date.now()}_${hash}${ext}`;
    await writeFile(join(uploadDir, stored), file.buffer);
    return {
      fileUrl: `/uploads/sku-images/${stored}`,
      fileName: file.originalname,
    };
  }

  // ---------- Unit definitions ----------
  listUnitDefinitions(query?: UnitDefinitionQueryDto) {
    const where: Prisma.UnitDefinitionWhereInput = {};
    if (query?.category) where.category = query.category;
    if (query?.subCategory) where.subCategory = query.subCategory;
    if (query?.unitCode) where.unitCode = { contains: query.unitCode, mode: 'insensitive' };
    if (query?.nameCn) where.nameCn = { contains: query.nameCn, mode: 'insensitive' };
    if (query?.nameEn) where.nameEn = { contains: query.nameEn, mode: 'insensitive' };
    if (query?.remark) where.remark = { contains: query.remark, mode: 'insensitive' };
    if (query?.keyword?.trim()) {
      const kw = query.keyword.trim();
      where.OR = [
        { unitCode: { contains: kw, mode: 'insensitive' } },
        { nameCn: { contains: kw, mode: 'insensitive' } },
        { nameEn: { contains: kw, mode: 'insensitive' } },
        { remark: { contains: kw, mode: 'insensitive' } },
      ];
    }
    return this.prisma.unitDefinition.findMany({
      where,
      orderBy: [{ category: 'asc' }, { subCategory: 'asc' }, { unitCode: 'asc' }],
    });
  }

  getUnitDefinition(id: string) {
    return this.findUnitDefinition(id);
  }

  private async nextUnitDefinitionCode(): Promise<string> {
    const rows = await this.prisma.unitDefinition.findMany({ select: { unitCode: true } });
    let max = 0;
    const re = /^DW(\d{5})$/;
    for (const r of rows) {
      const m = r.unitCode.match(re);
      if (m) max = Math.max(max, parseInt(m[1], 10));
    }
    return `DW${String(max + 1).padStart(5, '0')}`;
  }

  async createUnitDefinition(dto: CreateUnitDefinitionDto) {
    const unitCode = dto.unitCode?.trim() || (await this.nextUnitDefinitionCode());
    const dup = await this.prisma.unitDefinition.findUnique({
      where: {
        category_subCategory_unitCode: {
          category: dto.category,
          subCategory: dto.subCategory,
          unitCode,
        },
      },
    });
    if (dup) {
      throw new BadRequestException(
        `单位编码 ${unitCode} 在 ${dto.category}/${dto.subCategory} 下已存在`,
      );
    }
    const { unitCode: _omit, ...rest } = dto;
    return this.prisma.unitDefinition.create({
      data: {
        ...rest,
        unitCode,
        createdBy: dto.createdBy ?? '系统管理员',
        createdById: dto.createdById ?? 'admin',
        updatedBy: dto.createdBy ?? '系统管理员',
        updatedById: dto.createdById ?? 'admin',
      },
    });
  }

  async updateUnitDefinition(id: string, dto: UpdateUnitDefinitionDto) {
    const existing = await this.findUnitDefinition(id);
    const category = dto.category ?? existing.category;
    const subCategory = dto.subCategory ?? existing.subCategory;
    if (dto.category || dto.subCategory) {
      const dup = await this.prisma.unitDefinition.findFirst({
        where: {
          category,
          subCategory,
          unitCode: existing.unitCode,
          NOT: { id },
        },
      });
      if (dup) {
        throw new BadRequestException(`单位编码 ${existing.unitCode} 已存在`);
      }
    }
    return this.prisma.unitDefinition.update({
      where: { id },
      data: {
        category: dto.category,
        subCategory: dto.subCategory,
        unitSymbol: dto.unitSymbol,
        nameCn: dto.nameCn,
        nameEn: dto.nameEn,
        remark: dto.remark,
        updatedBy: dto.updatedBy ?? '系统管理员',
        updatedById: dto.updatedById ?? 'admin',
      },
    });
  }

  async deleteUnitDefinition(id: string) {
    await this.findUnitDefinition(id);
    return this.prisma.unitDefinition.delete({ where: { id } });
  }

  private async findUnitDefinition(id: string) {
    const row = await this.prisma.unitDefinition.findUnique({ where: { id } });
    if (!row) throw new NotFoundException(`UnitDefinition ${id} not found`);
    return row;
  }

  async listDict(type: string) {
    switch (type) {
      case 'packaging-types':
        return this.prisma.dictPackagingType.findMany({ orderBy: { code: 'asc' } });
      case 'cargo-types':
        return this.prisma.dictCargoType.findMany({ orderBy: { code: 'asc' } });
      case 'goods-status':
        return this.prisma.dictGoodsStatus.findMany({ orderBy: { code: 'asc' } });
      default:
        throw new BadRequestException(
          `Unknown dict type: ${type}. Use packaging-types, cargo-types, or goods-status`,
        );
    }
  }

  // ---------- Master config (frontend localStorage mirror) ----------
  async listMasterConfig(prefix?: string) {
    const rows = await this.prisma.masterConfigEntry.findMany({
      where: prefix ? { key: { startsWith: prefix } } : undefined,
      orderBy: { key: 'asc' },
    });
    const out: Record<string, unknown> = {};
    for (const row of rows) {
      out[row.key] = row.value;
    }
    return out;
  }

  async upsertMasterConfig(key: string, value: unknown) {
    return this.prisma.masterConfigEntry.upsert({
      where: { key },
      create: { key, value: value as Prisma.InputJsonValue },
      update: { value: value as Prisma.InputJsonValue },
    });
  }

  async bulkUpsertMasterConfig(entries: Record<string, unknown>) {
    const keys = Object.keys(entries);
    if (!keys.length) return { count: 0 };
    await this.prisma.$transaction(
      keys.map((key) =>
        this.prisma.masterConfigEntry.upsert({
          where: { key },
          create: { key, value: entries[key] as Prisma.InputJsonValue },
          update: { value: entries[key] as Prisma.InputJsonValue },
        }),
      ),
    );
    return { count: keys.length };
  }
}
