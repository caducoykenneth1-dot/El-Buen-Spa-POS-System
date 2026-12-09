import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { StockMovementType } from '@prisma/client';
import { normalizePagination } from '../../../common/utils/pagination';

@Injectable()
export class StockService {
  constructor(private prisma: PrismaService) {}

  async getStockLevels(branchId: string, query: { lowStock?: boolean }) {
    const where: any = { branchId };
    const stockLevels = await this.prisma.stockLevel.findMany({
      where,
      include: { product: true },
    });

    if (query.lowStock) {
      return stockLevels.filter(sl => sl.product.trackStock && sl.quantity <= sl.minLevel);
    }

    return stockLevels;
  }

  async getMovements(branchId: string, query: {
    dateFrom?: string;
    dateTo?: string;
    type?: StockMovementType;
    productId?: string;
    staffId?: string;
    page?: number;
    limit?: number;
  }) {
    const pagination = normalizePagination(query.page, query.limit, 20);
    const where: any = { branchId };
    if (query.type) where.type = query.type;
    if (query.productId) where.productId = query.productId;
    if (query.staffId) where.staffId = query.staffId;
    if (query.dateFrom || query.dateTo) {
      where.createdAt = {
        ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
        ...(query.dateTo ? { lte: new Date(query.dateTo) } : {}),
      };
    }

    const [data, total] = await Promise.all([
      this.prisma.stockMovement.findMany({
        where,
        include: {
          product: true,
          staff: true,
        },
        orderBy: { createdAt: 'desc' },
        skip: pagination.skip,
        take: pagination.limit,
      }),
      this.prisma.stockMovement.count({ where }),
    ]);

    return {
      data,
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(total / pagination.limit),
    };
  }

  async createMovement(branchId: string, userId: string, data: {
    productId: string;
    type: StockMovementType;
    quantity: number;
    unitCost?: number;
    reference?: string;
    notes?: string;
  }) {
    const product = await this.prisma.product.findFirst({ where: { id: data.productId, branchId } });
    if (!product) throw new NotFoundException('Product not found');
    if (data.type === 'TRANSFER_IN' || data.type === 'TRANSFER_OUT') {
      throw new BadRequestException('Inter-branch transfers are not supported by this stock movement endpoint');
    }

    const staff = await this.prisma.staff.findFirst({
      where: { userId, branchId },
      select: { id: true },
    });

    const movement = await this.prisma.$transaction(async (tx) => {
      const movement = await tx.stockMovement.create({
        data: {
          branchId,
          staffId: staff?.id,
          productId: data.productId,
          type: data.type,
          quantity: data.quantity,
          unitCost: data.unitCost,
          reference: data.reference,
          notes: data.notes,
        },
        include: { product: true, staff: true },
      });

      if (product.trackStock) {
        const stockLevel = await tx.stockLevel.upsert({
          where: { productId_branchId: { productId: data.productId, branchId } },
          create: { productId: data.productId, branchId, quantity: 0, minLevel: 0 },
          update: {},
        });

        const delta = this.getQuantityDelta(data.type, data.quantity);
        const newQuantity = Number(stockLevel.quantity) + delta;

        if (newQuantity < 0) throw new BadRequestException('Insufficient stock');

        await tx.stockLevel.update({
          where: { id: stockLevel.id },
          data: { quantity: newQuantity },
        });
      }

      return movement;
    });

    return movement;
  }

  async adjustStock(branchId: string, userId: string, data: {
    productId: string;
    newQuantity: number;
    reason: string;
  }) {
    const stockLevel = await this.prisma.stockLevel.findUnique({
      where: { productId_branchId: { productId: data.productId, branchId } },
    });

    if (!stockLevel) throw new NotFoundException('Stock level not found');

    const delta = data.newQuantity - Number(stockLevel.quantity);
    const type = delta >= 0 ? 'ADJUST_IN' : 'ADJUST_OUT';

    return this.createMovement(branchId, userId, {
      productId: data.productId,
      type,
      quantity: Math.abs(delta),
      reference: `Adjustment: ${data.reason}`,
      notes: data.reason,
    });
  }

  async receiveStock(branchId: string, userId: string, data: {
    productId: string;
    quantity: number;
    unitCost: number;
    reference?: string;
    notes?: string;
  }) {
    return this.createMovement(branchId, userId, {
      ...data,
      type: 'RECEIVE',
    });
  }

  private getQuantityDelta(type: StockMovementType, quantity: number): number {
    const positiveTypes: StockMovementType[] = ['RECEIVE', 'ADJUST_IN', 'TRANSFER_IN', 'RETURN'];
    const negativeTypes: StockMovementType[] = ['SALE', 'CONSUME', 'ADJUST_OUT', 'TRANSFER_OUT', 'WRITE_OFF'];
    if (positiveTypes.includes(type)) return quantity;
    if (negativeTypes.includes(type)) return -quantity;
    return 0;
  }
}