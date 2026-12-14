import { PrismaService } from '../../../prisma/prisma.service';
import { WebsocketGateway } from '../../../modules/websocket/websocket.gateway';
import { AuditService } from '../../audit/audit.service';
import { OrdersService } from './orders.service';

describe('OrdersService audit coverage', () => {
  const prisma = {
    orderItem: {
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      findMany: jest.fn(),
    },
    order: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    service: { findFirst: jest.fn() },
    $transaction: jest.fn(),
  };
  const transaction = {
    orderItem: prisma.orderItem,
    order: prisma.order,
  };
  const audit = { log: jest.fn().mockResolvedValue(null) };
  const service = new OrdersService(
    prisma as unknown as PrismaService,
    {} as WebsocketGateway,
    audit as unknown as AuditService,
  );
  const currentItem = {
    id: 'item-1',
    type: 'SERVICE',
    name: 'Massage',
    quantity: 1,
    unitPrice: 10000,
    discount: 0,
    taxRate: 0,
    taxAmount: 0,
    lineTotal: 10000,
    notes: null,
    serviceId: 'service-1',
  };
  const openOrder = {
    id: 'order-1',
    code: 'ORD-1',
    status: 'OPEN',
    subtotal: 10000,
    discountTotal: 0,
    taxTotal: 0,
    total: 10000,
    paidTotal: 0,
    balance: 10000,
    items: [currentItem],
    payments: [],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(service, 'findById').mockResolvedValue(openOrder as never);
    prisma.$transaction.mockImplementation((callback) => callback(transaction));
    prisma.orderItem.findMany.mockResolvedValue([currentItem]);
    prisma.order.findUnique.mockResolvedValue({ ...openOrder, items: undefined, payments: undefined });
    prisma.order.findFirst.mockResolvedValue(openOrder);
    prisma.order.update.mockResolvedValue(openOrder);
    prisma.service.findFirst.mockResolvedValue({
      id: 'service-1',
      name: 'Massage',
      basePrice: 10000,
      taxRate: 0,
      variants: [],
    });
  });

  it('audits added order items with the actor and order reference', async () => {
    prisma.orderItem.create.mockResolvedValue(currentItem);

    await service.addItem('order-1', 'branch-1', 'cashier-1', {
      type: 'SERVICE',
      name: 'Massage',
      quantity: 1,
      unitPrice: 10000,
      serviceId: 'service-1',
    });

    expect(audit.log).toHaveBeenCalledWith(expect.objectContaining({
      action: 'ORDER_ITEM_ADDED',
      entity: 'ORDER_ITEM',
      entityId: 'item-1',
      metadata: { orderId: 'order-1' },
      userId: 'cashier-1',
      branchId: 'branch-1',
    }), transaction);
  });

  it('audits item changes with before and after values', async () => {
    const updatedItem = { ...currentItem, quantity: 2, lineTotal: 20000 };
    prisma.orderItem.update.mockResolvedValue(updatedItem);

    await service.updateItem('order-1', 'branch-1', 'cashier-1', 'item-1', { quantity: 2 });

    expect(audit.log).toHaveBeenCalledWith(expect.objectContaining({
      action: 'ORDER_ITEM_UPDATED',
      before: expect.objectContaining({ quantity: 1 }),
      after: expect.objectContaining({ quantity: 2 }),
      userId: 'cashier-1',
      branchId: 'branch-1',
    }), transaction);
  });

  it('audits removed order items', async () => {
    prisma.orderItem.delete.mockResolvedValue(currentItem);

    await service.removeItem('order-1', 'branch-1', 'cashier-1', 'item-1');

    expect(audit.log).toHaveBeenCalledWith(expect.objectContaining({
      action: 'ORDER_ITEM_REMOVED',
      before: expect.objectContaining({ id: 'item-1' }),
      after: null,
      userId: 'cashier-1',
      branchId: 'branch-1',
    }), transaction);
  });

  it('audits order voids with the actor and reason', async () => {
    const voidedOrder = { ...openOrder, status: 'VOIDED', voidReason: 'Correction' };
    prisma.order.update.mockResolvedValue(voidedOrder);

    await service.voidOrder('order-1', 'branch-1', 'cashier-1', 'Correction');

    expect(audit.log).toHaveBeenCalledWith(expect.objectContaining({
      action: 'ORDER_VOIDED',
      entity: 'ORDER',
      entityId: 'order-1',
      before: expect.objectContaining({ status: 'OPEN' }),
      after: expect.objectContaining({ status: 'VOIDED' }),
      metadata: { reason: 'Correction' },
      userId: 'cashier-1',
      branchId: 'branch-1',
    }), transaction);
  });

  it('does not select product cost fields when returning order details', async () => {
    jest.restoreAllMocks();
    prisma.order.findFirst.mockResolvedValue(openOrder);

    await service.findById('order-1', 'branch-1');

    expect(prisma.order.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      include: expect.objectContaining({
        items: {
          include: expect.objectContaining({
            product: {
              select: expect.not.objectContaining({ costPrice: true }),
            },
          }),
        },
      }),
    }));
  });
});
