import { Module } from '@nestjs/common';
import { InventoryService } from './inventory.service';
import { InventoryController } from './inventory.controller';
import { ProductsService } from './products/products.service';
import { ProductsController } from './products/products.controller';
import { StockService } from './stock/stock.service';
import { StockController } from './stock/stock.controller';
import { ExpensesModule } from './expenses/expenses.module';

@Module({
  imports: [ExpensesModule],
  controllers: [InventoryController, ProductsController, StockController],
  providers: [InventoryService, ProductsService, StockService],
  exports: [InventoryService, ProductsService, StockService],
})
export class InventoryModule {}