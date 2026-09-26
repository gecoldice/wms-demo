import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  UploadedFile,
  UseInterceptors,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { MasterService } from './master.service';
import {
  CreateCompartmentDto,
  CreateLocationDto,
  CreateRegionDto,
  CreateWarehouseDto,
  CreateZoneDto,
  BulkCreateLocationsDto,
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
import { CreateSkuDto, UpdateSkuDto } from './dto/sku.dto';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import {
  CreateUnitDefinitionDto,
  UpdateUnitDefinitionDto,
} from './dto/unit-definition.dto';
import {
  BulkUpsertMasterConfigDto,
  UpsertMasterConfigDto,
} from './dto/master-config.dto';

@Controller()
export class MasterController {
  constructor(private readonly master: MasterService) {}

  @Get('regions')
  async listRegions() {
    return { data: await this.master.listRegions() };
  }

  @Get('regions/:id')
  async getRegion(@Param('id') id: string) {
    return { data: await this.master.getRegion(id) };
  }

  @Post('regions')
  async createRegion(@Body() dto: CreateRegionDto) {
    return { data: await this.master.createRegion(dto) };
  }

  @Put('regions/:id')
  async updateRegion(@Param('id') id: string, @Body() dto: UpdateRegionDto) {
    return { data: await this.master.updateRegion(id, dto) };
  }

  @Delete('regions/:id')
  async deleteRegion(@Param('id') id: string) {
    return { data: await this.master.deleteRegion(id) };
  }

  @Get('warehouses')
  async listWarehouses(@Query('regionId') regionId?: string) {
    return { data: await this.master.listWarehouses(regionId) };
  }

  @Get('warehouses/:id')
  async getWarehouse(@Param('id') id: string) {
    return { data: await this.master.getWarehouse(id) };
  }

  @Post('warehouses')
  async createWarehouse(@Body() dto: CreateWarehouseDto) {
    return { data: await this.master.createWarehouse(dto) };
  }

  @Put('warehouses/:id')
  async updateWarehouse(@Param('id') id: string, @Body() dto: UpdateWarehouseDto) {
    return { data: await this.master.updateWarehouse(id, dto) };
  }

  @Delete('warehouses/:id')
  async deleteWarehouse(@Param('id') id: string) {
    return { data: await this.master.deleteWarehouse(id) };
  }

  @Get('compartments')
  async listCompartments(@Query('warehouseId') warehouseId?: string) {
    return { data: await this.master.listCompartments(warehouseId) };
  }

  @Get('compartments/:id')
  async getCompartment(@Param('id') id: string) {
    return { data: await this.master.getCompartment(id) };
  }

  @Post('compartments')
  async createCompartment(@Body() dto: CreateCompartmentDto) {
    return { data: await this.master.createCompartment(dto) };
  }

  @Put('compartments/:id')
  async updateCompartment(@Param('id') id: string, @Body() dto: UpdateCompartmentDto) {
    return { data: await this.master.updateCompartment(id, dto) };
  }

  @Delete('compartments/:id')
  async deleteCompartment(@Param('id') id: string) {
    return { data: await this.master.deleteCompartment(id) };
  }

  @Get('zones')
  async listZones(@Query('compartmentId') compartmentId?: string) {
    return { data: await this.master.listZones(compartmentId) };
  }

  @Get('zones/:id')
  async getZone(@Param('id') id: string) {
    return { data: await this.master.getZone(id) };
  }

  @Post('zones')
  async createZone(@Body() dto: CreateZoneDto) {
    return { data: await this.master.createZone(dto) };
  }

  @Put('zones/:id')
  async updateZone(@Param('id') id: string, @Body() dto: UpdateZoneDto) {
    return { data: await this.master.updateZone(id, dto) };
  }

  @Delete('zones/:id')
  async deleteZone(@Param('id') id: string) {
    return { data: await this.master.deleteZone(id) };
  }

  @Get('locations')
  async listLocations(
    @Query('zoneId') zoneId?: string,
    @Query('compartmentId') compartmentId?: string,
  ) {
    return { data: await this.master.listLocations({ zoneId, compartmentId }) };
  }

  @Get('locations/occupied-ids')
  async listOccupiedLocationIds() {
    return { data: await this.master.listOccupiedLocationIds() };
  }

  @Post('locations/bulk')
  async bulkCreateLocations(@Body() dto: BulkCreateLocationsDto) {
    return { data: await this.master.bulkCreateLocations(dto) };
  }

  @Get('locations/:id')
  async getLocation(@Param('id') id: string) {
    return { data: await this.master.getLocation(id) };
  }

  @Post('locations')
  async createLocation(@Body() dto: CreateLocationDto) {
    return { data: await this.master.createLocation(dto) };
  }

  @Put('locations/:id')
  async updateLocation(@Param('id') id: string, @Body() dto: UpdateLocationDto) {
    return { data: await this.master.updateLocation(id, dto) };
  }

  @Delete('locations/:id')
  async deleteLocation(@Param('id') id: string) {
    return { data: await this.master.deleteLocation(id) };
  }

  @Get('org/tree')
  async getOrgTree(
    @Query('regionId') regionId?: string,
    @Query('warehouseId') warehouseId?: string,
  ) {
    return { data: await this.master.getOrgTree(regionId, warehouseId) };
  }

  @Get('owners')
  async listOwners() {
    return { data: await this.master.listOwners() };
  }

  @Get('owners/:id')
  async getOwner(@Param('id') id: string) {
    return { data: await this.master.getOwner(id) };
  }

  @Post('owners')
  async createOwner(@Body() dto: CreateOwnerDto) {
    return { data: await this.master.createOwner(dto) };
  }

  @Put('owners/:id')
  async updateOwner(@Param('id') id: string, @Body() dto: UpdateOwnerDto) {
    return { data: await this.master.updateOwner(id, dto) };
  }

  @Delete('owners/:id')
  async deleteOwner(@Param('id') id: string) {
    return { data: await this.master.deleteOwner(id) };
  }

  @Get('suppliers/company-lookup')
  async lookupSupplierCompany(@Query('name') name: string) {
    return { data: await this.master.lookupCompany(name) };
  }

  @Get('suppliers')
  async listSuppliers(
    @Query('ownerId') ownerId?: string,
    @Query('keyword') keyword?: string,
  ) {
    return { data: await this.master.listSuppliers(ownerId, keyword) };
  }

  @Get('suppliers/:id')
  async getSupplier(@Param('id') id: string) {
    return { data: await this.master.getSupplier(id) };
  }

  @Post('suppliers')
  async createSupplier(@Body() dto: CreateSupplierDto | CreateSupplierProfileDto) {
    if ('supplierStatus' in dto || 'contactInfo' in dto || !('ownerId' in dto && dto.ownerId)) {
      return { data: await this.master.createSupplierProfile(dto as CreateSupplierProfileDto) };
    }
    return { data: await this.master.createSupplier(dto as CreateSupplierDto) };
  }

  @Put('suppliers/:id')
  async updateSupplier(
    @Param('id') id: string,
    @Body() dto: UpdateSupplierDto | UpdateSupplierProfileDto,
  ) {
    if ('supplierStatus' in dto || 'contactInfo' in dto || 'procurementRules' in dto) {
      return { data: await this.master.updateSupplierProfile(id, dto as UpdateSupplierProfileDto) };
    }
    return { data: await this.master.updateSupplier(id, dto as UpdateSupplierDto) };
  }

  @Delete('suppliers/:id')
  async deleteSupplier(@Param('id') id: string) {
    return { data: await this.master.deleteSupplier(id) };
  }

  @Get('customers/company-lookup')
  async lookupCompany(@Query('name') name: string) {
    return { data: await this.master.lookupCompany(name) };
  }

  @Get('customers')
  async listCustomers(
    @Query('ownerId') ownerId?: string,
    @Query('keyword') keyword?: string,
  ) {
    return { data: await this.master.listCustomers(ownerId, keyword) };
  }

  @Get('customers/:id')
  async getCustomer(@Param('id') id: string) {
    return { data: await this.master.getCustomer(id) };
  }

  @Post('customers')
  async createCustomer(@Body() dto: CreateCustomerProfileDto) {
    return { data: await this.master.createCustomerProfile(dto) };
  }

  @Put('customers/:id')
  async updateCustomer(@Param('id') id: string, @Body() dto: UpdateCustomerProfileDto) {
    return { data: await this.master.updateCustomerProfile(id, dto) };
  }

  @Delete('customers/:id')
  async deleteCustomer(@Param('id') id: string) {
    return { data: await this.master.deleteCustomer(id) };
  }

  @Get('skus')
  @RequirePermissions('master.sku.view')
  async listSkus(
    @Query('ownerId') ownerId?: string,
    @Query('materialNo') materialNo?: string,
    @Query('companyMaterialNo') companyMaterialNo?: string,
    @Query('nameCn') nameCn?: string,
    @Query('nameEn') nameEn?: string,
    @Query('mnemonicCode') mnemonicCode?: string,
    @Query('cargoCategory') cargoCategory?: string,
    @Query('skuStatus') skuStatus?: string,
    @Query('brand') brand?: string,
    @Query('goodsStatus') goodsStatus?: string,
    @Query('keyword') keyword?: string,
    @Query('customerId') customerId?: string,
  ) {
    return {
      data: await this.master.listSkus({
        ownerId,
        materialNo,
        companyMaterialNo,
        nameCn,
        nameEn,
        mnemonicCode,
        cargoCategory,
        skuStatus,
        brand,
        goodsStatus,
        keyword,
        customerId,
      }),
    };
  }

  @Get('skus/:id')
  @RequirePermissions('master.sku.view')
  async getSku(@Param('id') id: string) {
    return { data: await this.master.getSku(id) };
  }

  @Post('skus')
  @RequirePermissions('master.sku.edit')
  async createSku(@Body() dto: CreateSkuDto) {
    return { data: await this.master.createSku(dto) };
  }

  @Put('skus/:id')
  @RequirePermissions('master.sku.edit')
  async updateSku(@Param('id') id: string, @Body() dto: UpdateSkuDto) {
    return { data: await this.master.updateSku(id, dto) };
  }

  @Delete('skus/:id')
  async deleteSku(@Param('id') id: string) {
    return { data: await this.master.deleteSku(id) };
  }

  @Get('skus/:id/pack-convert')
  async convertSkuPack(
    @Param('id') id: string,
    @Query('qty') qty: string,
    @Query('from') from: string,
    @Query('to') to: string,
  ) {
    return {
      data: await this.master.convertSkuPackUnit(id, Number(qty), from, to),
    };
  }

  @Post('skus/upload-image')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 256 * 1024 },
      fileFilter: (_req, file, cb) => {
        if (!file.mimetype.startsWith('image/')) {
          cb(new BadRequestException('仅支持图片文件') as unknown as Error, false);
          return;
        }
        cb(null, true);
      },
    }),
  )
  async uploadSkuImage(@UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('请上传图片');
    return { data: await this.master.saveSkuImage(file) };
  }

  @Get('unit-definitions')
  async listUnitDefinitions(
    @Query('category') category?: string,
    @Query('subCategory') subCategory?: string,
    @Query('unitCode') unitCode?: string,
    @Query('nameCn') nameCn?: string,
    @Query('nameEn') nameEn?: string,
    @Query('remark') remark?: string,
    @Query('keyword') keyword?: string,
  ) {
    return {
      data: await this.master.listUnitDefinitions({
        category,
        subCategory,
        unitCode,
        nameCn,
        nameEn,
        remark,
        keyword,
      }),
    };
  }

  @Get('unit-definitions/:id')
  async getUnitDefinition(@Param('id') id: string) {
    return { data: await this.master.getUnitDefinition(id) };
  }

  @Post('unit-definitions')
  async createUnitDefinition(@Body() dto: CreateUnitDefinitionDto) {
    return { data: await this.master.createUnitDefinition(dto) };
  }

  @Put('unit-definitions/:id')
  async updateUnitDefinition(@Param('id') id: string, @Body() dto: UpdateUnitDefinitionDto) {
    return { data: await this.master.updateUnitDefinition(id, dto) };
  }

  @Delete('unit-definitions/:id')
  async deleteUnitDefinition(@Param('id') id: string) {
    return { data: await this.master.deleteUnitDefinition(id) };
  }

  @Get('config/sku-master-options')
  getSkuMasterOptions() {
    return { data: this.master.getSkuMasterOptions() };
  }

  @Get('master-config')
  async listMasterConfig(@Query('prefix') prefix?: string) {
    return { data: await this.master.listMasterConfig(prefix) };
  }

  @Put('master-config/bulk')
  async bulkUpsertMasterConfig(@Body() dto: BulkUpsertMasterConfigDto) {
    return { data: await this.master.bulkUpsertMasterConfig(dto.entries) };
  }

  @Put('master-config/:key')
  async upsertMasterConfig(@Param('key') key: string, @Body() dto: UpsertMasterConfigDto) {
    return { data: await this.master.upsertMasterConfig(key, dto.value) };
  }

  @Get('dicts/:type')
  async listDicts(@Param('type') type: string) {
    return { data: await this.master.listDict(type) };
  }
}
