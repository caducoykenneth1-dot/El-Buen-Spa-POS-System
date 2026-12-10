import { Injectable, NotFoundException, BadRequestException, Inject, forwardRef } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { PaymentMethod, PaymentStatus, OrderStatus } from '@prisma/client';
import { WebsocketGateway } from '../../../modules/websocket/websocket.gateway';

@Injectable()
export class PaymentsService {
  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => WebsocketGateway))
    private websocketGateway: WebsocketGateway,
  ) {}

  async findAll(branchId: string, query: { orderId?: string; dateFrom?: string; dateTo?: string }) {
    const where: any = { order: { branchId } };
    if (query.orderId) where.orderId = query.orderId;
    if (query.dateFrom || query.dateTo) {
      where.processedAt = {};
      if (query.dateFrom) where.processedAt.gte = new Date(query.dateFrom);
      if (query.dateTo) where.processedAt.lte = new Date(query.dateTo);
    }

    return this.prisma.payment.findMany({
      where,
      include: { order: { select: { id: true, code: true, branchId: true } }, allocations: true },
      orderBy: { processedAt: 'desc' },
    });
  }

  async addPayment(orderId: string, branchId: string, data: {
    method: PaymentMethod;
    amount: number;
    reference?: string;
    metadata?: any;
    allocations?: Array<{ orderId: string; amount: number }>;
  }) {
    const order = await this.prisma.order.findFirst({ where: { id: orderId, branchId } });
    if (!order) throw new NotFoundException('Order not found');
    if (order.status === 'VOIDED') throw new BadRequestException('Cannot pay voided order');
    if (order.status === 'REFUNDED') throw new BadRequestException('Cannot pay refunded order');

    const totalAllocated = data.allocations?.reduce((sum, a) => sum + a.amount, 0) || data.amount;
    if (totalAllocated > order.balance) {
      throw new BadRequestException('Payment amount exceeds order balance');
    }

    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          orderId,
          method: data.method,
          amount: data.amount,
          reference: data.reference,
          metadata: data.metadata,
          allocations: data.allocations
            ? { create: data.allocations.map(a => ({ orderId: a.orderId, amount: a.amount })) }
            : { create: [{ orderId, amount: data.amount }] },
        },
        include: { allocations: true },
      });

      const newPaidTotal = order.paidTotal + data.amount;
      const newBalance = order.total - newPaidTotal;
      let status: OrderStatus = 'OPEN';
      if (newBalance <= 0) status = 'PAID';
      else if (newPaidTotal > 0) status = 'PARTIAL';

      await tx.order.update({
        where: { id: orderId },
        data: { paidTotal: newPaidTotal, balance: newBalance, status, paidAt: newBalance <= 0 ? new Date() : null },
      });

      if (data.method === 'CASH') {
        await tx.cashMovement.create({
          data: {
            cashSessionId: order.cashSessionId!,
            type: 'SALE',
            amount: data.amount,
            reference: payment.id,
            description: `Payment for order ${order.code}`,
          },
        });
      }

      // Emit WebSocket event
      this.websocketGateway.emitOrderPaid(branchId, orderId, data.amount, data.method);

      return payment;
    });
  }

  async refund(orderId: string, branchId: string, userId: string, data: {
    amount: number;
    reason: string;
    type: 'FULL' | 'PARTIAL' | 'CANCELLATION_FEE';
    paymentId?: string;
  }) {
    const order = await this.prisma.order.findFirst({ where: { id: orderId, branchId } });
    if (!order) throw new NotFoundException('Order not found');
    if (data.amount > order.paidTotal) throw new BadRequestException('Refund amount exceeds paid amount');

    return this.prisma.$transaction(async (tx) => {
      const refund = await tx.refund.create({
        data: {
          orderId,
          amount: data.amount,
          reason: data.reason,
          type: data.type,
          status: 'PENDING',
          paymentId: data.paymentId,
        },
      });

      if (data.type === 'FULL' || data.amount === order.paidTotal) {
        await tx.payment.updateMany({
          where: { orderId, status: 'COMPLETED' },
          data: { status: 'REFUNDED' },
        });
      }

      const newPaidTotal = order.paidTotal - data.amount;
      const newBalance = order.total - newPaidTotal;
      let status: OrderStatus = 'OPEN';
      if (newBalance <= 0) status = 'PAID';
      else if (newPaidTotal > 0) status = 'PARTIAL';
      if (data.type === 'FULL') status = 'REFUNDED';

      await tx.order.update({
        where: { id: orderId },
        data: { paidTotal: newPaidTotal, balance: newBalance, status },
      });

      if (order.cashSessionId) {
        await tx.cashMovement.create({
          data: {
            cashSessionId: order.cashSessionId,
            type: 'REFUND',
            amount: -data.amount,
            reference: refund.id,
            description: `Refund for order ${order.code}: ${data.reason}`,
          },
        });
      }

      return refund;
    });
  }

  async approveRefund(refundId: string, branchId: string, userId: string) {
    const refund = await this.prisma.refund.findFirst({
      where: { id: refundId, order: { branchId } },
    });
    if (!refund) throw new NotFoundException('Refund not found');
    if (refund.status !== 'PENDING') throw new BadRequestException('Refund already processed');

    return this.prisma.refund.update({
      where: { id: refundId },
      data: { status: 'APPROVED', processedAt: new Date(), approvedById: userId },
    });
  }
}