import { Injectable, NotFoundException, BadRequestException, Inject, forwardRef } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { PaymentMethod, PaymentStatus, OrderStatus } from '@prisma/client';
import { WebsocketGateway } from '../../../modules/websocket/websocket.gateway';
import { AuditService } from '../../audit/audit.service';

@Injectable()
export class PaymentsService {
  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => WebsocketGateway))
    private websocketGateway: WebsocketGateway,
    private audit: AuditService,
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

  async addPayment(orderId: string, branchId: string, userId: string, data: {
    method: PaymentMethod;
    amount: number;
    reference?: string;
    metadata?: any;
    allocations?: Array<{ orderId: string; amount: number }>;
  }) {
    if (!Number.isSafeInteger(data.amount) || data.amount <= 0) {
      throw new BadRequestException('Payment amount must be a positive whole amount in centavos');
    }
    const allocations = data.allocations?.length
      ? data.allocations
      : [{ orderId, amount: data.amount }];
    const allocationTotal = allocations.reduce((sum, allocation) => sum + allocation.amount, 0);
    if (
      allocations.some((allocation) => !Number.isSafeInteger(allocation.amount) || allocation.amount <= 0)
      || allocationTotal !== data.amount
      || new Set(allocations.map((allocation) => allocation.orderId)).size !== allocations.length
      || !allocations.some((allocation) => allocation.orderId === orderId)
    ) {
      throw new BadRequestException('Payment allocations must uniquely and exactly match the payment amount');
    }

    const payment = await this.prisma.$transaction(async (tx) => {
      const orders = await tx.order.findMany({
        where: { id: { in: allocations.map((allocation) => allocation.orderId) }, branchId },
      });
      if (orders.length !== allocations.length) throw new NotFoundException('Order not found');
      const ordersById = new Map(orders.map((order) => [order.id, order]));

      for (const allocation of allocations) {
        const order = ordersById.get(allocation.orderId)!;
        if (order.status === 'VOIDED') throw new BadRequestException('Cannot pay voided order');
        if (order.status === 'REFUNDED') throw new BadRequestException('Cannot pay refunded order');
        if (allocation.amount > order.balance) {
          throw new BadRequestException('Payment allocation exceeds order balance');
        }
        if (data.method === 'CASH') {
          if (!order.cashSessionId) throw new BadRequestException('An open cash session is required for cash payments');
          const cashSession = await tx.cashSession.findFirst({
            where: { id: order.cashSessionId, branchId, status: 'OPEN' },
            select: { id: true },
          });
          if (!cashSession) throw new BadRequestException('No open cash session found for this branch');
        }
      }

      const payment = await tx.payment.create({
        data: {
          orderId,
          method: data.method,
          amount: data.amount,
          reference: data.reference,
          metadata: data.metadata,
          allocations: { create: allocations },
        },
        include: { allocations: true },
      });

      const orderChanges: Array<{
        orderId: string;
        before: { paidTotal: number; balance: number; status: string };
        after: { paidTotal: number; balance: number; status: string };
      }> = [];
      for (const allocation of allocations) {
        const order = ordersById.get(allocation.orderId)!;
        const newPaidTotal = order.paidTotal + allocation.amount;
        const newBalance = order.balance - allocation.amount;
        let status: OrderStatus = 'OPEN';
        if (newBalance <= 0) status = 'PAID';
        else if (newPaidTotal > 0) status = 'PARTIAL';

        const update = await tx.order.updateMany({
          where: {
            id: allocation.orderId,
            branchId,
            paidTotal: order.paidTotal,
            balance: { gte: allocation.amount },
            status: { notIn: ['VOIDED', 'REFUNDED'] },
          },
          data: {
            paidTotal: newPaidTotal,
            balance: newBalance,
            status,
            paidAt: newBalance <= 0 ? new Date() : null,
          },
        });
        if (update.count !== 1) {
          throw new BadRequestException('Order balance changed; reload before accepting payment');
        }
        orderChanges.push({
          orderId: order.id,
          before: { paidTotal: order.paidTotal, balance: order.balance, status: order.status },
          after: { paidTotal: newPaidTotal, balance: newBalance, status },
        });

        if (data.method === 'CASH') {
          await tx.cashMovement.create({
            data: {
              cashSessionId: order.cashSessionId!,
              type: 'SALE',
              amount: allocation.amount,
              reference: payment.id,
              description: `Payment for order ${order.code}`,
            },
          });
        }
      }

      await this.audit.log({
        action: 'PAYMENT_ADDED',
        entity: 'PAYMENT',
        entityId: payment.id,
        before: null,
        after: {
          method: data.method,
          amount: data.amount,
          allocations,
        },
        metadata: { orderChanges },
        userId,
        branchId,
      }, tx);

      return payment;
    });
    for (const allocation of allocations) {
      this.websocketGateway.emitOrderPaid(branchId, allocation.orderId, allocation.amount, data.method);
    }
    return payment;
  }

  async refund(orderId: string, branchId: string, userId: string, data: {
    amount: number;
    reason: string;
    type: 'FULL' | 'PARTIAL' | 'CANCELLATION_FEE';
    paymentId?: string;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({ where: { id: orderId, branchId } });
      if (!order) throw new NotFoundException('Order not found');
      if (!Number.isSafeInteger(data.amount) || data.amount <= 0 || data.amount > order.paidTotal) {
        throw new BadRequestException('Refund amount must be positive and cannot exceed paid amount');
      }
      if (data.type === 'FULL' && data.amount !== order.paidTotal) {
        throw new BadRequestException('A full refund must equal the remaining paid amount');
      }
      if (data.paymentId) {
        const payment = await tx.payment.findFirst({
          where: { id: data.paymentId, orderId, status: 'COMPLETED', order: { branchId } },
          select: { id: true, amount: true },
        });
        if (!payment || data.amount > payment.amount) {
          throw new BadRequestException('Refund payment does not match the order or amount');
        }
      }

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

      const update = await tx.order.updateMany({
        where: {
          id: orderId,
          branchId,
          paidTotal: order.paidTotal,
          balance: order.balance,
        },
        data: { paidTotal: newPaidTotal, balance: newBalance, status },
      });
      if (update.count !== 1) {
        throw new BadRequestException('Order balance changed; reload before refunding');
      }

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

      await this.audit.log({
        action: 'REFUND_CREATED',
        entity: 'REFUND',
        entityId: refund.id,
        before: {
          paidTotal: order.paidTotal,
          balance: order.balance,
          status: order.status,
        },
        after: {
          amount: refund.amount,
          reason: refund.reason,
          type: refund.type,
          status: refund.status,
          order: { paidTotal: newPaidTotal, balance: newBalance, status },
        },
        userId,
        branchId,
      }, tx);

      return refund;
    });
  }

  async approveRefund(refundId: string, branchId: string, userId: string) {
    return this.prisma.$transaction(async (tx) => {
      const refund = await tx.refund.findFirst({
        where: { id: refundId, order: { branchId } },
      });
      if (!refund) throw new NotFoundException('Refund not found');
      if (refund.status !== 'PENDING') throw new BadRequestException('Refund already processed');

      const approved = await tx.refund.update({
        where: { id: refundId },
        data: { status: 'APPROVED', processedAt: new Date(), approvedById: userId },
      });
      await this.audit.log({
        action: 'REFUND_APPROVED',
        entity: 'REFUND',
        entityId: refundId,
        before: {
          amount: refund.amount,
          reason: refund.reason,
          type: refund.type,
          status: refund.status,
        },
        after: {
          amount: approved.amount,
          reason: approved.reason,
          type: approved.type,
          status: approved.status,
          approvedById: approved.approvedById,
        },
        userId,
        branchId,
      }, tx);
      return approved;
    });
  }
}