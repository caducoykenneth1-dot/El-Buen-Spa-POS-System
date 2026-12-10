import { PrismaService } from '../../prisma/prisma.service';
import { ServicesService } from './services.service';

describe('ServicesService.findAll', () => {
  it('uses safe pagination defaults when page and limit are omitted', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const count = jest.fn().mockResolvedValue(0);
    const prisma = { service: { findMany, count } } as unknown as PrismaService;
    const service = new ServicesService(prisma);

    await service.findAll('branch-1', {});

    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 0, take: 50 }));
  });

  it('accepts numeric query-string pagination values', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const count = jest.fn().mockResolvedValue(0);
    const prisma = { service: { findMany, count } } as unknown as PrismaService;
    const service = new ServicesService(prisma);

    await service.findAll('branch-1', { page: '3', limit: '25' });

    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 50, take: 25 }));
  });
});
