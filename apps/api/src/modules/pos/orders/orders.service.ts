import { Injectable, NotFoundException, BadRequestException, Inject, forwardRef } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { normalizePagination } from '../../../common/utils/pagination';
import { OrderStatus, OrderType, OrderItemType, PaymentMethod, Prisma } from '@prisma/client';
import { WebsocketGateway } from '../../../modules/websocket/websocket.gateway';

type OrderWithPayments = Prisma.OrderGetPayload<{
  include: { items: true; payments: { include: { allocations: true } } };
}>;

@Injectable()
export class OrdersService {
  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => WebsocketGateway))
    private websocketGateway: WebsocketGateway,
  ) {}

  async findAll(branchId: string, query: {
    status?: string;
    clientId?: string;
    dateFrom?: string;
    dateTo?: string;
    page?: number;
    limit?: number;
  }) {
    const { status, clientId, dateFrom, dateTo, page, limit } = query;
    const pagination = normalizePagination(page, limit, 50);
    const where: any = { branchId };

    if (status) where.status = status;
    if (clientId) where.clientId = clientId;
    if (dateFrom || dateTo) {
      where.createdAt = {};
      if (dateFrom) where.createdAt.gte = new Date(dateFrom);
      if (dateTo) where.createdAt.lte = new Date(dateTo);
    }

    const [data, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        include: { client: true, items: true, payments: true, cashSession: true },
        orderBy: { createdAt: 'desc' },
        skip: pagination.skip,
        take: pagination.limit,
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      data,
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(total / pagination.limit),
    };
  }

  async findById(id: string, branchId: string) {
    const order = await this.prisma.order.findFirst({
      where: { id, branchId },
      include: { client: true, items: { include: { service: true, product: true } }, payments: true, refunds: true },
    });
    if (!order) throw new NotFoundException('Order not found');
    return order;
  }

  async create(branchId: string, userId: string, data: {
    type?: OrderType;
    clientId?: string;
    appointmentId?: string;
    items: Array<{
      type: OrderItemType;
      name: string;
      quantity: number;
      unitPrice: number;
      discount?: number;
      taxRate?: number;
      serviceId?: string;
      productId?: string;
      packageDefId?: string;
    }>;
    notes?: string;
    cashSessionId?: string;
    payments?: Array<{
      method: PaymentMethod;
      amount: number;
      reference?: string;
      metadata?: Prisma.InputJsonValue;
    }>;
    idempotencyKey?: string;
  }) {
    if (data.items.length === 0) throw new BadRequestException('Order must contain at least one item');
    for (const item of data.items) {
      if (!Number.isSafeInteger(item.quantity) || item.quantity <= 0) {
        throw new BadRequestException('Item quantity must be a positive whole number');
      }
      if (!Number.isSafeInteger(item.unitPrice) || item.unitPrice < 0) {
        throw new BadRequestException('Item price must be a non-negative amount in centavos');
      }
      if (!Number.isFinite(item.taxRate ?? 0) || (item.taxRate ?? 0) < 0) {
        throw new BadRequestException('Item tax rate must be a non-negative decimal rate');
      }
      if (!Number.isSafeInteger(item.discount ?? 0) || (item.discount ?? 0) < 0) {
        throw new BadRequestException('Item discount must be a non-negative amount in centavos');
      }
      if ((item.discount ?? 0) > item.unitPrice * item.quantity) {
        throw new BadRequestException('Item discount cannot exceed its line subtotal');
      }
    }

    const billableItems = data.items.filter(item => item.type !== 'TIP');
    const subtotal = billableItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    const discountTotal = billableItems.reduce((sum, item) => sum + (item.discount || 0), 0);
    const taxTotal = data.items.reduce((sum, item) => {
      const taxable = Math.max(0, item.unitPrice * item.quantity - (item.discount || 0));
      return sum + Math.round(taxable * (item.taxRate || 0));
    }, 0);
    const tipTotal = data.items
      .filter(item => item.type === 'TIP')
      .reduce((sum, item) => sum + item.unitPrice * item.quantity - (item.discount || 0), 0);
    const total = subtotal - discountTotal + taxTotal + tipTotal;
    const payments = data.payments || [];
    const paidTotal = payments.reduce((sum, payment) => sum + payment.amount, 0);
    if (payments.some(payment => !Number.isSafeInteger(payment.amount) || payment.amount <= 0)) {
      throw new BadRequestException('Payment amounts must be positive whole amounts in centavos');
    }
    if (paidTotal > total) throw new BadRequestException('Payment amount exceeds order total');
    if (payments.some(payment => payment.method === 'CASH') && !data.cashSessionId) {
      throw new BadRequestException('An open cash session is required for cash payments');
    }

    const idempotencyKey = data.idempotencyKey
      ? `${branchId}:${data.idempotencyKey}`
      : undefined;
    if (idempotencyKey && idempotencyKey.length > 191) {
      throw new BadRequestException('Idempotency key is too long');
    }

    const createOrder = async (tx: Prisma.TransactionClient) => {
      if (idempotencyKey) {
        const existing = await tx.idempotencyKey.findUnique({ where: { key: idempotencyKey } });
        if (existing && existing.expiresAt > new Date() && existing.response) {
          return { order: existing.response as unknown as OrderWithPayments, created: false };
        }
        if (existing) {
          await tx.idempotencyKey.delete({ where: { key: idempotencyKey } });
        }
        await tx.idempotencyKey.create({
          data: {
            key: idempotencyKey,
            statusCode: 201,
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          },
        });
      }

      if (payments.some(payment => payment.method === 'CASH')) {
        const cashSession = await tx.cashSession.findFirst({
          where: { id: data.cashSessionId, branchId, status: 'OPEN' },
          select: { id: true },
        });
        if (!cashSession) throw new BadRequestException('No open cash session found for this branch');
      }

      if (data.clientId) {
        const packageIds = data.items
          .filter(item => item.type === 'PACKAGE' && item.packageDefId)
          .map(item => item.packageDefId!);
        if (new Set(packageIds).size !== packageIds.length) {
          throw new BadRequestException('An order cannot contain the same package more than once');
        }
        for (const packageDefId of packageIds) {
          const existingPackage = await tx.clientPackage.findFirst({
            where: {
              clientId: data.clientId,
              packageDefId,
              status: { in: ['ACTIVE', 'FROZEN'] },
            },
            select: { id: true },
          });
          if (existingPackage) throw new BadRequestException('Client already has this package');
        }
      }

      const lastOrder = await tx.order.findFirst({
        where: { branchId },
        orderBy: { code: 'desc' },
        select: { code: true },
      });
      let nextNumber = 1;
      if (lastOrder?.code) {
        const match = lastOrder.code.match(/ORD-(\d+)-(\d+)/);
        if (match) nextNumber = parseInt(match[2]) + 1;
      }
      const dateStr = new Date().toISOString().split('T')[0].replace(/-/g, '');
      const code = `ORD-${dateStr}-${String(nextNumber).padStart(4, '0')}`;

      const order = await tx.order.create({
        data: {
          code,
          branchId,
          clientId: data.clientId,
          appointmentId: data.appointmentId,
          type: data.type,
          subtotal,
          discountTotal,
          taxTotal,
          total,
          balance: total,
          notes: data.notes,
          cashSessionId: data.cashSessionId,
          items: { create: data.items.map((item, i) => {
            const taxable = Math.max(0, item.unitPrice * item.quantity - (item.discount || 0));
            const taxAmount = Math.round(taxable * (item.taxRate || 0));
            return {
              ...item,
              taxAmount,
              lineTotal: taxable + taxAmount,
              sortOrder: i,
            };
          }) },
        },
      });

      for (const payment of payments) {
        const createdPayment = await tx.payment.create({
          data: {
            orderId: order.id,
            method: payment.method,
            amount: payment.amount,
            reference: payment.reference,
            metadata: payment.metadata,
            allocations: { create: [{ orderId: order.id, amount: payment.amount }] },
          },
        });

        if (payment.method === 'CASH') {
          await tx.cashMovement.create({
            data: {
              cashSessionId: data.cashSessionId!,
              type: 'SALE',
              amount: payment.amount,
              reference: createdPayment.id,
              description: `Payment for order ${order.code}`,
            },
          });
        }
      }

      const balance = total - paidTotal;
      const status: OrderStatus = balance === 0 ? 'PAID' : paidTotal > 0 ? 'PARTIAL' : 'OPEN';
      const completedOrder = await tx.order.update({
        where: { id: order.id },
        data: {
          paidTotal,
          balance,
          status,
          paidAt: status === 'PAID' ? new Date() : null,
        },
        include: { items: true, payments: { include: { allocations: true } } },
      });

      if (idempotencyKey) {
        await tx.idempotencyKey.update({
          where: { key: idempotencyKey },
          data: { response: JSON.parse(JSON.stringify(completedOrder)) as Prisma.InputJsonValue },
        });
      }

      return { order: completedOrder, created: true };
    };

    let result: Awaited<ReturnType<typeof createOrder>>;
    try {
      result = await this.prisma.$transaction(createOrder);
    } catch (error) {
      if (
        idempotencyKey &&
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const existing = await this.prisma.idempotencyKey.findUnique({ where: { key: idempotencyKey } });
        if (existing?.response) return existing.response as unknown as OrderWithPayments;
      }
      throw error;
    }

    if (result.created) this.websocketGateway.emitOrderCreated(branchId, result.order);
    return result.order;
  }

  async addItem(orderId: string, branchId: string, data: any) {
    const order = await this.findById(orderId, branchId);
    if (['PAID', 'REFUNDED', 'VOIDED'].includes(order.status)) {
      throw new BadRequestException('Cannot modify completed order');
    }

    const taxable = Math.max(0, data.unitPrice * data.quantity - (data.discount || 0));
    const taxAmount = Math.round(taxable * (data.taxRate || 0));
    const lineTotal = taxable + taxAmount;

    const item = await this.prisma.orderItem.create({
      data: { orderId, ...data, taxAmount, lineTotal },
    });

    await this.recalculateOrder(orderId);
    return item;
  }

  async updateItem(orderId: string, branchId: string, itemId: string, data: any) {
    const order = await this.findById(orderId, branchId);
    if (['PAID', 'REFUNDED', 'VOIDED'].includes(order.status)) {
      throw new BadRequestException('Cannot modify completed order');
    }

    const item = await this.prisma.orderItem.update({
      where: { id: itemId, orderId },
      data: {
        ...data,
        taxAmount: data.unitPrice && data.quantity && data.taxRate !== undefined
          ? Math.round(Math.max(0, data.unitPrice * data.quantity - (data.discount || 0)) * data.taxRate)
          : undefined,
        lineTotal: data.unitPrice && data.quantity
          ? Math.max(0, data.unitPrice * data.quantity - (data.discount || 0)) + Math.round(Math.max(0, data.unitPrice * data.quantity - (data.discount || 0)) * (data.taxRate || 0))
          : undefined,
      },
    });

    await this.recalculateOrder(orderId);
    return item;
  }

  async removeItem(orderId: string, branchId: string, itemId: string) {
    const order = await this.findById(orderId, branchId);
    if (['PAID', 'REFUNDED', 'VOIDED'].includes(order.status)) {
      throw new BadRequestException('Cannot modify completed order');
    }

    await this.prisma.orderItem.delete({ where: { id: itemId, orderId } });
    await this.recalculateOrder(orderId);
  }

  private async recalculateOrder(orderId: string) {
    const items = await this.prisma.orderItem.findMany({ where: { orderId } });
    const billableItems = items.filter(item => item.type !== 'TIP');
    const subtotal = billableItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    const discountTotal = billableItems.reduce((sum, item) => sum + item.discount, 0);
    const taxTotal = billableItems.reduce((sum, item) => sum + item.taxAmount, 0);
    const tipTotal = items.filter(item => item.type === 'TIP').reduce((sum, item) => sum + item.lineTotal, 0);
    const total = subtotal - discountTotal + taxTotal + tipTotal;

    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundException('Order not found');
    const paidTotal = order.paidTotal;
    const balance = total - paidTotal;

    let status: OrderStatus = 'OPEN';
    if (balance <= 0) status = 'PAID';
    else if (paidTotal > 0) status = 'PARTIAL';

    await this.prisma.order.update({
      where: { id: orderId },
      data: { subtotal, discountTotal, taxTotal, total, balance, status },
    });
  }

  async voidOrder(orderId: string, branchId: string, userId: string, reason: string) {
    const order = await this.findById(orderId, branchId);
    if (order.status === 'VOIDED') throw new BadRequestException('Order already voided');
    if (order.status === 'REFUNDED') throw new BadRequestException('Cannot void refunded order');

    return this.prisma.order.update({
      where: { id: orderId },
      data: { status: 'VOIDED', voidedAt: new Date(), voidReason: reason },
    });
  }

  async getReceipt(orderId: string, branchId: string) {
    const order = await this.findById(orderId, branchId);
    const branch = await this.prisma.branch.findUnique({ where: { id: branchId } });
    return { order, branch };
  }
}
