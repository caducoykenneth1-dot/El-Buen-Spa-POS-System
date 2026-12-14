import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { WebsocketGateway } from '../../../modules/websocket/websocket.gateway';
import { AuditService } from '../../audit/audit.service';
import { OrdersService } from './orders.service';

describe('OrdersService.create', () => {
  const transaction = {
    cashMovement: { create: jest.fn() },
    cashSession: { findFirst: jest.fn() },
    idempotencyKey: { create: jest.fn(), delete: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
    order: { create: jest.fn(), findFirst: jest.fn(), update: jest.fn() },
    payment: { create: jest.fn() },
  };
  const prisma = {
    $transaction: jest.fn(),
    idempotencyKey: { findUnique: jest.fn() },
    service: { findFirst: jest.fn() },
  };
  const websocket = { emitOrderCreated: jest.fn() };
  const audit = { log: jest.fn().mockResolvedValue(null) };
  const service = new OrdersService(
    prisma as unknown as PrismaService,
    websocket as unknown as WebsocketGateway,
    audit as unknown as AuditService,
  );
  const item = {
    type: 'SERVICE' as const,
    name: 'Massage',
    quantity: 1,
    unitPrice: 10000,
    discount: 0,
    taxRate: 0.99,
    serviceId: 'service-1',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    transaction.order.findFirst.mockResolvedValue(null);
    prisma.service.findFirst.mockResolvedValue({
      id: 'service-1',
      name: 'Massage',
      basePrice: 10000,
      taxRate: 0.12,
      variants: [],
    });
    transaction.order.create.mockResolvedValue({ id: 'order-1', code: 'ORD-20250101-0001' });
    transaction.order.update.mockImplementation(({ data }) => Promise.resolve({ id: 'order-1', ...data }));
    transaction.payment.create.mockResolvedValue({ id: 'payment-1' });
    transaction.cashSession.findFirst.mockResolvedValue({ id: 'cash-1' });
    prisma.$transaction.mockImplementation((callback) => callback(transaction));
  });

  it('creates a fully paid cash order with calculated tax and matching cash movement', async () => {
    const result = await service.create('branch-1', 'user-1', {
      items: [item],
      cashSessionId: 'cash-1',
      payments: [{ method: 'CASH', amount: 11200 }],
    });

    expect(transaction.order.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        subtotal: 10000,
        taxTotal: 1200,
        total: 11200,
        items: { create: [expect.objectContaining({ unitPrice: 10000, taxRate: 0.12 })] },
      }),
    }));
    expect(transaction.order.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ paidTotal: 11200, balance: 0, status: 'PAID' }),
    }));
    expect(transaction.payment.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        method: 'CASH',
        amount: 11200,
        allocations: { create: [{ orderId: 'order-1', amount: 11200 }] },
      }),
    }));
    expect(transaction.cashMovement.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ cashSessionId: 'cash-1', amount: 11200, type: 'SALE' }),
    }));
    expect(result.status).toBe('PAID');
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'ORDER_CREATED',
        entity: 'ORDER',
        entityId: 'order-1',
        userId: 'user-1',
        branchId: 'branch-1',
      }),
      transaction,
    );
  });

  it('records partial payments with an outstanding balance', async () => {
    await service.create('branch-1', 'user-1', {
      items: [item],
      payments: [{ method: 'GCASH', amount: 5000 }],
    });

    expect(transaction.order.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ paidTotal: 5000, balance: 6200, status: 'PARTIAL' }),
    }));
  });

  it('stores tips in the order total without adding them to the item subtotal', async () => {
    await service.create('branch-1', 'user-1', {
      items: [
        item,
        { type: 'TIP', name: 'Tip', quantity: 1, unitPrice: 1000, taxRate: 0 },
      ],
      payments: [{ method: 'GCASH', amount: 12200 }],
    });

    expect(transaction.order.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ subtotal: 10000, taxTotal: 1200, total: 12200 }),
    }));
    expect(transaction.order.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ paidTotal: 12200, balance: 0, status: 'PAID' }),
    }));
  });

  it('calculates tax after applying the full line discount', async () => {
    await service.create('branch-1', 'user-1', {
      items: [{ ...item, quantity: 2, discount: 1000 }],
    }, true);

    expect(transaction.order.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        subtotal: 20000,
        discountTotal: 1000,
        taxTotal: 2280,
        total: 21280,
        items: {
          create: [expect.objectContaining({ taxAmount: 2280, lineTotal: 21280 })],
        },
      }),
    }));
  });

  it('records split digital and cash payments together', async () => {
    await service.create('branch-1', 'user-1', {
      items: [item],
      cashSessionId: 'cash-1',
      payments: [
        { method: 'GCASH', amount: 6000 },
        { method: 'CASH', amount: 5200 },
      ],
    });

    expect(transaction.payment.create).toHaveBeenCalledTimes(2);
    expect(transaction.order.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ paidTotal: 11200, balance: 0, status: 'PAID' }),
    }));
    expect(transaction.cashMovement.create).toHaveBeenCalledTimes(1);
    expect(transaction.cashMovement.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ amount: 5200 }),
    }));
  });

  it('creates an open unpaid order without a fake payment record', async () => {
    await service.create('branch-1', 'user-1', { items: [item], payments: [] });

    expect(transaction.payment.create).not.toHaveBeenCalled();
    expect(transaction.order.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ paidTotal: 0, balance: 11200, status: 'OPEN' }),
    }));
  });

  it('rejects overpayment before starting a transaction', async () => {
    await expect(service.create('branch-1', 'user-1', {
      items: [item],
      payments: [{ method: 'GCASH', amount: 11201 }],
    })).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects a client-supplied catalog price that differs from the database price', async () => {
    await expect(service.create('branch-1', 'user-1', {
      items: [{ ...item, unitPrice: 1 }],
    })).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects an unapproved client-supplied discount', async () => {
    await expect(service.create('branch-1', 'user-1', {
      items: [{ ...item, discount: 1000 }],
    })).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('allows an approved price override but still uses the catalog tax rate', async () => {
    await service.create('branch-1', 'user-1', {
      items: [{ ...item, unitPrice: 9500 }],
    }, true);

    expect(transaction.order.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        subtotal: 9500,
        taxTotal: 1140,
        total: 10640,
      }),
    }));
  });

  it('rejects cash payments when no open cash session is supplied', async () => {
    await expect(service.create('branch-1', 'user-1', {
      items: [item],
      payments: [{ method: 'CASH', amount: 11200 }],
    })).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects cash payments when the supplied cash session is no longer open', async () => {
    transaction.cashSession.findFirst.mockResolvedValue(null);

    await expect(service.create('branch-1', 'user-1', {
      items: [item],
      cashSessionId: 'cash-1',
      payments: [{ method: 'CASH', amount: 11200 }],
    })).rejects.toBeInstanceOf(BadRequestException);

    expect(transaction.cashMovement.create).not.toHaveBeenCalled();
  });

  it('returns the original order for an idempotent retry', async () => {
    const previousOrder = { id: 'order-previous', status: 'PAID' };
    transaction.idempotencyKey.findUnique.mockResolvedValue({
      expiresAt: new Date(Date.now() + 60_000),
      response: previousOrder,
    });

    const result = await service.create('branch-1', 'user-1', {
      items: [item],
      idempotencyKey: 'checkout-1',
    });

    expect(result).toEqual(previousOrder);
    expect(transaction.order.create).not.toHaveBeenCalled();
    expect(websocket.emitOrderCreated).not.toHaveBeenCalled();
  });
});
