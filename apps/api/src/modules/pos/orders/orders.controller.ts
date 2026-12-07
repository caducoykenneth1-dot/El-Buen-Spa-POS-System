import { Controller, Get, Post, Patch, Delete, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { OrdersService } from './orders.service';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';

@ApiTags('pos')
@Controller('orders')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class OrdersController {
  constructor(private ordersService: OrdersService) {}

  @Get()
  @ApiOperation({ summary: 'Get all orders' })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'clientId', required: false })
  @ApiQuery({ name: 'dateFrom', required: false })
  @ApiQuery({ name: 'dateTo', required: false })
  async findAll(
    @Query('status') status?: string,
    @Query('clientId') clientId?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @CurrentUser() user?: any,
  ) {
    return this.ordersService.findAll(user.branchId, { status, clientId, dateFrom, dateTo, page, limit });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get order by ID' })
  async findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.ordersService.findById(id, user.branchId);
  }

  @Post()
  @ApiOperation({ summary: 'Create order' })
  async create(@Body() data: any, @CurrentUser() user: any) {
    return this.ordersService.create(user.branchId, user.sub, data);
  }

  @Post(':id/items')
  @ApiOperation({ summary: 'Add item to order' })
  async addItem(@Param('id') id: string, @Body() data: any, @CurrentUser() user: any) {
    return this.ordersService.addItem(id, user.branchId, data);
  }

  @Patch(':id/items/:itemId')
  @ApiOperation({ summary: 'Update order item' })
  async updateItem(@Param('id') id: string, @Param('itemId') itemId: string, @Body() data: any, @CurrentUser() user: any) {
    return this.ordersService.updateItem(id, user.branchId, itemId, data);
  }

  @Delete(':id/items/:itemId')
  @ApiOperation({ summary: 'Remove item from order' })
  async removeItem(@Param('id') id: string, @Param('itemId') itemId: string, @CurrentUser() user: any) {
    return this.ordersService.removeItem(id, user.branchId, itemId);
  }

  @Post(':id/void')
  @ApiOperation({ summary: 'Void order' })
  async voidOrder(@Param('id') id: string, @Body() body: { reason: string }, @CurrentUser() user: any) {
    return this.ordersService.voidOrder(id, user.branchId, user.sub, body.reason);
  }

  @Get(':id/receipt')
  @ApiOperation({ summary: 'Get receipt data' })
  async getReceipt(@Param('id') id: string, @CurrentUser() user: any) {
    return this.ordersService.getReceipt(id, user.branchId);
  }
}