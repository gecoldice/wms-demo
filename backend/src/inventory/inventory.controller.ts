import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { RequirePermissions } from '../auth/require-permissions.decorator';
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
  @RequirePermissions('inventory.view')
  query(@Query() query: InventoryQueryDto) {
    return this.inventoryService.query(query);
  }

  @Post('adjust')
  @RequirePermissions('inventory.adjust')
  adjust(@Body() body: InventoryAdjustDto) {
    return this.inventoryService.adjustFromDto(body);
  }

  @Get('transactions')
  @RequirePermissions('inventory.view')
  transactions(@Query() query: InventoryTransactionsQueryDto) {
    return this.inventoryService.listTransactions(query);
  }

  @Get('title-transfers')
  @RequirePermissions('inventory.view')
  listTitleTransfers(@Query('ownerId') ownerId?: string) {
    return this.inventoryService.listTitleTransfers(ownerId);
  }

  @Post('title-transfer')
  @RequirePermissions('inventory.adjust')
  transferTitle(@Body() body: TitleTransferDto) {
    return this.inventoryService.transferTitle(body);
  }

  @Post('freeze')
  @RequirePermissions('inventory.freeze')
  freeze(
    @Body()
    body: {
      ownerId: string;
      inventoryId: string;
      remark?: string;
      idempotencyKey?: string;
    },
  ) {
    return this.inventoryService.freezeInventory(body);
  }

  @Post('unfreeze')
  @RequirePermissions('inventory.unfreeze')
  unfreeze(
    @Body()
    body: {
      ownerId: string;
      inventoryId: string;
      remark?: string;
      idempotencyKey?: string;
    },
  ) {
    return this.inventoryService.unfreezeInventory(body);
  }
}
