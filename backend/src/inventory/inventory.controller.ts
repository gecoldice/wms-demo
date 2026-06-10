import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { InventoryAdjustDto } from './dto/inventory-adjust.dto';
import { TitleTransferDto } from './dto/title-transfer.dto';
import {
  InventoryQueryDto,
  InventoryTransactionsQueryDto,
} from './dto/inventory-query.dto';
import { InventoryServiceImpl } from './inventory.service';

@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryServiceImpl) {}

  @Get('query')
  query(@Query() query: InventoryQueryDto) {
    return this.inventoryService.query(query);
  }

  @Post('adjust')
  adjust(@Body() body: InventoryAdjustDto) {
    return this.inventoryService.adjustFromDto(body);
  }

  @Get('transactions')
  transactions(@Query() query: InventoryTransactionsQueryDto) {
    return this.inventoryService.listTransactions(query);
  }

  @Get('title-transfers')
  listTitleTransfers(@Query('ownerId') ownerId?: string) {
    return this.inventoryService.listTitleTransfers(ownerId);
  }

  @Post('title-transfer')
  transferTitle(@Body() body: TitleTransferDto) {
    return this.inventoryService.transferTitle(body);
  }
}
