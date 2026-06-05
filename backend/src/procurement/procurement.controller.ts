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
  seedCategories() {
    return { data: this.procurement.seedPresetCategories() };
  }

  @Get('material-categories')
  listCategories(@Query('tree') tree?: string) {
    return { data: this.procurement.listCategories(tree === '1') };
  }

  @Post('material-categories')
  createCategory(@Body() dto: CreateMaterialCategoryDto) {
    return { data: this.procurement.createCategory(dto) };
  }

  @Put('material-categories/:id')
  updateCategory(@Param('id') id: string, @Body() dto: UpdateMaterialCategoryDto) {
    return { data: this.procurement.updateCategory(id, dto) };
  }

  @Delete('material-categories/:id')
  deleteCategory(@Param('id') id: string) {
    return { data: this.procurement.deleteCategory(id) };
  }

  @Get('materials/low-stock')
  listLowStock() {
    return { data: this.procurement.listLowStock() };
  }

  @Get('materials')
  listMaterials(
    @Query('keyword') keyword?: string,
    @Query('categoryId') categoryId?: string,
    @Query('stockPolicy') stockPolicy?: string,
  ) {
    return { data: this.procurement.listMaterials({ keyword, categoryId, stockPolicy }) };
  }

  @Get('materials/:id')
  getMaterial(@Param('id') id: string) {
    return { data: this.procurement.getMaterial(id) };
  }

  @Post('materials')
  createMaterial(@Body() dto: CreateMaterialDto) {
    return { data: this.procurement.createMaterial(dto) };
  }

  @Put('materials/:id')
  updateMaterial(@Param('id') id: string, @Body() dto: UpdateMaterialDto) {
    return { data: this.procurement.updateMaterial(id, dto) };
  }

  @Get('material-inventory')
  listInventory(
    @Query('materialId') materialId?: string,
    @Query('warehouseId') warehouseId?: string,
  ) {
    return { data: this.procurement.listInventory({ materialId, warehouseId }) };
  }

  @Get('material-receipts')
  listReceipts() {
    return { data: this.procurement.listReceipts() };
  }

  @Post('material-receipts')
  createReceipt(@Body() dto: CreateMaterialReceiptDto) {
    return { data: this.procurement.createReceipt(dto) };
  }

  @Put('material-receipts/:id/receive')
  receiveReceipt(@Param('id') id: string) {
    return { data: this.procurement.receiveReceipt(id) };
  }

  @Get('inbound-orders/:id/material-lines')
  listInboundMaterialLines(@Param('id') id: string) {
    return { data: this.procurement.listOrderMaterialLines('INBOUND_ORDER', id) };
  }

  @Post('inbound-orders/:id/material-lines')
  addInboundMaterialLine(@Param('id') id: string, @Body() dto: CreateOrderMaterialLineDto) {
    return { data: this.procurement.addOrderMaterialLine('INBOUND_ORDER', id, dto) };
  }

  @Get('outbound-orders/:id/material-lines')
  listOutboundMaterialLines(@Param('id') id: string) {
    return { data: this.procurement.listOrderMaterialLines('OUTBOUND_ORDER', id) };
  }

  @Post('outbound-orders/:id/material-lines')
  addOutboundMaterialLine(@Param('id') id: string, @Body() dto: CreateOrderMaterialLineDto) {
    return { data: this.procurement.addOrderMaterialLine('OUTBOUND_ORDER', id, dto) };
  }

  @Delete('order-material-lines/:id')
  deleteOrderMaterialLine(@Param('id') id: string) {
    return { data: this.procurement.deleteOrderMaterialLine(id) };
  }

  @Post('order-material-lines/check-stock')
  checkStock(@Body() dto: CheckStockDto) {
    return { data: this.procurement.checkStock(dto.lineIds) };
  }

  @Post('order-material-lines/submit-approval')
  submitApproval(@Body() dto: SubmitApprovalDto) {
    return { data: this.procurement.submitApproval(dto.refType, dto.refId, dto.lineIds) };
  }

  @Post('order-material-lines/:id/approve')
  approveLine(@Param('id') id: string, @Body() dto: ApproveLineDto) {
    return { data: this.procurement.approveLine(id, dto.comment) };
  }

  @Post('order-material-lines/:id/reject')
  rejectLine(@Param('id') id: string, @Body() dto: RejectLineDto) {
    return { data: this.procurement.rejectLine(id, dto.comment) };
  }

  @Post('order-material-lines/fulfill')
  fulfillLines(@Body() dto: FulfillLinesDto) {
    return { data: this.procurement.fulfillLines(dto.lineIds) };
  }

  @Get('material-approvals/pending')
  listPendingApprovals() {
    return { data: this.procurement.listPendingApprovals() };
  }

  @Get('material-purchase-requests')
  listPurchaseRequests(@Query('status') status?: string) {
    return { data: this.procurement.listPurchaseRequests(status) };
  }

  @Post('material-purchase-requests')
  createPurchaseRequest(@Body() dto: CreatePurchaseRequestDto) {
    return { data: this.procurement.createPurchaseRequest(dto) };
  }

  @Post('material-purchase-requests/:id/send-email')
  sendPurchaseRequestEmail(@Param('id') id: string) {
    return { data: this.procurement.sendPurchaseRequestEmail(id) };
  }
}
