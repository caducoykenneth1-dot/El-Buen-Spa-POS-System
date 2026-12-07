import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AuditService {
  constructor(private prisma: PrismaService) {}

  async log(data: {
    action: string;
    entity: string;
    entityId: string;
    before?: any;
    after?: any;
    metadata?: any;
    userId?: string;
    branchId: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return this.prisma.auditLog.create({
      data: {
        action: data.action,
        entity: data.entity,
        entityId: data.entityId,
        before: data.before,
        after: data.after,
        metadata: data.metadata,
        userId: data.userId,
        branchId: data.branchId,
        ipAddress: data.ipAddress,
        userAgent: data.userAgent,
      },
    });
  }

  async findAll(branchId: string, query: {
    entity?: string;
    entityId?: string;
    userId?: string;
    dateFrom?: string;
    dateTo?: string;
    page?: number;
    limit?: number;
  }) {
    const { entity, entityId, userId, dateFrom, dateTo, page = 1, limit = 50 } = query;
    const where: any = { branchId };
    if (entity) where.entity = entity;
    if (entityId) where.entityId = entityId;
    if (userId) where.userId = userId;
    if (dateFrom || dateTo) {
      where.createdAt = {};
      if (dateFrom) where.createdAt.gte = new Date(dateFrom);
      if (dateTo) where.createdAt.lte = new Date(dateTo);
    }

    const [data, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        include: { user: true },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async getEntityHistory(entity: string, entityId: string, branchId: string) {
    return this.prisma.auditLog.findMany({
      where: { branchId, entity, entityId },
      include: { user: true },
      orderBy: { createdAt: 'desc' },
    });
  }
}