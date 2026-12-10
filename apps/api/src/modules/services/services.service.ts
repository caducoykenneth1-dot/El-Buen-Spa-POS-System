import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateServiceDto,
  CreateServiceVariantDto,
  UpdateServiceDto,
  UpdateServiceVariantDto,
} from './services.dto';

@Injectable()
export class ServicesService {
  constructor(private prisma: PrismaService) {}

  async findAll(branchId: string, query: { category?: string; active?: boolean; page?: number | string; limit?: number | string }) {
    const { category, active } = query;
    const requestedPage = Number(query.page);
    const requestedLimit = Number(query.limit);
    const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
    const limit = Number.isSafeInteger(requestedLimit) && requestedLimit > 0 ? requestedLimit : 50;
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

  async create(branchId: string, data: CreateServiceDto) {
    const existing = await this.prisma.service.findFirst({ where: { branchId, code: data.code } });
    if (existing) throw new ConflictException('Service code already exists');
    return this.prisma.service.create({ data: { ...data, branchId } });
  }

  async update(id: string, branchId: string, data: UpdateServiceDto) {
    const service = await this.findById(id, branchId);
    if (data.code && data.code !== service.code) {
      const duplicate = await this.prisma.service.findFirst({
        where: { branchId, code: data.code },
      });
      if (duplicate) throw new ConflictException('Service code already exists');
    }
    return this.prisma.service.update({ where: { id }, data });
  }

  async delete(id: string, branchId: string) {
    await this.findById(id, branchId);
    return this.prisma.service.update({ where: { id }, data: { isActive: false } });
  }

  async addVariant(serviceId: string, branchId: string, data: CreateServiceVariantDto) {
    await this.findById(serviceId, branchId);
    return this.prisma.$transaction(async (transaction) => {
      if (data.isDefault) {
        await transaction.serviceVariant.updateMany({
          where: { serviceId, isDefault: true },
          data: { isDefault: false },
        });
      }
      return transaction.serviceVariant.create({ data: { ...data, serviceId } });
    });
  }

  async updateVariant(variantId: string, branchId: string, data: UpdateServiceVariantDto) {
    const variant = await this.prisma.serviceVariant.findFirst({
      where: { id: variantId, service: { branchId } },
    });
    if (!variant) throw new NotFoundException('Variant not found');
    return this.prisma.$transaction(async (transaction) => {
      if (data.isDefault) {
        await transaction.serviceVariant.updateMany({
          where: { serviceId: variant.serviceId, isDefault: true, id: { not: variantId } },
          data: { isDefault: false },
        });
      }
      return transaction.serviceVariant.update({ where: { id: variantId }, data });
    });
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