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
import { InboundService } from './inbound.service';

@Controller()
export class InboundController {
  constructor(private readonly inboundService: InboundService) {}

  @Get('inbound-asn')
  listAsn(@Query('ownerId') ownerId?: string) {
    return this.inboundService.listAsn(ownerId);
  }

  @Post('inbound-asn')
  createAsn(@Body() body: CreateInboundAsnDto) {
    return this.inboundService.createAsn(body);
  }

  @Get('inbound-orders')
  listOrders(
    @Query('ownerId') ownerId?: string,
    @Query('status') status?: string,
  ) {
    return this.inboundService.listOrders(ownerId, status);
  }

  @Get('inbound-orders/query')
  queryOrders(@Query() query: InboundOrderQueryDto) {
    return this.inboundService.queryOrders(query);
  }

  @Get('inbound-orders/:id')
  getOrder(@Param('id') id: string) {
    return this.inboundService.getOrder(id);
  }

  @Post('inbound-orders')
  createOrder(@Body() body: CreateInboundOrderDto) {
    return this.inboundService.createOrder(body);
  }

  @Put('inbound-orders/:id')
  updateOrder(@Param('id') id: string, @Body() body: UpdateInboundOrderDto) {
    return this.inboundService.updateOrder(id, body);
  }

  @Delete('inbound-orders/:id')
  deleteOrder(@Param('id') id: string) {
    return this.inboundService.deleteOrder(id);
  }

  @Post('inbound-orders/:id/submit')
  submit(@Param('id') id: string) {
    return this.inboundService.submitOrder(id);
  }

  @Post('inbound-orders/:id/publish')
  publish(@Param('id') id: string, @Body() body: PublishOrderDto) {
    return this.inboundService.publishOrder(id, body);
  }

  @Post('inbound-orders/:id/cancel')
  cancel(@Param('id') id: string) {
    return this.inboundService.cancelOrder(id);
  }

  @Post('inbound-orders/:id/revert-draft')
  revertToDraft(@Param('id') id: string) {
    return this.inboundService.revertToDraft(id);
  }

  @Post('inbound-orders/:id/start-receive')
  startReceive(@Param('id') id: string, @Body() body: StartReceiveDto) {
    return this.inboundService.startReceive(id, body);
  }

  @Post('inbound-orders/:id/receive')
  receive(@Param('id') id: string, @Body() body: ReceiveInboundDto) {
    return this.inboundService.receive(id, body);
  }

  @Post('inbound-orders/:id/putaway-tasks')
  createPutawayTasks(
    @Param('id') id: string,
    @Body() body: CreatePutawayTasksDto,
  ) {
    return this.inboundService.createPutawayTasks(id, body);
  }

  @Get('putaway-tasks')
  listPutawayTasks(
    @Query('status') status?: string,
    @Query('inboundOrderId') inboundOrderId?: string,
  ) {
    return this.inboundService.listPutawayTasks({ status, inboundOrderId });
  }

  @Post('putaway-tasks/:id/confirm')
  confirmPutaway(@Param('id') id: string, @Body() body: ConfirmPutawayDto) {
    return this.inboundService.confirmPutaway(id, body);
  }

  @Get('inbound-exceptions')
  listExceptions(
    @Query('ownerId') ownerId?: string,
    @Query('handleStatus') handleStatus?: string,
  ) {
    return this.inboundService.listExceptions(ownerId, handleStatus);
  }

  @Post('inbound-exceptions')
  createException(@Body() body: CreateExceptionDto) {
    return this.inboundService.createException(body);
  }

  @Post('inbound-exceptions/:id/handle')
  handleException(@Param('id') id: string, @Body() body: HandleExceptionDto) {
    return this.inboundService.handleException(id, body);
  }

  @Get('inbound-orders/:id/iqc')
  listIqc(@Param('id') id: string) {
    return this.inboundService.listIqc(id);
  }

  @Post('inbound-orders/:id/iqc')
  submitIqc(@Param('id') id: string, @Body() body: SubmitIqcDto) {
    return this.inboundService.submitIqc(id, body);
  }

  @Post('inbound-orders/:id/pallet-labels')
  printPalletLabel(@Param('id') id: string, @Body() body: PrintPalletLabelDto) {
    return this.inboundService.printPalletLabel(id, body);
  }

  @Post('inbound-orders/:id/scan-receive')
  scanReceive(@Param('id') id: string, @Body() body: ScanReceiveDto) {
    return this.inboundService.scanReceive(id, body);
  }

  @Get('inbound-orders/:id/resolve-barcode')
  resolveBarcode(@Param('id') id: string, @Query('barcode') barcode: string) {
    return this.inboundService.resolveScanBarcode(id, barcode);
  }
}
