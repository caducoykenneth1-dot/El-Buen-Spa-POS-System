import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { CommissionType, CommissionAppliesTo, CommissionStatus, CutoffStatus } from '@prisma/client';
import { normalizePagination } from '../../../common/utils/pagination';
import { requireStringArray } from '../../../common/utils/string-array';

@Injectable()
export class CommissionsService {
  constructor(private prisma: PrismaService) {}

  async findRules(branchId: string) {
    const rules = await this.prisma.commissionRule.findMany({
      where: { branchId, isActive: true },
      orderBy: { createdAt: 'desc' },
    });
    return rules.map((rule) => this.toRuleDto(rule));
  }

  async createRule(branchId: string, data: any) {
    if (typeof data.name !== 'string' || !data.name.trim()) {
      throw new BadRequestException('Commission rule name is required');
    }
    if (data.value === undefined && data.rate === undefined) {
      throw new BadRequestException('Commission rate is required');
    }
    await this.validateRuleStaffIds(branchId, data.staffIds);
    return this.toRuleDto(await this.prisma.commissionRule.create({
      data: {
        ...this.toRuleInput(data, true),
        name: data.name.trim(),
        type: data.type === CommissionType.FIXED || data.type === CommissionType.TIERED
          ? data.type
          : CommissionType.PERCENTAGE,
        value: data.value ?? Number(data.rate) * 100,
        effectiveFrom: new Date(data.effectiveFrom ?? data.validFrom ?? Date.now()),
        branch: { connect: { id: branchId } },
      },
    }));
  }

  async updateRule(id: string, branchId: string, data: any) {
    const rule = await this.prisma.commissionRule.findFirst({ where: { id, branchId } });
    if (!rule) throw new NotFoundException('Commission rule not found');
    await this.validateRuleStaffIds(branchId, data.staffIds);
    return this.toRuleDto(await this.prisma.commissionRule.update({
      where: { id },
      data: this.toRuleInput(data),
    }));
  }

  async findEntries(branchId: string, query: {
    staffId?: string;
    cutoffId?: string;
    status?: string;
    dateFrom?: string;
    dateTo?: string;
    page?: number;
    limit?: number;
  }) {
    const where: any = { staff: { branchId } };
    if (query.staffId) where.staffId = query.staffId;
    if (query.cutoffId) where.cutoffId = query.cutoffId;
    if (query.status) where.status = query.status;
    if (query.dateFrom || query.dateTo) {
      where.calculatedAt = {
        ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
        ...(query.dateTo ? { lte: this.parseEndDate(query.dateTo) } : {}),
      };
    }

    const pagination = normalizePagination(query.page, query.limit, 20);
    const [entries, total] = await Promise.all([
      this.prisma.commissionEntry.findMany({
        where,
        include: {
          staff: true,
          rule: true,
          appointment: { include: { services: { include: { service: true } } } },
          orderItem: { include: { product: true } },
        },
        orderBy: { calculatedAt: 'desc' },
        skip: pagination.skip,
        take: pagination.limit,
      }),
      this.prisma.commissionEntry.count({ where }),
    ]);

    return {
      data: entries.map((entry) => this.toEntryDto(entry)),
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(total / pagination.limit),
    };
  }

  async getSummary(branchId: string, query: { staffId?: string; dateFrom?: string; dateTo?: string }) {
    const where: any = { staff: { branchId } };
    if (query.staffId) where.staffId = query.staffId;
    if (query.dateFrom || query.dateTo) {
      where.calculatedAt = {
        ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
        ...(query.dateTo ? { lte: this.parseEndDate(query.dateTo) } : {}),
      };
    }

    const groups = await this.prisma.commissionEntry.groupBy({
      by: ['status'],
      where,
      _sum: { amount: true },
      _count: true,
    });

    const summary = {
      totalPending: 0,
      totalApproved: 0,
      totalPaid: 0,
      countPending: 0,
      countApproved: 0,
      countPaid: 0,
    };
    for (const group of groups) {
      if (group.status === CommissionStatus.PENDING) {
        summary.totalPending = group._sum.amount ?? 0;
        summary.countPending = group._count;
      } else if (group.status === CommissionStatus.APPROVED) {
        summary.totalApproved = group._sum.amount ?? 0;
        summary.countApproved = group._count;
      } else if (group.status === CommissionStatus.PAID) {
        summary.totalPaid = group._sum.amount ?? 0;
        summary.countPaid = group._count;
      }
    }
    return summary;
  }

  async calculateCommissions(cutoffId: string, branchId: string) {
    const cutoff = await this.prisma.payrollCutoff.findFirst({ where: { id: cutoffId, branchId } });
    if (!cutoff) throw new NotFoundException('Cutoff not found');
    if (cutoff.status !== 'OPEN') throw new BadRequestException('Cutoff already processed');

    const existingEntries = await this.prisma.commissionEntry.count({ where: { cutoffId } });
    if (existingEntries > 0) throw new BadRequestException('Commissions have already been calculated for this cutoff');
    const lock = await this.prisma.payrollCutoff.updateMany({
      where: { id: cutoffId, branchId, status: 'OPEN' },
      data: { status: 'CALCULATING' },
    });
    if (lock.count !== 1) throw new BadRequestException('Cutoff calculation is already in progress');

    const rules = await this.prisma.commissionRule.findMany({ where: { branchId, isActive: true } });
    const completedAppointments = await this.prisma.appointment.findMany({
      where: {
        branchId,
        status: 'COMPLETED',
        completedAt: { gte: cutoff.periodStart, lte: cutoff.periodEnd },
      },
      include: {
        services: { include: { service: true, staff: true } },
        staff: { include: { staff: true } },
        order: { include: { items: true } },
      },
    });

    const entries = [];

    for (const apt of completedAppointments) {
      const completedAt = apt.completedAt;
      if (!completedAt) continue;
      for (const aptService of apt.services) {
        if (aptService.status !== 'DONE') continue;

        const rule = rules.filter(rule => {
          if (rule.appliesTo !== 'SERVICE' && rule.appliesTo !== 'ALL') return false;
          if (rule.effectiveFrom > completedAt || (rule.effectiveTo && rule.effectiveTo < completedAt)) return false;
          const staffIds = requireStringArray(rule.staffIds);
          const serviceIds = requireStringArray(rule.serviceIds);
          if (staffIds.length && !staffIds.includes(aptService.staff?.id ?? '')) return false;
          if (serviceIds.length && !serviceIds.includes(aptService.serviceId)) return false;
          return true;
        }).sort((a, b) => b.priority - a.priority)[0];

        const aptStaff = aptService.staff;
        if (!aptStaff || !rule) continue;

        const amount = this.calculateCommissionAmount(rule, aptService.price);
        entries.push({
          staffId: aptStaff.id,
          ruleId: rule.id,
          appointmentId: apt.id,
          amount,
          rateSnapshot: rule.value,
          ruleType: rule.type,
          baseAmount: aptService.price,
          status: CommissionStatus.PENDING,
          cutoffId,
        });
      }

      if (apt.order) {
        for (const item of apt.order.items) {
          if (item.type === 'PRODUCT') {
            const productStaffId = apt.staff[0]?.staffId;
            if (!productStaffId) continue;
            const rule = rules.filter(r =>
              (r.appliesTo === 'PRODUCT' || r.appliesTo === 'ALL') &&
              r.effectiveFrom <= completedAt &&
              (!r.effectiveTo || r.effectiveTo >= completedAt) &&
              (!requireStringArray(r.staffIds).length || requireStringArray(r.staffIds).includes(productStaffId)),
            ).filter((candidate) =>
              !requireStringArray(candidate.productIds).length || requireStringArray(candidate.productIds).includes(item.productId ?? ''),
            ).sort((a, b) => b.priority - a.priority)[0];
            if (!rule) continue;
            const amount = this.calculateCommissionAmount(rule, item.unitPrice);
            entries.push({
              staffId: productStaffId,
              ruleId: rule.id,
              orderItemId: item.id,
              amount,
              rateSnapshot: rule.value,
              ruleType: rule.type,
              baseAmount: item.unitPrice,
              status: CommissionStatus.PENDING,
              cutoffId,
            });
          }
        }
      }
    }

    if (entries.length > 0) {
      await this.prisma.commissionEntry.createMany({ data: entries });
    }

    const totalAmount = entries.reduce((sum, e) => sum + e.amount, 0);
    await this.prisma.payrollCutoff.update({
      where: { id: cutoffId },
      data: { totalAmount, entryCount: entries.length, status: 'OPEN' },
    });

    return { entriesCreated: entries.length, totalAmount };
  }

  private calculateCommissionAmount(rule: any, baseAmount: number): number {
    switch (rule.type) {
      case 'PERCENTAGE':
        return Math.round(baseAmount * Number(rule.value) / 100);
      case 'FIXED':
        return Number(rule.value);
      case 'TIERED':
        return Math.round(baseAmount * Number(rule.value) / 100);
      default:
        return 0;
    }
  }

  private toRuleInput(data: any, create = false) {
    const appliesToByType: Record<string, CommissionAppliesTo> = {
      SERVICE: 'SERVICE',
      PRODUCT: 'PRODUCT',
      PACKAGE: 'PACKAGE',
      GLOBAL: 'ALL',
    };
    const appliesTo = data.appliesTo ?? appliesToByType[data.type] ?? 'ALL';

    return {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.description !== undefined ? { description: data.description || null } : {}),
      ...(data.type === 'PERCENTAGE' || data.type === 'FIXED' || data.type === 'TIERED'
        ? { type: data.type as CommissionType }
        : { type: CommissionType.PERCENTAGE }),
      ...(data.value !== undefined || data.rate !== undefined
        ? { value: data.value ?? Number(data.rate) * 100 }
        : {}),
      ...(data.minRevenue !== undefined || data.minAmount !== undefined
        ? { minRevenue: data.minRevenue ?? data.minAmount }
        : {}),
      ...(data.maxRevenue !== undefined || data.maxAmount !== undefined
        ? { maxRevenue: data.maxRevenue ?? data.maxAmount }
        : {}),
      ...(data.appliesTo !== undefined || data.type !== undefined
        ? { appliesTo: appliesTo as CommissionAppliesTo }
        : {}),
      ...(data.serviceIds !== undefined ? { serviceIds: data.serviceIds } : {}),
      ...(data.productIds !== undefined ? { productIds: data.productIds } : {}),
      ...(data.staffIds !== undefined ? { staffIds: data.staffIds } : {}),
      ...(data.priority !== undefined ? { priority: data.priority } : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      ...(data.effectiveFrom !== undefined || data.validFrom !== undefined
        ? { effectiveFrom: new Date(data.effectiveFrom ?? data.validFrom) }
        : create ? { effectiveFrom: new Date() } : {}),
      ...(create && data.serviceIds === undefined ? { serviceIds: [] } : {}),
      ...(create && data.productIds === undefined ? { productIds: [] } : {}),
      ...(create && data.staffIds === undefined ? { staffIds: [] } : {}),
      ...(data.effectiveTo !== undefined || data.validTo !== undefined
        ? { effectiveTo: (data.effectiveTo ?? data.validTo) ? new Date(data.effectiveTo ?? data.validTo) : null }
        : {}),
    };
  }

  private toRuleDto(rule: any) {
    return {
      ...rule,
      type: rule.appliesTo === 'ALL' ? 'GLOBAL' : rule.appliesTo,
      rate: Number(rule.value) / 100,
      appliesToAll: rule.appliesTo === 'ALL',
      minAmount: rule.minRevenue,
      maxAmount: rule.maxRevenue,
      validFrom: rule.effectiveFrom,
      validTo: rule.effectiveTo,
    };
  }

  private async validateRuleStaffIds(branchId: string, staffIds?: string[]) {
    if (!staffIds || staffIds.length === 0) return;
    const staff = await this.prisma.staff.findMany({
      where: { id: { in: staffIds }, branchId },
      select: { id: true },
    });
    if (staff.length !== new Set(staffIds).size) {
      throw new BadRequestException('Commission rule contains an invalid staff member');
    }
  }

  private toEntryDto(entry: any) {
    const appointmentService = entry.appointment?.services?.[0];
    return {
      ...entry,
      serviceId: appointmentService?.serviceId,
      service: appointmentService?.service,
      productId: entry.orderItem?.productId,
      product: entry.orderItem?.product,
      commissionRuleId: entry.ruleId,
      date: entry.calculatedAt,
      rate: Number(entry.rateSnapshot) / 100,
      commissionAmount: entry.amount,
      payrollCutoffId: entry.cutoffId,
    };
  }

  async findCutoffs(branchId: string, query: { status?: string; page?: number; limit?: number }) {
    const pagination = normalizePagination(query.page, query.limit, 20);
    const where: any = { branchId };
    if (query.status) where.status = query.status === 'CLOSED' ? 'APPROVED' : query.status;
    const [cutoffs, total] = await Promise.all([
      this.prisma.payrollCutoff.findMany({
        where,
        include: {
          approvedBy: true,
          paidBy: true,
          entries: { select: { amount: true, status: true } },
        },
        orderBy: { periodStart: 'desc' },
        skip: pagination.skip,
        take: pagination.limit,
      }),
      this.prisma.payrollCutoff.count({ where }),
    ]);

    return {
      data: cutoffs.map((cutoff) => this.toCutoffDto(cutoff)),
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(total / pagination.limit),
    };
  }

  async createCutoff(branchId: string, data: { periodStart: string; periodEnd: string }) {
    const lastCutoff = await this.prisma.payrollCutoff.findFirst({
      where: { branchId },
      orderBy: { code: 'desc' },
      select: { code: true },
    });
    let nextNumber = 1;
    if (lastCutoff?.code) {
      const match = lastCutoff.code.match(/PC-(\d+)/);
      if (match) nextNumber = parseInt(match[1]) + 1;
    }
    const code = `PC-${String(nextNumber).padStart(4, '0')}`;

    return this.toCutoffDto(await this.prisma.payrollCutoff.create({
      data: {
        code,
        branchId,
        periodStart: new Date(data.periodStart),
        periodEnd: this.parseEndDate(data.periodEnd),
      },
    }));
  }

  async approveCutoff(cutoffId: string, branchId: string, userId: string) {
    const cutoff = await this.prisma.payrollCutoff.findFirst({ where: { id: cutoffId, branchId } });
    if (!cutoff) throw new NotFoundException('Cutoff not found');
    if (cutoff.status !== 'OPEN') throw new BadRequestException('Cutoff not in open status');

    const [, updated] = await this.prisma.$transaction([
      this.prisma.commissionEntry.updateMany({
        where: { cutoffId, status: 'PENDING' },
        data: { status: 'APPROVED', approvedAt: new Date() },
      }),
      this.prisma.payrollCutoff.update({
        where: { id: cutoffId },
        data: { status: 'APPROVED', approvedAt: new Date(), approvedById: userId },
      }),
    ]);
    return this.toCutoffDto(updated);
  }

  async payCutoff(cutoffId: string, branchId: string, userId: string) {
    const cutoff = await this.prisma.payrollCutoff.findFirst({ where: { id: cutoffId, branchId } });
    if (!cutoff) throw new NotFoundException('Cutoff not found');
    if (cutoff.status !== 'APPROVED') throw new BadRequestException('Cutoff not approved');

    const now = new Date();
    const [, updated] = await this.prisma.$transaction([
      this.prisma.commissionEntry.updateMany({
        where: { cutoffId, status: 'APPROVED' },
        data: { status: 'PAID', paidAt: now },
      }),
      this.prisma.payrollCutoff.update({
        where: { id: cutoffId },
        data: { status: 'PAID', paidAt: now, paidById: userId },
      }),
    ]);
    return this.toCutoffDto(updated);
  }

  private toCutoffDto(cutoff: any) {
    const entries = cutoff.entries ?? [];
    return {
      ...cutoff,
      name: cutoff.code,
      status: cutoff.status === 'APPROVED' ? 'CLOSED' : cutoff.status,
      totalCommission: cutoff.totalAmount,
      totalApproved: entries
        .filter((entry: any) => entry.status === 'APPROVED')
        .reduce((total: number, entry: any) => total + entry.amount, 0),
      totalPaid: entries
        .filter((entry: any) => entry.status === 'PAID')
        .reduce((total: number, entry: any) => total + entry.amount, 0),
      _count: { commissionEntries: cutoff.entryCount },
    };
  }

  private parseEndDate(value: string) {
    return /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Date(`${value}T23:59:59.999Z`)
      : new Date(value);
  }
}