import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { requireStringArray } from '../../common/utils/string-array';
import { normalizeAttendanceStatus } from '../staff/attendance/attendance-state';
import {
  IncidentType,
  CommissionStatus,
  AttendanceStatus,
  OrderStatus,
  PaymentMethod,
  Prisma,
} from '@prisma/client';
import { subDays, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, subWeeks, subMonths } from 'date-fns';

interface DateRange {
  from: Date;
  to: Date;
}

@Injectable()
export class TherapistProfileService {
  constructor(private prisma: PrismaService) {}

  parseDateRange(query: { preset?: string; from?: string; to?: string }): DateRange {
    const now = new Date();
    let from: Date;
    let to: Date;

    if (query.preset && query.preset !== 'custom') {
      switch (query.preset) {
        case 'today':
          from = startOfDay(now);
          to = endOfDay(now);
          break;
        case 'week':
          from = startOfWeek(now, { weekStartsOn: 1 });
          to = endOfWeek(now, { weekStartsOn: 1 });
          break;
        case 'month':
          from = startOfMonth(now);
          to = endOfMonth(now);
          break;
        case 'quarter':
          from = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);
          to = endOfMonth(new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3 + 2));
          break;
        case 'year':
          from = new Date(now.getFullYear(), 0, 1);
          to = new Date(now.getFullYear(), 11, 31, 23, 59, 59);
          break;
        default:
          from = startOfMonth(now);
          to = endOfMonth(now);
      }
    } else {
      from = query.from ? new Date(query.from) : startOfMonth(now);
      to = query.to ? endOfDay(new Date(query.to)) : endOfMonth(now);
    }

    return { from, to };
  }

  getPreviousPeriod(range: DateRange): DateRange {
    const diffMs = range.to.getTime() - range.from.getTime();
    return {
      from: new Date(range.from.getTime() - diffMs),
      to: new Date(range.from.getTime() - 1),
    };
  }

  async getProfile(branchId: string, staffId: string, query: { preset?: string; from?: string; to?: string }) {
    const staff = await this.prisma.staff.findFirst({
      where: { id: staffId, branchId, isActive: true },
      include: { user: true },
    });

    if (!staff) throw new NotFoundException('Therapist not found');

    const range = this.parseDateRange(query);
    const prevRange = this.getPreviousPeriod(range);

    const [
      attendance,
      incidents,
      sessions,
      commissions,
      appointments,
    ] = await Promise.all([
      this.getAttendance(branchId, staffId, range),
      this.getIncidents(branchId, staffId, range),
      this.getSessions(branchId, staffId, range),
      this.getCommissions(branchId, staffId, range),
      this.getAppointments(branchId, staffId, range),
    ]);

    const performance = await this.calculatePerformance(branchId, staffId, range, prevRange);

    return {
      staff: {
        id: staff.id,
        employeeCode: staff.employeeCode,
        fullName: staff.fullName,
        phone: staff.phone,
        email: staff.email,
        hireDate: staff.hireDate,
        role: staff.role,
        rotationPosition: staff.rotationPosition,
        user: staff.user ? { email: staff.user.email, lastLoginAt: staff.user.lastLoginAt } : null,
      },
      attendance,
      incidents,
      sessions,
      commissions,
      appointments,
      performance,
    };
  }

  async getAttendance(branchId: string, staffId: string, range: DateRange) {
    await this.assertStaffInBranch(branchId, staffId);
    const records = await this.prisma.attendance.findMany({
      where: {
        staffId,
        staff: { branchId },
        date: { gte: range.from, lte: range.to },
      },
      orderBy: { date: 'desc' },
    }).then((attendance) => attendance.map((record) => ({
      ...record,
      status: normalizeAttendanceStatus(record.status, record.timeIn),
    })));

    const summary = {
      totalDays: records.length,
      present: records.filter(r => r.status === 'PRESENT').length,
      late: records.filter(r => r.status === 'LATE').length,
      absent: records.filter(r => r.status === 'ABSENT').length,
      halfDay: records.filter(r => r.status === 'HALF_DAY').length,
      onLeave: records.filter(r => r.status === 'ON_LEAVE').length,
      totalHours: records.reduce((sum, r) => {
        if (r.timeIn && r.timeOut) {
          return sum + (r.timeOut.getTime() - r.timeIn.getTime()) / 3600000;
        }
        return sum;
      }, 0),
    };

    return { records, summary };
  }

  async getIncidents(branchId: string, staffId: string, range: DateRange) {
    await this.assertStaffInBranch(branchId, staffId);
    const records = await this.prisma.workplaceIncident.findMany({
      where: {
        staffId,
        branchId,
        date: { gte: range.from, lte: range.to },
      },
      include: { createdBy: { select: { fullName: true } } },
      orderBy: { date: 'desc' },
    });

    const byType = {
      MISHAP: records.filter(r => r.type === 'MISHAP').length,
      COMPLAINT: records.filter(r => r.type === 'COMPLAINT').length,
      COMMENDATION: records.filter(r => r.type === 'COMMENDATION').length,
    };

    return { records, byType };
  }

  async getSessions(branchId: string, staffId: string, range: DateRange) {
    await this.assertStaffInBranch(branchId, staffId);
    const records = await this.prisma.session.findMany({
      where: {
        staffId,
        branchId,
        startTime: { gte: range.from, lte: range.to },
      },
      include: {
        appointment: {
          include: {
            client: { select: { firstName: true, lastName: true } },
            services: { include: { service: { select: { name: true } } } },
          },
        },
      },
      orderBy: { startTime: 'desc' },
    });

    const completed = records.filter(r => r.status === 'COMPLETED');
    const totalDuration = completed.reduce((sum, r) => sum + r.elapsedSeconds, 0);
    const totalOvertime = completed.reduce((sum, r) => sum + r.overtimeSeconds, 0);

    return {
      records,
      summary: {
        totalSessions: records.length,
        completed: completed.length,
        totalHours: totalDuration / 3600,
        overtimeHours: totalOvertime / 3600,
        avgDuration: completed.length ? totalDuration / completed.length / 60 : 0,
      },
    };
  }

  async getCommissions(branchId: string, staffId: string, range: DateRange) {
    await this.assertStaffInBranch(branchId, staffId);
    const records = await this.prisma.commissionEntry.findMany({
      where: {
        staffId,
        staff: { branchId },
        calculatedAt: { gte: range.from, lte: range.to },
      },
      include: {
        rule: { select: { name: true, type: true, value: true } },
        appointment: { select: { code: true } },
        orderItem: { select: { name: true, lineTotal: true } },
      },
      orderBy: { calculatedAt: 'desc' },
    });

    const byStatus = {
      PENDING: records.filter(r => r.status === 'PENDING').reduce((s, r) => s + r.amount, 0),
      APPROVED: records.filter(r => r.status === 'APPROVED').reduce((s, r) => s + r.amount, 0),
      PAID: records.filter(r => r.status === 'PAID').reduce((s, r) => s + r.amount, 0),
      VOIDED: records.filter(r => r.status === 'VOIDED').reduce((s, r) => s + r.amount, 0),
    };

    const total = records.reduce((s, r) => s + r.amount, 0);

    return { records, byStatus, total };
  }

  async getAppointments(branchId: string, staffId: string, range: DateRange) {
    await this.assertStaffInBranch(branchId, staffId);
    const records = await this.prisma.appointment.findMany({
      where: {
        branchId,
        staff: { some: { staffId } },
        startTime: { gte: range.from, lte: range.to },
      },
      include: {
        client: { select: { firstName: true, lastName: true } },
        services: { include: { service: { select: { name: true } } } },
      },
      orderBy: { startTime: 'desc' },
    });

    const byStatus = records.reduce((acc, a) => {
      acc[a.status] = (acc[a.status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    return { records, byStatus, total: records.length };
  }

  async calculatePerformance(branchId: string, staffId: string, current: DateRange, previous: DateRange) {
    await this.assertStaffInBranch(branchId, staffId);
    const [currentSessions, prevSessions, currentRevenue, prevRevenue] = await Promise.all([
      this.prisma.session.count({
        where: { staffId, branchId, startTime: { gte: current.from, lte: current.to }, status: 'COMPLETED' },
      }),
      this.prisma.session.count({
        where: { staffId, branchId, startTime: { gte: previous.from, lte: previous.to }, status: 'COMPLETED' },
      }),
      this.calculateRevenue(branchId, staffId, current),
      this.calculateRevenue(branchId, staffId, previous),
    ]);

    const currentCommissions = await this.prisma.commissionEntry.aggregate({
      where: { staffId, staff: { branchId }, calculatedAt: { gte: current.from, lte: current.to }, status: { in: ['APPROVED', 'PAID'] } },
      _sum: { amount: true },
    });

    const prevCommissions = await this.prisma.commissionEntry.aggregate({
      where: { staffId, staff: { branchId }, calculatedAt: { gte: previous.from, lte: previous.to }, status: { in: ['APPROVED', 'PAID'] } },
      _sum: { amount: true },
    });

    const pctChange = (curr: number, prev: number) => prev === 0 ? (curr > 0 ? 100 : 0) : ((curr - prev) / prev) * 100;

    return {
      sessions: { current: currentSessions, previous: prevSessions, change: pctChange(currentSessions, prevSessions) },
      revenue: { current: currentRevenue, previous: prevRevenue, change: pctChange(currentRevenue, prevRevenue) },
      commissions: { current: currentCommissions._sum.amount || 0, previous: prevCommissions._sum.amount || 0, change: pctChange(currentCommissions._sum.amount || 0, prevCommissions._sum.amount || 0) },
      period: { current: { from: current.from, to: current.to }, previous: { from: previous.from, to: previous.to } },
    };
  }

  private async calculateRevenue(branchId: string, staffId: string, range: DateRange): Promise<number> {
    const orderItems = await this.prisma.orderItem.findMany({
      where: {
        commissionEntries: { some: { staffId, calculatedAt: { gte: range.from, lte: range.to } } },
        order: { branchId, status: { in: ['PAID', 'PARTIAL'] } },
      },
      select: { lineTotal: true },
    });
    return orderItems.reduce((sum, item) => sum + item.lineTotal, 0);
  }

  async getIncidentsList(branchId: string, staffId: string) {
    await this.assertStaffInBranch(branchId, staffId);
    return this.prisma.workplaceIncident.findMany({
      where: { staffId, branchId },
      include: { createdBy: { select: { fullName: true } } },
      orderBy: { date: 'desc' },
    });
  }

  async createIncident(branchId: string, staffId: string, userId: string, data: { type: IncidentType; description: string; date: string }) {
    const staff = await this.prisma.staff.findFirst({ where: { id: staffId, branchId } });
    if (!staff) throw new NotFoundException('Therapist not found');

    return this.prisma.workplaceIncident.create({
      data: {
        type: data.type,
        description: data.description,
        date: new Date(data.date),
        staffId,
        branchId,
        createdById: userId,
      },
      include: { createdBy: { select: { fullName: true } } },
    });
  }

  async getPayslipData(branchId: string, staffId: string, periodStart: string, periodEnd: string) {
    const staff = await this.prisma.staff.findFirst({ where: { id: staffId, branchId } });
    if (!staff) throw new NotFoundException('Therapist not found');

    const range = { from: new Date(periodStart), to: endOfDay(new Date(periodEnd)) };

    const [attendance, sessions, commissions, appointments] = await Promise.all([
      this.getAttendance(branchId, staffId, range),
      this.getSessions(branchId, staffId, range),
      this.getCommissions(branchId, staffId, range),
      this.getAppointments(branchId, staffId, range),
    ]);

    // Calculate earnings
    const baseSalary = 1500000; // ₱15,000 default - should come from staff profile
    const commissionEarnings = commissions.byStatus.APPROVED + commissions.byStatus.PAID;
    const totalEarnings = baseSalary + commissionEarnings;

    // Deductions (PhilPhil, SSS, PagIBIG - placeholders)
    const philhealth = Math.round(totalEarnings * 0.04);
    const sss = Math.round(totalEarnings * 0.045);
    const pagibig = Math.round(totalEarnings * 0.02);
    const totalDeductions = philhealth + sss + pagibig;
    const netPay = totalEarnings - totalDeductions;

    // Build dynamic rows
    const earningsRows = [
      { label: 'Basic Salary', amount: baseSalary, type: 'earning', order: 1, editable: true },
      { label: 'Commission Earnings', amount: commissionEarnings, type: 'earning', order: 2, editable: false },
      ...(commissions.records
        .filter(c => c.status === 'APPROVED' || c.status === 'PAID')
        .map((c, i) => ({
          label: `Commission: ${c.appointment?.code || c.orderItem?.name || 'Order'}`,
          amount: c.amount,
          type: 'earning',
          order: 10 + i,
          editable: false,
        }))),
    ];

    const deductionRows = [
      { label: 'PhilHealth (4%)', amount: philhealth, type: 'deduction', order: 1, editable: true },
      { label: 'SSS (4.5%)', amount: sss, type: 'deduction', order: 2, editable: true },
      { label: 'Pag-IBIG (2%)', amount: pagibig, type: 'deduction', order: 3, editable: true },
    ];

    return {
      staff: { id: staff.id, employeeCode: staff.employeeCode, fullName: staff.fullName },
      period: { start: periodStart, end: periodEnd },
      attendance: attendance.summary,
      sessions: sessions.summary,
      appointments: appointments.total,
      earnings: earningsRows,
      deductions: deductionRows,
      totals: {
        grossEarnings: totalEarnings,
        totalDeductions,
        netPay,
      },
      generatedAt: new Date().toISOString(),
    };
  }

  async generatePayslipPdf(branchId: string, staffId: string, periodStart: string, periodEnd: string, customRows?: any[]) {
    const data = await this.getPayslipData(branchId, staffId, periodStart, periodEnd);

    // If custom rows provided, use them instead of calculated
    if (customRows && customRows.length > 0) {
      const earnings = customRows.filter(r => r.type === 'earning');
      const deductions = customRows.filter(r => r.type === 'deduction');
      const grossEarnings = earnings.reduce((s, r) => s + r.amount, 0);
      const totalDeductions = deductions.reduce((s, r) => s + r.amount, 0);

      return {
        ...data,
        earnings: earnings.map((r, i) => ({ ...r, order: i + 1 })),
        deductions: deductions.map((r, i) => ({ ...r, order: i + 1 })),
        totals: { grossEarnings, totalDeductions, netPay: grossEarnings - totalDeductions },
      };
    }

    return data;
  }

  async getCommissionRates(branchId: string) {
    return this.prisma.commissionRule.findMany({
      where: { branchId, isActive: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async setTherapistCommissionOverride(branchId: string, data: { staffId: string; rate: number; effectiveFrom?: string; effectiveTo?: string }) {
    await this.assertStaffInBranch(branchId, data.staffId);
    // Create or update a commission rule specific to this therapist
    const rules = await this.prisma.commissionRule.findMany({ where: { branchId } });
    const therapistRuleId = `therapist-${data.staffId}`;
    const existing = rules.find((rule) => requireStringArray(rule.serviceIds).includes(therapistRuleId));

    if (existing) {
      return this.prisma.commissionRule.update({
        where: { id: existing.id },
        data: {
          value: data.rate,
          effectiveFrom: data.effectiveFrom ? new Date(data.effectiveFrom) : existing.effectiveFrom,
          effectiveTo: data.effectiveTo ? new Date(data.effectiveTo) : existing.effectiveTo,
        },
      });
    }

    return this.prisma.commissionRule.create({
      data: {
        name: `Therapist Override - ${data.staffId}`,
        type: 'PERCENTAGE',
        value: data.rate,
        appliesTo: 'ALL',
        serviceIds: [`therapist-${data.staffId}`],
        branchId,
        effectiveFrom: data.effectiveFrom ? new Date(data.effectiveFrom) : new Date(),
        effectiveTo: data.effectiveTo ? new Date(data.effectiveTo) : null,
        isActive: true,
      },
    });
  }

  private async assertStaffInBranch(branchId: string, staffId: string) {
    const staff = await this.prisma.staff.findFirst({
      where: { id: staffId, branchId },
      select: { id: true },
    });
    if (!staff) throw new NotFoundException('Therapist not found');
  }
}