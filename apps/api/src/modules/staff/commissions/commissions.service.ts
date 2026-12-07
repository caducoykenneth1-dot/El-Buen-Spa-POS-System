import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { CommissionType, CommissionAppliesTo, CommissionStatus, CutoffStatus } from '@prisma/client';

@Injectable()
export class CommissionsService {
  constructor(private prisma: PrismaService) {}

  async findRules(branchId: string) {
    return this.prisma.commissionRule.findMany({
      where: { branchId, isActive: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createRule(branchId: string, data: any) {
    return this.prisma.commissionRule.create({ data: { ...data, branchId } });
  }

  async updateRule(id: string, branchId: string, data: any) {
    const rule = await this.prisma.commissionRule.findFirst({ where: { id, branchId } });
    if (!rule) throw new NotFoundException('Commission rule not found');
    return this.prisma.commissionRule.update({ where: { id }, data });
  }

  async findEntries(branchId: string, query: { staffId?: string; cutoffId?: string; status?: string }) {
    const where: any = { staff: { branchId } };
    if (query.staffId) where.staffId = query.staffId;
    if (query.cutoffId) where.cutoffId = query.cutoffId;
    if (query.status) where.status = query.status;

    return this.prisma.commissionEntry.findMany({
      where,
      include: { staff: true, rule: true, appointment: true, orderItem: true },
      orderBy: { calculatedAt: 'desc' },
    });
  }

  async calculateCommissions(cutoffId: string, branchId: string) {
    const cutoff = await this.prisma.payrollCutoff.findFirst({ where: { id: cutoffId, branchId } });
    if (!cutoff) throw new NotFoundException('Cutoff not found');
    if (cutoff.status !== 'OPEN') throw new BadRequestException('Cutoff already processed');

    await this.prisma.payrollCutoff.update({ where: { id: cutoffId }, data: { status: 'CALCULATING' } });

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
      for (const aptService of apt.services) {
        if (aptService.status !== 'DONE') continue;

        const applicableRules = rules.filter(rule => {
          if (rule.appliesTo !== 'SERVICE' && rule.appliesTo !== 'ALL') return false;
          if (rule.serviceIds.length && !rule.serviceIds.includes(aptService.serviceId)) return false;
          return true;
        });

        for (const rule of applicableRules) {
          const aptStaff = aptService.staff;
          if (!aptStaff) continue;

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
      }

      if (apt.order) {
        for (const item of apt.order.items) {
          if (item.type === 'PRODUCT') {
            const productRules = rules.filter(r => r.appliesTo === 'PRODUCT' || r.appliesTo === 'ALL');
            for (const rule of productRules) {
              if (rule.productIds.length && !rule.productIds.includes(item.productId!)) continue;
              const amount = this.calculateCommissionAmount(rule, item.unitPrice);
              entries.push({
                staffId: apt.staff[0]?.staffId,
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

  async findCutoffs(branchId: string) {
    return this.prisma.payrollCutoff.findMany({
      where: { branchId },
      include: { approvedBy: true, paidBy: true, entries: true },
      orderBy: { periodStart: 'desc' },
    });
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

    return this.prisma.payrollCutoff.create({
      data: { code, branchId, periodStart: new Date(data.periodStart), periodEnd: new Date(data.periodEnd) },
    });
  }

  async approveCutoff(cutoffId: string, branchId: string, userId: string) {
    const cutoff = await this.prisma.payrollCutoff.findFirst({ where: { id: cutoffId, branchId } });
    if (!cutoff) throw new NotFoundException('Cutoff not found');
    if (cutoff.status !== 'OPEN') throw new BadRequestException('Cutoff not in open status');

    return this.prisma.payrollCutoff.update({
      where: { id: cutoffId },
      data: { status: 'APPROVED', approvedAt: new Date(), approvedById: userId },
    });
  }

  async payCutoff(cutoffId: string, branchId: string, userId: string) {
    const cutoff = await this.prisma.payrollCutoff.findFirst({ where: { id: cutoffId, branchId } });
    if (!cutoff) throw new NotFoundException('Cutoff not found');
    if (cutoff.status !== 'APPROVED') throw new BadRequestException('Cutoff not approved');

    await this.prisma.commissionEntry.updateMany({
      where: { cutoffId, status: 'PENDING' },
      data: { status: 'PAID', paidAt: new Date() },
    });

    return this.prisma.payrollCutoff.update({
      where: { id: cutoffId },
      data: { status: 'PAID', paidAt: new Date(), paidById: userId },
    });
  }
}