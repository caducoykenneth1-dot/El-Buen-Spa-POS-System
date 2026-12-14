import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { normalizePagination } from '../../common/utils/pagination';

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
  }, transaction?: Prisma.TransactionClient) {
    const client = transaction ?? this.prisma;
    return client.auditLog.create({
      data: {
        action: data.action,
        entity: data.entity,
        entityId: data.entityId,
        before: data.before === null ? Prisma.JsonNull : data.before,
        after: data.after === null ? Prisma.JsonNull : data.after,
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
    const { entity, entityId, userId, dateFrom, dateTo, page, limit } = query;
    const pagination = normalizePagination(page, limit, 50);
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
        skip: pagination.skip,
        take: pagination.limit,
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return {
      data,
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(total / pagination.limit),
    };
  }

  async getEntityHistory(entity: string, entityId: string, branchId: string) {
    return this.prisma.auditLog.findMany({
      where: { branchId, entity, entityId },
      include: { user: true },
      orderBy: { createdAt: 'desc' },
    });
  }
}