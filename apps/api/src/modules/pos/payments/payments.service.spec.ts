import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { PrismaService } from '../../../prisma/prisma.service';
import { WebsocketGateway } from '../../../modules/websocket/websocket.gateway';
import { AuditService } from '../../audit/audit.service';

describe('PaymentsService.findAll', () => {
  it('limits payment results to the current branch', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = {
      payment: { findMany },
    } as unknown as PrismaService;
    const service = new PaymentsService(prisma, {} as WebsocketGateway, { log: jest.fn() } as never);

    await service.findAll('branch-1', { orderId: 'order-1' });

    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { order: { branchId: 'branch-1' }, orderId: 'order-1' },
    }));
  });

  describe('PaymentsService.addPayment', () => {
    const tx = {
      cashMovement: { create: jest.fn() },
      cashSession: { findFirst: jest.fn() },
      order: { findMany: jest.fn(), findFirst: jest.fn(), updateMany: jest.fn() },
      payment: { create: jest.fn(), findFirst: jest.fn(), updateMany: jest.fn() },
      refund: { create: jest.fn(), findFirst: jest.fn(), update: jest.fn() },
    };
    const prisma = {
      $transaction: jest.fn(),
    };
    const websocket = { emitOrderPaid: jest.fn() };
    const audit = { log: jest.fn().mockResolvedValue(null) };
    const service = new PaymentsService(
      prisma as unknown as PrismaService,
      websocket as unknown as WebsocketGateway,
      audit as unknown as AuditService,
    );

    beforeEach(() => {
      jest.clearAllMocks();
      prisma.$transaction.mockImplementation((callback) => callback(tx));
      tx.payment.create.mockResolvedValue({ id: 'payment-1', allocations: [] });
      tx.order.updateMany.mockResolvedValue({ count: 1 });
    });

    it('rejects payment allocations that do not equal the payment amount', async () => {
      await expect(service.addPayment('order-1', 'branch-1', 'user-1', {
        method: 'GCASH',
        amount: 1000,
        allocations: [{ orderId: 'order-1', amount: 900 }],
      })).rejects.toBeInstanceOf(BadRequestException);

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('rejects allocations containing an order outside the current branch', async () => {
      tx.order.findMany.mockResolvedValue([
        { id: 'order-1', status: 'OPEN', balance: 500, paidTotal: 0, total: 500 },
      ]);

      await expect(service.addPayment('order-1', 'branch-1', 'user-1', {
        method: 'GCASH',
        amount: 700,
        allocations: [
          { orderId: 'order-1', amount: 500 },
          { orderId: 'order-other-branch', amount: 200 },
        ],
      })).rejects.toBeInstanceOf(NotFoundException);

      expect(tx.order.updateMany).not.toHaveBeenCalled();
    });

    it('updates every order by its allocation and emits branch-scoped payment events', async () => {
      tx.order.findMany.mockResolvedValue([
        { id: 'order-1', code: 'ORD-1', status: 'OPEN', balance: 800, paidTotal: 200, total: 1000 },
        { id: 'order-2', code: 'ORD-2', status: 'OPEN', balance: 500, paidTotal: 0, total: 500 },
      ]);

      await service.addPayment('order-1', 'branch-1', 'user-1', {
        method: 'GCASH',
        amount: 750,
        allocations: [
          { orderId: 'order-1', amount: 500 },
          { orderId: 'order-2', amount: 250 },
        ],
      });

      expect(tx.order.updateMany).toHaveBeenNthCalledWith(1, {
        where: {
          id: 'order-1',
          branchId: 'branch-1',
          paidTotal: 200,
          balance: { gte: 500 },
          status: { notIn: ['VOIDED', 'REFUNDED'] },
        },
        data: { paidTotal: 700, balance: 300, status: 'PARTIAL', paidAt: null },
      });
      expect(tx.order.updateMany).toHaveBeenNthCalledWith(2, {
        where: {
          id: 'order-2',
          branchId: 'branch-1',
          paidTotal: 0,
          balance: { gte: 250 },
          status: { notIn: ['VOIDED', 'REFUNDED'] },
        },
        data: { paidTotal: 250, balance: 250, status: 'PARTIAL', paidAt: null },
      });
      expect(websocket.emitOrderPaid).toHaveBeenCalledTimes(2);
      expect(audit.log).toHaveBeenCalledWith(expect.objectContaining({
        action: 'PAYMENT_ADDED',
        entity: 'PAYMENT',
        userId: 'user-1',
        branchId: 'branch-1',
      }), tx);
    });

    it('rejects a stale balance update so concurrent payments cannot overpay an order', async () => {
      tx.order.findMany.mockResolvedValue([
        { id: 'order-1', status: 'OPEN', balance: 500, paidTotal: 0, total: 500 },
      ]);
      tx.order.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.addPayment('order-1', 'branch-1', 'user-1', {
        method: 'GCASH',
        amount: 500,
      })).rejects.toBeInstanceOf(BadRequestException);

      expect(websocket.emitOrderPaid).not.toHaveBeenCalled();
    });

    it('rejects a full refund that is smaller than the remaining paid amount', async () => {
      tx.order.findFirst.mockResolvedValue({
        id: 'order-1',
        paidTotal: 1000,
        balance: 0,
      });

      await expect(service.refund('order-1', 'branch-1', 'user-1', {
        amount: 500,
        reason: 'Refund',
        type: 'FULL',
      })).rejects.toBeInstanceOf(BadRequestException);

      expect(tx.refund.create).not.toHaveBeenCalled();
    });

    it('records refund creation and order balance changes in the audit log', async () => {
      tx.order.findFirst.mockResolvedValue({
        id: 'order-1',
        code: 'ORD-1',
        paidTotal: 1000,
        balance: 0,
        total: 1000,
        status: 'PAID',
        cashSessionId: null,
      });
      tx.refund.create.mockResolvedValue({
        id: 'refund-1',
        amount: 1000,
        reason: 'Duplicate payment',
        type: 'FULL',
        status: 'PENDING',
      });
      tx.order.updateMany.mockResolvedValue({ count: 1 });

      await service.refund('order-1', 'branch-1', 'owner-1', {
        amount: 1000,
        reason: 'Duplicate payment',
        type: 'FULL',
      });

      expect(audit.log).toHaveBeenCalledWith(expect.objectContaining({
        action: 'REFUND_CREATED',
        entity: 'REFUND',
        entityId: 'refund-1',
        userId: 'owner-1',
        branchId: 'branch-1',
      }), tx);
    });

    it('records refund approval with the approving user', async () => {
      tx.refund.findFirst.mockResolvedValue({
        id: 'refund-1',
        amount: 500,
        reason: 'Correction',
        type: 'PARTIAL',
        status: 'PENDING',
      });
      tx.refund.update.mockResolvedValue({
        id: 'refund-1',
        amount: 500,
        reason: 'Correction',
        type: 'PARTIAL',
        status: 'APPROVED',
        approvedById: 'owner-1',
      });

      await service.approveRefund('refund-1', 'branch-1', 'owner-1');

      expect(audit.log).toHaveBeenCalledWith(expect.objectContaining({
        action: 'REFUND_APPROVED',
        entity: 'REFUND',
        entityId: 'refund-1',
        userId: 'owner-1',
        branchId: 'branch-1',
      }), tx);
    });
  });
});
