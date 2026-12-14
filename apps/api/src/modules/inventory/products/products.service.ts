import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../../prisma/prisma.service';
import { normalizePagination } from '../../../common/utils/pagination';

@Injectable()
export class ProductsService {
  constructor(private prisma: PrismaService) {}

  async findAll(branchId: string, query: {
    category?: string;
    active?: boolean;
    status?: string;
    search?: string;
    lowStock?: boolean;
    page?: number;
    limit?: number;
  }, includeCosts = false) {
    const { category, active, lowStock, search } = query;
    const where: any = { branchId };
    if (category) where.category = category;
    if (active !== undefined) where.isActive = active;
    else if (query.status?.toUpperCase() === 'ACTIVE') where.isActive = true;
    else if (query.status?.toUpperCase() === 'INACTIVE') where.isActive = false;
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { sku: { contains: search } },
        { barcode: { contains: search } },
      ];
    }

    const pagination = normalizePagination(query.page, query.limit, 20);

    let [products, total] = await Promise.all([
      this.prisma.product.findMany({
      where,
      include: { stock: true },
      orderBy: { name: 'asc' },
        skip: pagination.skip,
        take: pagination.limit,
      }),
      this.prisma.product.count({ where }),
    ]);

    if (lowStock) {
      products = products.filter(p =>
        p.trackStock && p.stock.some(stock => Number(stock.quantity) <= Number(stock.minLevel)),
      );
    }

    return {
      data: products.map((product) => this.toProductDto(product, includeCosts)),
      total: lowStock ? products.length : total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil((lowStock ? products.length : total) / pagination.limit),
    };
  }

  async findById(id: string, branchId: string, includeCosts = false) {
    const product = await this.prisma.product.findFirst({
      where: { id, branchId },
      include: { stock: true, movements: { take: 20, orderBy: { createdAt: 'desc' } } },
    });
    if (!product) throw new NotFoundException('Product not found');
    return this.toProductDto(product, includeCosts);
  }

  async create(branchId: string, data: any) {
    if (typeof data.name !== 'string' || !data.name.trim()) {
      throw new BadRequestException('Product name is required');
    }
    const sku = typeof data.sku === 'string' && data.sku.trim()
      ? data.sku.trim()
      : this.generateSku(data.category, data.name);
    const existing = await this.prisma.product.findFirst({ where: { branchId, sku } });
    if (existing) throw new ConflictException('SKU already exists');

    const product = await this.prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          sku,
          name: data.name,
          description: data.description,
          category: data.category,
          unit: data.unit,
          costPrice: data.costPrice,
          salePrice: data.salePrice,
          taxRate: data.taxRate,
          trackStock: data.trackStock,
          barcode: data.barcode,
          imageUrl: data.imageUrl,
          isActive: data.isActive,
          branchId,
        },
      });

      await tx.stockLevel.create({
        data: {
          productId: created.id,
          branchId,
          quantity: 0,
          minLevel: data.minLevel ?? 0,
          maxLevel: data.maxLevel ?? null,
        },
      });
      return created;
    });

    return this.findById(product.id, branchId, true);
  }

  async update(id: string, branchId: string, data: any) {
    const existingProduct = await this.findById(id, branchId);
    if (typeof data.sku === 'string' && data.sku !== existingProduct.sku) {
      const duplicate = await this.prisma.product.findFirst({
        where: { branchId, sku: data.sku, id: { not: id } },
        select: { id: true },
      });
      if (duplicate) throw new ConflictException('SKU already exists');
    }
    const { minLevel, maxLevel } = data;
    const productData = {
      ...(data.sku !== undefined ? { sku: data.sku } : {}),
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.category !== undefined ? { category: data.category } : {}),
      ...(data.unit !== undefined ? { unit: data.unit } : {}),
      ...(data.costPrice !== undefined ? { costPrice: data.costPrice } : {}),
      ...(data.salePrice !== undefined ? { salePrice: data.salePrice } : {}),
      ...(data.taxRate !== undefined ? { taxRate: data.taxRate } : {}),
      ...(data.trackStock !== undefined ? { trackStock: data.trackStock } : {}),
      ...(data.barcode !== undefined ? { barcode: data.barcode } : {}),
      ...(data.imageUrl !== undefined ? { imageUrl: data.imageUrl } : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
    };
    const product = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.product.update({
        where: { id },
        data: productData,
      });

      if (minLevel !== undefined || maxLevel !== undefined) {
        await tx.stockLevel.upsert({
          where: { productId: id },
          create: {
            productId: id,
            branchId,
            quantity: 0,
            minLevel: minLevel ?? 0,
            maxLevel: maxLevel ?? null,
          },
          update: {
            ...(minLevel !== undefined ? { minLevel } : {}),
            ...(maxLevel !== undefined ? { maxLevel } : {}),
          },
        });
      }

      return updated;
    });
    return this.findById(product.id, branchId, true);
  }

  async delete(id: string, branchId: string) {
    await this.findById(id, branchId);
    return this.prisma.product.update({ where: { id }, data: { isActive: false } });
  }

  private toProductDto<T extends {
    costPrice: unknown;
    sku: string;
    salePrice: unknown;
    taxRate: unknown;
    trackStock: boolean;
    stock: Array<{ quantity: unknown; minLevel: unknown; maxLevel: unknown }>;
    movements?: Array<unknown>;
  }>(product: T, includeCosts: boolean) {
    const { costPrice, movements, ...publicProduct } = product;
    const stockLevel = product.stock[0];
    const stockQuantity = product.trackStock
      ? stockLevel ? Number(stockLevel.quantity) : 0
      : undefined;
    return {
      ...publicProduct,
      ...(includeCosts ? { costPrice, ...(movements ? { movements } : {}) } : {}),
      code: product.sku,
      basePrice: Number(product.salePrice),
      stockQuantity,
      isRetail: true,
      variants: [],
      taxRate: Number(product.taxRate),
      minLevel: stockLevel ? Number(stockLevel.minLevel) : 0,
      minStockLevel: stockLevel ? Number(stockLevel.minLevel) : 0,
      maxLevel: stockLevel?.maxLevel == null ? 0 : Number(stockLevel.maxLevel),
      stockLevel,
    };
  }

  private generateSku(category: string | undefined, name: string) {
    const categoryPrefix = (category || 'PRO').replace(/[^a-z0-9]/gi, '').slice(0, 3).toUpperCase();
    const namePrefix = name.replace(/[^a-z0-9]/gi, '').slice(0, 4).toUpperCase() || 'ITEM';
    return `${categoryPrefix}-${namePrefix}-${randomUUID().slice(0, 8).toUpperCase()}`;
  }
}