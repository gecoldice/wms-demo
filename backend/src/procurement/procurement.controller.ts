import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ProcurementService } from './procurement.service';
import {
  ApproveLineDto,
  CheckStockDto,
  CreateMaterialCategoryDto,
  CreateMaterialDto,
  CreateMaterialReceiptDto,
  CreateOrderMaterialLineDto,
  CreatePurchaseRequestDto,
  FulfillLinesDto,
  RejectLineDto,
  SubmitApprovalDto,
  UpdateMaterialCategoryDto,
  UpdateMaterialDto,
} from './dto/procurement.dto';

@Controller()
export class ProcurementController {
  constructor(private readonly procurement: ProcurementService) {}

  @Post('material-categories/seed')
  async seedCategories() {
    return { data: await this.procurement.seedPresetCategories() };
  }

  @Get('material-categories')
  async listCategories(@Query('tree') tree?: string) {
    return { data: await this.procurement.listCategories(tree === '1') };
  }

  @Post('material-categories')
  async createCategory(@Body() dto: CreateMaterialCategoryDto) {
    return { data: await this.procurement.createCategory(dto) };
  }

  @Put('material-categories/:id')
  async updateCategory(@Param('id') id: string, @Body() dto: UpdateMaterialCategoryDto) {
    return { data: await this.procurement.updateCategory(id, dto) };
  }

  @Delete('material-categories/:id')
  async deleteCategory(@Param('id') id: string) {
    return { data: await this.procurement.deleteCategory(id) };
  }

  @Get('materials/low-stock')
  async listLowStock() {
    return { data: await this.procurement.listLowStock() };
  }

  @Get('materials')
  async listMaterials(
    @Query('keyword') keyword?: string,
    @Query('categoryId') categoryId?: string,
    @Query('stockPolicy') stockPolicy?: string,
  ) {
    return { data: await this.procurement.listMaterials({ keyword, categoryId, stockPolicy }) };
  }

  @Get('materials/:id')
  async getMaterial(@Param('id') id: string) {
    return { data: await this.procurement.getMaterial(id) };
  }

  @Post('materials')
  async createMaterial(@Body() dto: CreateMaterialDto) {
    return { data: await this.procurement.createMaterial(dto) };
  }

  @Put('materials/:id')
  async updateMaterial(@Param('id') id: string, @Body() dto: UpdateMaterialDto) {
    return { data: await this.procurement.updateMaterial(id, dto) };
  }

  @Get('material-inventory')
  async listInventory(
    @Query('materialId') materialId?: string,
    @Query('warehouseId') warehouseId?: string,
  ) {
    return { data: await this.procurement.listInventory({ materialId, warehouseId }) };
  }

  @Get('material-receipts')
  async listReceipts() {
    return { data: await this.procurement.listReceipts() };
  }

  @Post('material-receipts')
  async createReceipt(@Body() dto: CreateMaterialReceiptDto) {
    return { data: await this.procurement.createReceipt(dto) };
  }

  @Put('material-receipts/:id/receive')
  async receiveReceipt(@Param('id') id: string) {
    return { data: await this.procurement.receiveReceipt(id) };
  }

  @Get('inbound-orders/:id/material-lines')
  async listInboundMaterialLines(@Param('id') id: string) {
    return { data: await this.procurement.listOrderMaterialLines('INBOUND_ORDER', id) };
  }

  @Post('inbound-orders/:id/material-lines')
  async addInboundMaterialLine(@Param('id') id: string, @Body() dto: CreateOrderMaterialLineDto) {
    return { data: await this.procurement.addOrderMaterialLine('INBOUND_ORDER', id, dto) };
  }

  @Get('outbound-orders/:id/material-lines')
  async listOutboundMaterialLines(@Param('id') id: string) {
    return { data: await this.procurement.listOrderMaterialLines('OUTBOUND_ORDER', id) };
  }

  @Post('outbound-orders/:id/material-lines')
  async addOutboundMaterialLine(@Param('id') id: string, @Body() dto: CreateOrderMaterialLineDto) {
    return { data: await this.procurement.addOrderMaterialLine('OUTBOUND_ORDER', id, dto) };
  }

  @Delete('order-material-lines/:id')
  async deleteOrderMaterialLine(@Param('id') id: string) {
    return { data: await this.procurement.deleteOrderMaterialLine(id) };
  }

  @Post('order-material-lines/check-stock')
  async checkStock(@Body() dto: CheckStockDto) {
    return { data: await this.procurement.checkStock(dto.lineIds) };
  }

  @Post('order-material-lines/submit-approval')
  async submitApproval(@Body() dto: SubmitApprovalDto) {
    return { data: await this.procurement.submitApproval(dto.refType, dto.refId, dto.lineIds) };
  }

  @Post('order-material-lines/:id/approve')
  async approveLine(@Param('id') id: string, @Body() dto: ApproveLineDto) {
    return { data: await this.procurement.approveLine(id, dto.comment) };
  }

  @Post('order-material-lines/:id/reject')
  async rejectLine(@Param('id') id: string, @Body() dto: RejectLineDto) {
    return { data: await this.procurement.rejectLine(id, dto.comment) };
  }

  @Post('order-material-lines/fulfill')
  async fulfillLines(@Body() dto: FulfillLinesDto) {
    return { data: await this.procurement.fulfillLines(dto.lineIds) };
  }

  @Get('material-approvals/pending')
  async listPendingApprovals() {
    return { data: await this.procurement.listPendingApprovals() };
  }

  @Get('material-purchase-requests')
  async listPurchaseRequests(@Query('status') status?: string) {
    return { data: await this.procurement.listPurchaseRequests(status) };
  }

  @Post('material-purchase-requests')
  async createPurchaseRequest(@Body() dto: CreatePurchaseRequestDto) {
    return { data: await this.procurement.createPurchaseRequest(dto) };
  }

  @Post('material-purchase-requests/:id/send-email')
  async sendPurchaseRequestEmail(@Param('id') id: string) {
    return { data: await this.procurement.sendPurchaseRequestEmail(id) };
  }
}
