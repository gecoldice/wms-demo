import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import {
  ClaimOutboundDto,
  ConfirmShipDto,
  CreateOutboundOrderDto,
  HandleOutboundExceptionDto,
  OutboundOrderQueryDto,
  PickOutboundDto,
  PublishOutboundOrderDto,
  ScanPickDto,
  VerifyOutboundDto,
} from './dto/outbound.dto';
import { OutboundService } from './outbound.service';

@Controller()
export class OutboundController {
  constructor(private readonly outboundService: OutboundService) {}

  @Get('outbound-orders')
  list(
    @Query('ownerId') ownerId?: string,
    @Query('status') status?: string,
  ) {
    return this.outboundService.listOrders(ownerId, status);
  }

  @Get('outbound-orders/query')
  query(@Query() query: OutboundOrderQueryDto) {
    return this.outboundService.queryOrders(query);
  }

  @Get('outbound-orders/:id')
  get(@Param('id') id: string) {
    return this.outboundService.getOrder(id);
  }

  @Post('outbound-orders')
  create(@Body() body: CreateOutboundOrderDto) {
    return this.outboundService.createOrder(body);
  }

  @Post('outbound-orders/:id/submit')
  submit(@Param('id') id: string) {
    return this.outboundService.submitOrder(id);
  }

  @Post('outbound-orders/:id/publish')
  publish(@Param('id') id: string, @Body() body: PublishOutboundOrderDto) {
    return this.outboundService.publishOrder(id, body);
  }

  @Post('outbound-orders/:id/cancel')
  cancel(@Param('id') id: string) {
    return this.outboundService.cancelOrder(id);
  }

  @Post('outbound-orders/:id/allocate')
  allocate(@Param('id') id: string) {
    return this.outboundService.allocate(id);
  }

  @Get('outbound-orders/:id/pick-list')
  printPickList(@Param('id') id: string) {
    return this.outboundService.printPickList(id);
  }

  @Post('outbound-orders/:id/claim')
  claim(@Param('id') id: string, @Body() body: ClaimOutboundDto) {
    return this.outboundService.claim(id, body.operatorId);
  }

  /** PDA 认领作业任务：与本地 work-tasks claim 对齐（id 为拣货任务或出库单） */
  @Post('work-tasks/:id/claim')
  @HttpCode(201)
  claimWorkTask(@Param('id') id: string, @Body() body: ClaimOutboundDto) {
    return this.outboundService.claimWorkTask(id, body.operatorId);
  }

  @Post('outbound-orders/:id/pick')
  pick(@Param('id') id: string, @Body() body: PickOutboundDto) {
    return this.outboundService.pick(id, body);
  }

  @Post('outbound-orders/:id/scan-pick')
  scanPick(@Param('id') id: string, @Body() body: ScanPickDto) {
    return this.outboundService.scanPick(id, body);
  }

  @Post('outbound-orders/:id/verify')
  verify(@Param('id') id: string, @Body() body: VerifyOutboundDto) {
    return this.outboundService.verify(id, body);
  }

  @Post('outbound-orders/:id/confirm-ship')
  confirmShip(@Param('id') id: string, @Body() body: ConfirmShipDto) {
    return this.outboundService.confirmShip(id, body);
  }

  @Get('outbound-exceptions')
  listExceptions(
    @Query('ownerId') ownerId?: string,
    @Query('handleStatus') handleStatus?: string,
  ) {
    return this.outboundService.listExceptions(ownerId, handleStatus);
  }

  @Post('outbound-exceptions/:id/handle')
  handleException(
    @Param('id') id: string,
    @Body() body: HandleOutboundExceptionDto,
  ) {
    return this.outboundService.handleException(id, body);
  }
}
