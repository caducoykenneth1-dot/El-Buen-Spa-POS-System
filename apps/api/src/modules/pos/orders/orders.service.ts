import { Injectable, NotFoundException, BadRequestException, Inject, forwardRef } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { normalizePagination } from '../../../common/utils/pagination';
import { OrderStatus, OrderType, OrderItemType, PaymentMethod, Prisma } from '@prisma/client';
import { WebsocketGateway } from '../../../modules/websocket/websocket.gateway';
import { AuditService } from '../../audit/audit.service';

type OrderWithPayments = Prisma.OrderGetPayload<{
  include: { items: true; payments: { include: { allocations: true } } };
}>;

@Injectable()
export class OrdersService {
  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => WebsocketGateway))
    private websocketGateway: WebsocketGateway,
    private audit: AuditService,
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
      include: {
        client: true,
        items: {
          include: {
            service: true,
            product: {
              select: {
                id: true,
                sku: true,
                name: true,
                description: true,
                category: true,
                unit: true,
                salePrice: true,
                taxRate: true,
                trackStock: true,
                isActive: true,
                barcode: true,
                imageUrl: true,
              },
            },
          },
        },
        payments: true,
        refunds: true,
      },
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
      variantId?: string;
      productId?: string;
      packageDefId?: string;
    }>;
    notes?: string;
    cashSessionId?: string;
    payments?: Array<{
      method: PaymentMethod;
      amount: number;
      reference?: string;
      metadata?: Prisma.InputJsonObject;
    }>;
    idempotencyKey?: string;
  }, allowPriceOverrides = false) {
    if (data.items.length === 0) throw new BadRequestException('Order must contain at least one item');
    const items = await this.normalizeItems(branchId, data.items, allowPriceOverrides);
    for (const item of items) {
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

    const billableItems = items.filter(item => item.type !== 'TIP');
    const subtotal = billableItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    const discountTotal = billableItems.reduce((sum, item) => sum + (item.discount || 0), 0);
    const taxTotal = items.reduce((sum, item) => {
      const taxable = Math.max(0, item.unitPrice * item.quantity - (item.discount || 0));
      return sum + Math.round(taxable * (item.taxRate || 0));
    }, 0);
    const tipTotal = items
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
        const packageIds = items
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
          items: { create: items.map((item, i) => {
            const taxable = Math.max(0, item.unitPrice * item.quantity - (item.discount || 0));
            const taxAmount = Math.round(taxable * (item.taxRate || 0));
            const { variantId: _variantId, ...persistedItem } = item;
            return {
              ...persistedItem,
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

      await this.audit.log({
        action: 'ORDER_CREATED',
        entity: 'ORDER',
        entityId: completedOrder.id,
        before: null,
        after: this.orderAuditSnapshot(completedOrder),
        userId,
        branchId,
      }, tx);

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

  async addItem(orderId: string, branchId: string, userId: string, data: {
    type: OrderItemType;
    name: string;
    quantity: number;
    unitPrice: number;
    discount?: number;
    taxRate?: number;
    serviceId?: string;
    variantId?: string;
    productId?: string;
    packageDefId?: string;
    notes?: string;
  }, allowPriceOverrides = false) {
    const order = await this.findById(orderId, branchId);
    if (['PAID', 'REFUNDED', 'VOIDED'].includes(order.status)) {
      throw new BadRequestException('Cannot modify completed order');
    }

    const [itemData] = await this.normalizeItems(branchId, [data], allowPriceOverrides);
    this.validateOrderItem(itemData);
    const taxable = Math.max(0, itemData.unitPrice * itemData.quantity - (itemData.discount || 0));
    const taxAmount = Math.round(taxable * (itemData.taxRate || 0));
    const lineTotal = taxable + taxAmount;
    const { variantId: _variantId, ...persistedItem } = itemData;

    return this.prisma.$transaction(async (tx) => {
      const item = await tx.orderItem.create({
        data: { orderId, ...persistedItem, taxAmount, lineTotal },
      });

      await this.recalculateOrder(orderId, tx);
      await this.audit.log({
        action: 'ORDER_ITEM_ADDED',
        entity: 'ORDER_ITEM',
        entityId: item.id,
        before: null,
        after: this.orderItemAuditSnapshot(item),
        metadata: { orderId },
        userId,
        branchId,
      }, tx);
      return item;
    });
  }

  async updateItem(orderId: string, branchId: string, userId: string, itemId: string, data: {
    quantity?: number;
    unitPrice?: number;
    discount?: number;
    notes?: string;
  }, allowPriceOverrides = false) {
    const order = await this.findById(orderId, branchId);
    if (['PAID', 'REFUNDED', 'VOIDED'].includes(order.status)) {
      throw new BadRequestException('Cannot modify completed order');
    }
    const currentItem = order.items.find((candidate) => candidate.id === itemId);
    if (!currentItem) throw new NotFoundException('Order item not found');

    let unitPrice = data.unitPrice ?? currentItem.unitPrice;
    let taxRate = Number(currentItem.taxRate);
    if (data.unitPrice !== undefined) {
      const current = {
        type: currentItem.type,
        name: currentItem.name,
        quantity: data.quantity ?? currentItem.quantity,
        unitPrice: data.unitPrice,
        discount: data.discount ?? 0,
        taxRate,
        serviceId: currentItem.serviceId ?? undefined,
        productId: currentItem.productId ?? undefined,
        packageDefId: currentItem.packageDefId ?? undefined,
      };
      const [normalized] = await this.normalizeItems(branchId, [current], allowPriceOverrides);
      unitPrice = normalized.unitPrice;
      taxRate = normalized.taxRate;
    }

    const quantity = data.quantity ?? currentItem.quantity;
    const discount = data.discount ?? currentItem.discount;
    if (!Number.isSafeInteger(quantity) || quantity <= 0) {
      throw new BadRequestException('Item quantity must be a positive whole number');
    }
    if (!Number.isSafeInteger(unitPrice) || unitPrice < 0) {
      throw new BadRequestException('Item price must be a non-negative amount in centavos');
    }
    if (!Number.isSafeInteger(discount) || discount < 0 || discount > unitPrice * quantity) {
      throw new BadRequestException('Item discount must be non-negative and cannot exceed its line subtotal');
    }
    const taxable = Math.max(0, unitPrice * quantity - discount);
    const taxAmount = Math.round(taxable * taxRate);
    const lineTotal = taxable + taxAmount;
    if (order.total - currentItem.lineTotal + lineTotal < order.paidTotal) {
      throw new BadRequestException('Order changes cannot reduce the total below payments already received');
    }

    return this.prisma.$transaction(async (tx) => {
      const item = await tx.orderItem.update({
        where: { id: itemId, orderId },
        data: {
          quantity,
          unitPrice,
          discount,
          taxRate,
          taxAmount,
          lineTotal,
          notes: data.notes,
        },
      });

      await this.recalculateOrder(orderId, tx);
      await this.audit.log({
        action: 'ORDER_ITEM_UPDATED',
        entity: 'ORDER_ITEM',
        entityId: itemId,
        before: this.orderItemAuditSnapshot(currentItem),
        after: this.orderItemAuditSnapshot(item),
        metadata: { orderId },
        userId,
        branchId,
      }, tx);
      return item;
    });
  }

  private async normalizeItems(
    branchId: string,
    items: Array<{
      type: OrderItemType;
      name: string;
      quantity: number;
      unitPrice: number;
      discount?: number;
      taxRate?: number;
      serviceId?: string;
      variantId?: string;
      productId?: string;
      packageDefId?: string;
      notes?: string;
    }>,
    allowPriceOverrides: boolean,
  ) {
    return Promise.all(items.map(async (item) => {
      const referenceCount = [item.serviceId, item.productId, item.packageDefId].filter(Boolean).length;
      if (referenceCount > 1) throw new BadRequestException('An order item can reference only one catalog item');

      let expectedPrice: number | undefined;
      let taxRate = 0;
      let name = item.name;

      if (item.type === 'SERVICE' && item.serviceId) {
        const service = await this.prisma.service.findFirst({
          where: { id: item.serviceId, branchId, isActive: true },
          include: { variants: true },
        });
        if (!service) throw new BadRequestException('Service is unavailable for this branch');
        name = service.name;
        taxRate = Number(service.taxRate);
        expectedPrice = service.basePrice;
        if (item.variantId) {
          const variant = service.variants.find((candidate) => candidate.id === item.variantId);
          if (!variant) throw new BadRequestException('Service variant is unavailable');
          expectedPrice = variant.price;
        }
      } else if (item.type === 'PRODUCT' && item.productId) {
        const product = await this.prisma.product.findFirst({
          where: { id: item.productId, branchId, isActive: true },
          select: { name: true, salePrice: true, taxRate: true },
        });
        if (!product) throw new BadRequestException('Product is unavailable for this branch');
        name = product.name;
        expectedPrice = product.salePrice;
        taxRate = Number(product.taxRate);
      } else if (item.type === 'PACKAGE' && item.packageDefId) {
        const packageDefinition = await this.prisma.packageDefinition.findFirst({
          where: { id: item.packageDefId, branchId, isActive: true },
          select: { name: true, price: true },
        });
        if (!packageDefinition) throw new BadRequestException('Package is unavailable for this branch');
        name = packageDefinition.name;
        expectedPrice = packageDefinition.price;
      } else if (item.type === 'TIP') {
        if (referenceCount !== 0) throw new BadRequestException('Tips cannot reference catalog items');
      } else if (item.type === 'SERVICE' && allowPriceOverrides && referenceCount === 0) {
        taxRate = 0;
      } else if (item.type !== 'DISCOUNT' || !allowPriceOverrides || referenceCount !== 0) {
        throw new BadRequestException('An available catalog item is required');
      }

      if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 1) {
        throw new BadRequestException('Catalog tax rate is invalid');
      }
      if (expectedPrice !== undefined && item.unitPrice !== expectedPrice && !allowPriceOverrides) {
        throw new BadRequestException('Item price does not match the current catalog price');
      }
      if ((item.discount ?? 0) !== 0 && !allowPriceOverrides) {
        throw new BadRequestException('Discount requires approval');
      }

      return {
        ...item,
        name,
        unitPrice: expectedPrice !== undefined && !allowPriceOverrides ? expectedPrice : item.unitPrice,
        taxRate,
        discount: item.discount ?? 0,
      };
    }));
  }

  private validateOrderItem(item: { quantity: number; unitPrice: number; discount?: number }) {
    if (!Number.isSafeInteger(item.quantity) || item.quantity <= 0) {
      throw new BadRequestException('Item quantity must be a positive whole number');
    }
    if (!Number.isSafeInteger(item.unitPrice) || item.unitPrice < 0) {
      throw new BadRequestException('Item price must be a non-negative amount in centavos');
    }
    if (!Number.isSafeInteger(item.discount ?? 0) || (item.discount ?? 0) < 0) {
      throw new BadRequestException('Item discount must be a non-negative amount in centavos');
    }
    if ((item.discount ?? 0) > item.unitPrice * item.quantity) {
      throw new BadRequestException('Item discount cannot exceed its line subtotal');
    }
  }

  async removeItem(orderId: string, branchId: string, userId: string, itemId: string) {
    const order = await this.findById(orderId, branchId);
    if (['PAID', 'REFUNDED', 'VOIDED'].includes(order.status)) {
      throw new BadRequestException('Cannot modify completed order');
    }

    const item = order.items.find((candidate) => candidate.id === itemId);
    if (!item) throw new NotFoundException('Order item not found');
    if (order.total - item.lineTotal < order.paidTotal) {
      throw new BadRequestException('Order changes cannot reduce the total below payments already received');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.orderItem.delete({ where: { id: itemId, orderId } });
      await this.recalculateOrder(orderId, tx);
      await this.audit.log({
        action: 'ORDER_ITEM_REMOVED',
        entity: 'ORDER_ITEM',
        entityId: itemId,
        before: this.orderItemAuditSnapshot(item),
        after: null,
        metadata: { orderId },
        userId,
        branchId,
      }, tx);
    });
  }

  private async recalculateOrder(orderId: string, transaction?: Prisma.TransactionClient) {
    const client = transaction ?? this.prisma;
    const items = await client.orderItem.findMany({ where: { orderId } });
    const billableItems = items.filter(item => item.type !== 'TIP');
    const subtotal = billableItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    const discountTotal = billableItems.reduce((sum, item) => sum + item.discount, 0);
    const taxTotal = billableItems.reduce((sum, item) => sum + item.taxAmount, 0);
    const tipTotal = items.filter(item => item.type === 'TIP').reduce((sum, item) => sum + item.lineTotal, 0);
    const total = subtotal - discountTotal + taxTotal + tipTotal;

    const order = await client.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundException('Order not found');
    const paidTotal = order.paidTotal;
    const balance = total - paidTotal;

    let status: OrderStatus = 'OPEN';
    if (balance <= 0) status = 'PAID';
    else if (paidTotal > 0) status = 'PARTIAL';

    await client.order.update({
      where: { id: orderId },
      data: { subtotal, discountTotal, taxTotal, total, balance, status },
    });
  }

  async voidOrder(orderId: string, branchId: string, userId: string, reason: string) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: { id: orderId, branchId },
        include: { items: true, payments: { include: { allocations: true } } },
      });
      if (!order) throw new NotFoundException('Order not found');
      if (order.status === 'VOIDED') throw new BadRequestException('Order already voided');
      if (order.status === 'REFUNDED') throw new BadRequestException('Cannot void refunded order');

      const updated = await tx.order.update({
        where: { id: orderId },
        data: { status: 'VOIDED', voidedAt: new Date(), voidReason: reason },
      });
      await this.audit.log({
        action: 'ORDER_VOIDED',
        entity: 'ORDER',
        entityId: orderId,
        before: this.orderAuditSnapshot(order),
        after: this.orderAuditSnapshot(updated),
        metadata: { reason },
        userId,
        branchId,
      }, tx);
      return updated;
    });
  }

  private orderAuditSnapshot(order: any) {
    return {
      code: order.code,
      status: order.status,
      subtotal: order.subtotal,
      discountTotal: order.discountTotal,
      taxTotal: order.taxTotal,
      total: order.total,
      paidTotal: order.paidTotal,
      balance: order.balance,
      voidReason: order.voidReason,
      items: order.items?.map((item: any) => ({
        id: item.id,
        type: item.type,
        name: item.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        discount: item.discount,
        taxRate: Number(item.taxRate ?? 0),
        taxAmount: item.taxAmount,
        lineTotal: item.lineTotal,
      })),
      payments: order.payments?.map((payment: any) => ({
        id: payment.id,
        method: payment.method,
        amount: payment.amount,
        allocations: payment.allocations?.map((allocation: any) => ({
          orderId: allocation.orderId,
          amount: allocation.amount,
        })),
      })),
    };
  }

  private orderItemAuditSnapshot(item: any) {
    return {
      id: item.id,
      type: item.type,
      name: item.name,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      discount: item.discount,
      taxRate: Number(item.taxRate ?? 0),
      taxAmount: item.taxAmount,
      lineTotal: item.lineTotal,
      notes: item.notes,
    };
  }

  async getReceipt(orderId: string, branchId: string) {
    const order = await this.findById(orderId, branchId);
    const branch = await this.prisma.branch.findUnique({ where: { id: branchId } });
    return { order, branch };
  }
}
