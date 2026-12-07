import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class ProductsService {
  constructor(private prisma: PrismaService) {}

  async findAll(branchId: string, query: { category?: string; active?: boolean; lowStock?: boolean }) {
    const { category, active, lowStock } = query;
    const where: any = { branchId };
    if (category) where.category = category;
    if (active !== undefined) where.isActive = active;

    let products = await this.prisma.product.findMany({
      where,
      include: { stock: true },
      orderBy: { name: 'asc' },
    });

    if (lowStock) {
      products = products.filter(p =>
        p.trackStock && p.stock.some(stock => Number(stock.quantity) <= Number(stock.minLevel)),
      );
    }

    return products;
  }

  async findById(id: string, branchId: string) {
    const product = await this.prisma.product.findFirst({
      where: { id, branchId },
      include: { stock: true, movements: { take: 20, orderBy: { createdAt: 'desc' } } },
    });
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  async create(branchId: string, data: any) {
    const existing = await this.prisma.product.findFirst({ where: { branchId, sku: data.sku } });
    if (existing) throw new ConflictException('SKU already exists');

    const product = await this.prisma.product.create({
      data: { ...data, branchId },
    });

    await this.prisma.stockLevel.create({
      data: { productId: product.id, branchId, quantity: 0, minLevel: data.minLevel || 0 },
    });

    return product;
  }

  async update(id: string, branchId: string, data: any) {
    await this.findById(id, branchId);
    return this.prisma.product.update({ where: { id }, data });
  }

  async delete(id: string, branchId: string) {
    await this.findById(id, branchId);
    return this.prisma.product.update({ where: { id }, data: { isActive: false } });
  }
}