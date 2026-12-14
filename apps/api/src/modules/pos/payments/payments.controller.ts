import { Controller, Get, Post, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { PaymentsService } from './payments.service';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequireRoles } from '../../../common/decorators/roles.decorator';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { AddPaymentDto, RefundPaymentDto } from './dto/payment-input.dto';

@ApiTags('pos')
@Controller('payments')
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireRoles('receptionist')
@ApiBearerAuth()
export class PaymentsController {
  constructor(private paymentsService: PaymentsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all payments' })
  async findAll(
    @Query('orderId') orderId?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @CurrentUser() user?: any,
  ) {
    return this.paymentsService.findAll(user.branchId, { orderId, dateFrom, dateTo });
  }

  @Post()
  @ApiOperation({ summary: 'Add payment to order' })
  async addPayment(@Body() data: AddPaymentDto, @CurrentUser() user: any) {
    return this.paymentsService.addPayment(data.orderId, user.branchId, user.sub, data);
  }

  @Post(':orderId/refund')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('owner')
  @ApiOperation({ summary: 'Create refund' })
  async refund(@Param('orderId') orderId: string, @Body() data: RefundPaymentDto, @CurrentUser() user: any) {
    return this.paymentsService.refund(orderId, user.branchId, user.sub, data);
  }

  @Post('refunds/:refundId/approve')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('owner')
  @ApiOperation({ summary: 'Approve refund' })
  async approveRefund(@Param('refundId') refundId: string, @CurrentUser() user: any) {
    return this.paymentsService.approveRefund(refundId, user.branchId, user.sub);
  }
}
