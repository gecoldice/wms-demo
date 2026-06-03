import { Module } from '@nestjs/common';
import { GoodsStatusValidator } from './goods-status.validator';
import { InventoryController } from './inventory.controller';
import { InventoryServiceImpl } from './inventory.service';
import { INVENTORY_SERVICE } from './inventory.service.interface';

@Module({
  controllers: [InventoryController],
  providers: [
    GoodsStatusValidator,
    InventoryServiceImpl,
    { provide: INVENTORY_SERVICE, useExisting: InventoryServiceImpl },
  ],
  exports: [InventoryServiceImpl, INVENTORY_SERVICE, GoodsStatusValidator],
})
export class InventoryModule {}
