import { Controller, Get, Post, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { StockService } from './stock.service';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { StockMovementType } from '@prisma/client';
import { RequireRoles } from '../../../common/decorators/roles.decorator';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { AdjustStockDto, CreateStockMovementDto, ReceiveStockDto } from './dto/stock-input.dto';

@ApiTags('inventory')
@Controller('stock')
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireRoles('manager')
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

  @Get('movements')
  @ApiOperation({ summary: 'Get stock movement history' })
  async getMovements(
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('type') type?: StockMovementType,
    @Query('productId') productId?: string,
    @Query('staffId') staffId?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @CurrentUser() user?: any,
  ) {
    return this.stockService.getMovements(user.branchId, {
      dateFrom,
      dateTo,
      type,
      productId,
      staffId,
      page,
      limit,
    });
  }

  @Post('movements')
  @ApiOperation({ summary: 'Create stock movement' })
  async createMovement(@Body() data: CreateStockMovementDto, @CurrentUser() user: any) {
    return this.stockService.createMovement(user.branchId, user.sub, data);
  }

  @Post('adjust')
  @ApiOperation({ summary: 'Adjust stock level' })
  async adjustStock(@Body() data: AdjustStockDto, @CurrentUser() user: any) {
    return this.stockService.adjustStock(user.branchId, user.sub, data);
  }

  @Post('receive')
  @ApiOperation({ summary: 'Receive stock' })
  async receiveStock(@Body() data: ReceiveStockDto, @CurrentUser() user: any) {
    return this.stockService.receiveStock(user.branchId, user.sub, data);
  }
}
