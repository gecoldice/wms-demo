import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import {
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
  @RequirePermissions('outbound.order.view')
  list(
    @Query('ownerId') ownerId?: string,
    @Query('status') status?: string,
  ) {
    return this.outboundService.listOrders(ownerId, status);
  }

  @Get('outbound-orders/query')
  @RequirePermissions('outbound.order.view')
  query(@Query() query: OutboundOrderQueryDto) {
    return this.outboundService.queryOrders(query);
  }

  @Get('outbound-orders/:id')
  @RequirePermissions('outbound.order.view')
  get(@Param('id') id: string) {
    return this.outboundService.getOrder(id);
  }

  @Post('outbound-orders')
  @RequirePermissions('outbound.order.create')
  create(@Body() body: CreateOutboundOrderDto) {
    return this.outboundService.createOrder(body);
  }

  @Post('outbound-orders/:id/submit')
  @RequirePermissions('outbound.order.create')
  submit(@Param('id') id: string) {
    return this.outboundService.submitOrder(id);
  }

  @Post('outbound-orders/:id/publish')
  @RequirePermissions('outbound.order.create')
  publish(@Param('id') id: string, @Body() body: PublishOutboundOrderDto) {
    return this.outboundService.publishOrder(id, body);
  }

  @Post('outbound-orders/:id/cancel')
  @RequirePermissions('outbound.order.view')
  cancel(@Param('id') id: string) {
    return this.outboundService.cancelOrder(id);
  }

  @Post('outbound-orders/:id/allocate')
  @RequirePermissions('outbound.allocate.execute')
  allocate(@Param('id') id: string) {
    return this.outboundService.allocate(id);
  }

  @Get('outbound-orders/:id/pick-list')
  @RequirePermissions('outbound.order.view')
  printPickList(@Param('id') id: string) {
    return this.outboundService.printPickList(id);
  }

  @Post('outbound-orders/:id/pick')
  @RequirePermissions('outbound.pick.execute')
  pick(@Param('id') id: string, @Body() body: PickOutboundDto) {
    return this.outboundService.pick(id, body);
  }

  @Post('outbound-orders/:id/scan-pick')
  @RequirePermissions('outbound.pick.execute')
  scanPick(@Param('id') id: string, @Body() body: ScanPickDto) {
    return this.outboundService.scanPick(id, body);
  }

  @Post('outbound-orders/:id/verify')
  @RequirePermissions('outbound.verify.execute')
  verify(@Param('id') id: string, @Body() body: VerifyOutboundDto) {
    return this.outboundService.verify(id, body);
  }

  @Post('outbound-orders/:id/confirm-ship')
  @RequirePermissions('outbound.ship.confirm')
  confirmShip(@Param('id') id: string, @Body() body: ConfirmShipDto) {
    return this.outboundService.confirmShip(id, body);
  }

  @Get('outbound-exceptions')
  @RequirePermissions('outbound.order.view')
  listExceptions(
    @Query('ownerId') ownerId?: string,
    @Query('handleStatus') handleStatus?: string,
  ) {
    return this.outboundService.listExceptions(ownerId, handleStatus);
  }

  @Post('outbound-exceptions/:id/handle')
  @RequirePermissions('outbound.order.view')
  handleException(
    @Param('id') id: string,
    @Body() body: HandleOutboundExceptionDto,
  ) {
    return this.outboundService.handleException(id, body);
  }
}
