import { Controller, Get, Post, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { StockService } from './stock.service';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';

@ApiTags('inventory')
@Controller('stock')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class StockController {
  constructor(private stockService: StockService) {}

  @Get()
  @ApiOperation({ summary: 'Get stock levels' })
  async getStockLevels(
    @Query('lowStock') lowStock?: boolean,
    @CurrentUser() user?: any,
  ) {
    return this.stockService.getStockLevels(user.branchId, { lowStock });
  }

  @Post('movements')
  @ApiOperation({ summary: 'Create stock movement' })
  async createMovement(@Body() data: any, @CurrentUser() user: any) {
    return this.stockService.createMovement(user.branchId, user.sub, data);
  }

  @Post('adjust')
  @ApiOperation({ summary: 'Adjust stock level' })
  async adjustStock(@Body() data: any, @CurrentUser() user: any) {
    return this.stockService.adjustStock(user.branchId, user.sub, data);
  }

  @Post('receive')
  @ApiOperation({ summary: 'Receive stock' })
  async receiveStock(@Body() data: any, @CurrentUser() user: any) {
    return this.stockService.receiveStock(user.branchId, user.sub, data);
  }
}