import { Injectable, NotFoundException, BadRequestException, Inject, forwardRef } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { normalizePagination } from '../../../common/utils/pagination';
import { OrderStatus, OrderType, OrderItemType, PaymentMethod } from '@prisma/client';
import { WebsocketGateway } from '../../../modules/websocket/websocket.gateway';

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
    type: OrderType;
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
  }) {
    const subtotal = data.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    const discountTotal = data.items.reduce((sum, item) => sum + (item.discount || 0), 0);
    const taxTotal = data.items.reduce((sum, item) => {
      const taxable = (item.unitPrice - (item.discount || 0)) * item.quantity;
      return sum + Math.round(taxable * (item.taxRate || 0) / 100);
    }, 0);
    const total = subtotal - discountTotal + taxTotal;

    const lastOrder = await this.prisma.order.findFirst({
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

    const order = await this.prisma.order.create({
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
        items: { create: data.items.map((item, i) => ({
          ...item,
          taxAmount: Math.round((item.unitPrice - (item.discount || 0)) * item.quantity * (item.taxRate || 0) / 100),
          lineTotal: (item.unitPrice - (item.discount || 0)) * item.quantity + Math.round((item.unitPrice - (item.discount || 0)) * item.quantity * (item.taxRate || 0) / 100),
          sortOrder: i,
        })) },
      },
      include: { items: true },
    });

    // Emit WebSocket event
    this.websocketGateway.emitOrderCreated(branchId, order);

    return order;
  }

  async addItem(orderId: string, branchId: string, data: any) {
    const order = await this.findById(orderId, branchId);
    if (['PAID', 'REFUNDED', 'VOIDED'].includes(order.status)) {
      throw new BadRequestException('Cannot modify completed order');
    }

    const taxAmount = Math.round((data.unitPrice - (data.discount || 0)) * data.quantity * (data.taxRate || 0) / 100);
    const lineTotal = (data.unitPrice - (data.discount || 0)) * data.quantity + taxAmount;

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
          ? Math.round((data.unitPrice - (data.discount || 0)) * data.quantity * data.taxRate / 100)
          : undefined,
        lineTotal: data.unitPrice && data.quantity
          ? (data.unitPrice - (data.discount || 0)) * data.quantity + Math.round((data.unitPrice - (data.discount || 0)) * data.quantity * (data.taxRate || 0) / 100)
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
    const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    const discountTotal = items.reduce((sum, item) => sum + item.discount, 0);
    const taxTotal = items.reduce((sum, item) => sum + item.taxAmount, 0);
    const total = subtotal - discountTotal + taxTotal;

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