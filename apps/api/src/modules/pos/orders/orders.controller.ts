import { Controller, Get, Post, Patch, Delete, Param, Body, Query, UseGuards, UnauthorizedException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { OrdersService } from './orders.service';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { PinApprovalService } from '../../auth/pin-approval.service';
import { PrismaService } from '../../../prisma/prisma.service';
import { RequireRoles } from '../../../common/decorators/roles.decorator';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { AddOrderItemDto, CreateOrderDto, UpdateOrderItemDto, VoidOrderDto } from './dto/order-input.dto';

@ApiTags('pos')
@Controller('orders')
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireRoles('receptionist')
@ApiBearerAuth()
export class OrdersController {
  constructor(private ordersService: OrdersService, private pinApproval: PinApprovalService, private prisma: PrismaService) {}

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
  async create(@Body() data: CreateOrderDto, @CurrentUser() user: any) {
    const overridden = await this.hasPriceOverride(data.items ?? [], user.branchId);
    if (overridden) {
      const { approvalId, ...approvalPayload } = data;
      let approverId: string | undefined;
      if (!this.isAdmin(user)) {
        if (!approvalId) throw new UnauthorizedException('A current PIN approval is required for a price override');
        approverId = await this.pinApproval.validateApproval(approvalId, user.sub, user.branchId, 'PRICE_OVERRIDE', 'new', approvalPayload);
      }
      const result = await this.ordersService.create(user.branchId, user.sub, data, true);
      if (approverId) await this.pinApproval.recordApprovedAction(user.sub, approverId, user.branchId, 'PRICE_OVERRIDE', 'new', { approvalId, orderId: result.id, after: result });
      return result;
    }
    return this.ordersService.create(user.branchId, user.sub, data);
  }

  @Post(':id/items')
  @ApiOperation({ summary: 'Add item to order' })
  async addItem(@Param('id') id: string, @Body() data: AddOrderItemDto, @CurrentUser() user: any) {
    const overridden = await this.hasPriceOverride([data], user.branchId);
    const { approvalId, ...itemData } = data;
    let approverId: string | undefined;
    if (overridden && !this.isAdmin(user)) {
      if (!approvalId) throw new UnauthorizedException('A current PIN approval is required for a price override');
      approverId = await this.pinApproval.validateApproval(approvalId, user.sub, user.branchId, 'PRICE_OVERRIDE', id, itemData);
    }
    const result = await this.ordersService.addItem(id, user.branchId, user.sub, itemData, overridden);
    if (approverId) await this.pinApproval.recordApprovedAction(user.sub, approverId, user.branchId, 'PRICE_OVERRIDE', id, { approvalId, after: result });
    return result;
  }

  @Patch(':id/items/:itemId')
  @ApiOperation({ summary: 'Update order item' })
  async updateItem(@Param('id') id: string, @Param('itemId') itemId: string, @Body() data: UpdateOrderItemDto, @CurrentUser() user: any) {
    const current = await this.prisma.orderItem.findFirst({
      where: { id: itemId, orderId: id, order: { branchId: user.branchId } },
      include: { service: true, product: true, packageDef: true },
    });
    const currentExpected = current?.service?.basePrice ?? current?.product?.salePrice ?? current?.packageDef?.price;
    const chargeable = current?.type !== 'TIP';
    const overridden = (data.unitPrice !== undefined && chargeable && (currentExpected === undefined || data.unitPrice !== currentExpected))
      || (data.discount !== undefined && Number(data.discount) !== 0);
    const { approvalId, ...itemData } = data;
    let approverId: string | undefined;
    if (overridden && !this.isAdmin(user)) {
      if (!approvalId) throw new UnauthorizedException('A current PIN approval is required for a price override');
      approverId = await this.pinApproval.validateApproval(approvalId, user.sub, user.branchId, 'PRICE_OVERRIDE', id, itemData);
    }
    const result = await this.ordersService.updateItem(id, user.branchId, user.sub, itemId, itemData, overridden);
    if (approverId) await this.pinApproval.recordApprovedAction(user.sub, approverId, user.branchId, 'PRICE_OVERRIDE', id, { approvalId, itemId, before: current, after: result });
    return result;
  }

  @Delete(':id/items/:itemId')
  @ApiOperation({ summary: 'Remove item from order' })
  async removeItem(@Param('id') id: string, @Param('itemId') itemId: string, @CurrentUser() user: any) {
    return this.ordersService.removeItem(id, user.branchId, user.sub, itemId);
  }

  private async hasPriceOverride(items: any[], branchId: string): Promise<boolean> {
    for (const item of items) {
      let expected: number | undefined;
      if (item.serviceId) {
        const service = await this.prisma.service.findFirst({ where: { id: item.serviceId, branchId }, select: { basePrice: true } });
        expected = service?.basePrice;
        if (item.variantId) {
          const variant = await this.prisma.serviceVariant.findFirst({ where: { id: item.variantId, serviceId: item.serviceId }, select: { price: true } });
          expected = variant?.price ?? expected;
        }
      } else if (item.productId) {
        const product = await this.prisma.product.findFirst({ where: { id: item.productId, branchId }, select: { salePrice: true } });
        expected = product?.salePrice;
      } else if (item.packageDefId) {
        const packageDef = await this.prisma.packageDefinition.findFirst({ where: { id: item.packageDefId, branchId }, select: { price: true } });
        expected = packageDef?.price;
      }
      const freePackageSession = item.type === 'PACKAGE_SESSION' && Number(item.unitPrice) === 0;
      const chargeable = item.type !== 'TIP' && !freePackageSession;
      if ((chargeable && (expected === undefined || item.unitPrice !== expected)) || Number(item.discount ?? 0) !== 0) return true;
    }
    return false;
  }

  private isAdmin(user: any): boolean {
    return user.roles.some((role: string) => ['owner', 'manager', 'admin'].includes(role.toLowerCase()));
  }

  @Post(':id/void')
  @ApiOperation({ summary: 'Void order' })
  async voidOrder(@Param('id') id: string, @Body() body: VoidOrderDto, @CurrentUser() user: any) {
    const existing = await this.prisma.order.findFirst({ where: { id, branchId: user.branchId }, select: { status: true } });
    const completed = existing?.status === 'PAID' || existing?.status === 'REFUNDED';
    const { approvalId, ...approvalPayload } = body as any;
    const approverId = completed
      ? await this.pinApproval.validateApproval(approvalId, user.sub, user.branchId, 'DELETE_COMPLETED_RECORD', id, approvalPayload)
      : undefined;
    const result = await this.ordersService.voidOrder(id, user.branchId, user.sub, body.reason);
    if (approverId) await this.pinApproval.recordApprovedAction(user.sub, approverId, user.branchId, 'DELETE_COMPLETED_RECORD', id, { approvalId, reason: body.reason, before: existing, after: result });
    return result;
  }

  @Get(':id/receipt')
  @ApiOperation({ summary: 'Get receipt data' })
  async getReceipt(@Param('id') id: string, @CurrentUser() user: any) {
    return this.ordersService.getReceipt(id, user.branchId);
  }
}
