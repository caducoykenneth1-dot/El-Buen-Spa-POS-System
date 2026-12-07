import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ServicesService {
  constructor(private prisma: PrismaService) {}

  async findAll(branchId: string, query: { category?: string; active?: boolean; page?: number; limit?: number }) {
    const { category, active, page = 1, limit = 50 } = query;
    const where: any = { branchId };
    if (category) where.category = category;
    if (active !== undefined) where.isActive = active;

    const [data, total] = await Promise.all([
      this.prisma.service.findMany({
        where,
        include: { variants: true, consumables: { include: { product: true } }, staff: { include: { staff: true } } },
        orderBy: [{ category: 'asc' }, { name: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.service.count({ where }),
    ]);

    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findById(id: string, branchId: string) {
    const service = await this.prisma.service.findFirst({
      where: { id, branchId },
      include: { variants: true, consumables: { include: { product: true } }, staff: { include: { staff: true } } },
    });
    if (!service) throw new NotFoundException('Service not found');
    return service;
  }

  async create(branchId: string, data: any) {
    const existing = await this.prisma.service.findFirst({ where: { branchId, code: data.code } });
    if (existing) throw new ConflictException('Service code already exists');
    return this.prisma.service.create({ data: { ...data, branchId } });
  }

  async update(id: string, branchId: string, data: any) {
    await this.findById(id, branchId);
    return this.prisma.service.update({ where: { id }, data });
  }

  async delete(id: string, branchId: string) {
    await this.findById(id, branchId);
    return this.prisma.service.update({ where: { id }, data: { isActive: false } });
  }

  async addVariant(serviceId: string, branchId: string, data: any) {
    await this.findById(serviceId, branchId);
    return this.prisma.serviceVariant.create({ data: { serviceId, ...data } });
  }

  async updateVariant(variantId: string, branchId: string, data: any) {
    const variant = await this.prisma.serviceVariant.findFirst({
      where: { id: variantId, service: { branchId } },
    });
    if (!variant) throw new NotFoundException('Variant not found');
    return this.prisma.serviceVariant.update({ where: { id: variantId }, data });
  }

  async addConsumable(serviceId: string, branchId: string, data: { productId: string; quantity: number }) {
    await this.findById(serviceId, branchId);
    const product = await this.prisma.product.findFirst({ where: { id: data.productId, branchId } });
    if (!product) throw new NotFoundException('Product not found');
    return this.prisma.serviceConsumable.create({ data: { serviceId, productId: data.productId, quantity: data.quantity } });
  }

  async getCategories(branchId: string) {
    return this.prisma.service.findMany({
      where: { branchId, isActive: true },
      select: { category: true },
      distinct: ['category'],
    });
  }
}