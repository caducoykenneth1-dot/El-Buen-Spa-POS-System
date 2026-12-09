import { Injectable, NotFoundException } from '@nestjs/common';
import { ExpenseCategory, PaymentMethod, Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { normalizePagination } from '../../../common/utils/pagination';

interface ExpenseInput {
  date?: string;
  category?: ExpenseCategory;
  description?: string;
  supplier?: string;
  quantity?: number | string | null;
  totalAmount?: number;
  paymentMethod?: PaymentMethod;
  notes?: string;
}

@Injectable()
export class ExpensesService {
  constructor(private prisma: PrismaService) {}

  async findAll(branchId: string, query: {
    dateFrom?: string;
    dateTo?: string;
    category?: ExpenseCategory;
    page?: number;
    limit?: number;
  }) {
    const pagination = normalizePagination(query.page, query.limit, 20);
    const where: Prisma.ExpenseWhereInput = { branchId };
    if (query.category) where.category = query.category;
    if (query.dateFrom || query.dateTo) {
      where.date = {
        ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
        ...(query.dateTo ? { lte: new Date(query.dateTo) } : {}),
      };
    }

    const [data, total] = await Promise.all([
      this.prisma.expense.findMany({
        where,
        include: { createdBy: { select: { id: true, fullName: true } } },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        skip: pagination.skip,
        take: pagination.limit,
      }),
      this.prisma.expense.count({ where }),
    ]);

    return {
      data,
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(total / pagination.limit),
    };
  }

  async findById(id: string, branchId: string) {
    const expense = await this.prisma.expense.findFirst({
      where: { id, branchId },
      include: { createdBy: { select: { id: true, fullName: true } } },
    });
    if (!expense) throw new NotFoundException('Expense not found');
    return expense;
  }

  async getSummary(branchId: string, query: { dateFrom?: string; dateTo?: string }) {
    const where: Prisma.ExpenseWhereInput = { branchId };
    if (query.dateFrom || query.dateTo) {
      where.date = {
        ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
        ...(query.dateTo ? { lte: new Date(query.dateTo) } : {}),
      };
    }

    const [aggregate, groups] = await Promise.all([
      this.prisma.expense.aggregate({ where, _sum: { totalAmount: true }, _count: true }),
      this.prisma.expense.groupBy({
        by: ['category'],
        where,
        _sum: { totalAmount: true },
        _count: true,
      }),
    ]);

    return {
      totalAmount: aggregate._sum.totalAmount ?? 0,
      count: aggregate._count,
      byCategory: groups.map((group) => ({
        category: group.category,
        total: group._sum.totalAmount ?? 0,
        count: group._count,
      })),
    };
  }

  create(branchId: string, userId: string, data: ExpenseInput) {
    return this.prisma.expense.create({
      data: {
        date: new Date(data.date!),
        category: data.category!,
        description: data.description!.trim(),
        supplier: data.supplier || null,
        quantity: data.quantity === undefined || data.quantity === null ? null : new Prisma.Decimal(data.quantity),
        totalAmount: data.totalAmount!,
        paymentMethod: data.paymentMethod!,
        notes: data.notes || null,
        branchId,
        createdById: userId,
      },
    });
  }

  async update(id: string, branchId: string, data: ExpenseInput) {
    await this.findById(id, branchId);
    return this.prisma.expense.update({
      where: { id },
      data: {
        ...(data.date !== undefined ? { date: new Date(data.date) } : {}),
        ...(data.category !== undefined ? { category: data.category } : {}),
        ...(data.description !== undefined ? { description: data.description.trim() } : {}),
        ...(data.supplier !== undefined ? { supplier: data.supplier || null } : {}),
        ...(data.quantity !== undefined
          ? { quantity: data.quantity === null ? null : new Prisma.Decimal(data.quantity) }
          : {}),
        ...(data.totalAmount !== undefined ? { totalAmount: data.totalAmount } : {}),
        ...(data.paymentMethod !== undefined ? { paymentMethod: data.paymentMethod } : {}),
        ...(data.notes !== undefined ? { notes: data.notes || null } : {}),
      },
    });
  }

  async delete(id: string, branchId: string) {
    await this.findById(id, branchId);
    return this.prisma.expense.delete({ where: { id } });
  }
}
