import { PrismaService } from '../../../prisma/prisma.service';
import { ProductsService } from './products.service';

describe('ProductsService.findAll', () => {
  it('keeps untracked products available while preserving zero stock for tracked products', async () => {
    const products = [
      {
        id: 'untracked',
        sku: 'RETAIL-1',
        costPrice: 5000,
        salePrice: 12500,
        taxRate: 0,
        trackStock: false,
        stock: [{ quantity: 0, minLevel: 0, maxLevel: null }],
      },
      {
        id: 'tracked',
        sku: 'RETAIL-2',
        costPrice: 10000,
        salePrice: 25000,
        taxRate: 0,
        trackStock: true,
        stock: [{ quantity: 0, minLevel: 2, maxLevel: 10 }],
      },
    ];
    const prisma = {
      product: {
        findMany: jest.fn().mockResolvedValue(products),
        count: jest.fn().mockResolvedValue(products.length),
      },
    } as unknown as PrismaService;
    const service = new ProductsService(prisma);

    const result = await service.findAll('branch-1', { active: true });

    expect(result.data[0]).toMatchObject({
      code: 'RETAIL-1',
      basePrice: 12500,
      trackStock: false,
      minStockLevel: 0,
    });
    expect(result.data[0].stockQuantity).toBeUndefined();
    expect(result.data[1]).toMatchObject({
      code: 'RETAIL-2',
      basePrice: 25000,
      trackStock: true,
      stockQuantity: 0,
      minStockLevel: 2,
    });
    expect(result.data[0]).not.toHaveProperty('costPrice');
  });

  it('only includes product costs and stock movement costs for cost-authorized callers', async () => {
    const product = {
      id: 'tracked',
      sku: 'RETAIL-2',
      costPrice: 10000,
      salePrice: 25000,
      taxRate: 0,
      trackStock: true,
      stock: [{ quantity: 3, minLevel: 2, maxLevel: 10 }],
      movements: [{ unitCost: 9000 }],
    };
    const prisma = {
      product: {
        findFirst: jest.fn().mockResolvedValue(product),
      },
    } as unknown as PrismaService;
    const service = new ProductsService(prisma);

    const cashierProduct = await service.findById('tracked', 'branch-1');
    const managerProduct = await service.findById('tracked', 'branch-1', true);

    expect(cashierProduct).not.toHaveProperty('costPrice');
    expect(cashierProduct).not.toHaveProperty('movements');
    expect(managerProduct).toMatchObject({
      costPrice: 10000,
      movements: [{ unitCost: 9000 }],
    });
  });
});
