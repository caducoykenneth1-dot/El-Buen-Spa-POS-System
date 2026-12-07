import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { StockMovementType } from '@prisma/client';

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

    const movement = await this.prisma.$transaction(async (tx) => {
      const movement = await tx.stockMovement.create({
        data: { branchId, staffId: userId, ...data },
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