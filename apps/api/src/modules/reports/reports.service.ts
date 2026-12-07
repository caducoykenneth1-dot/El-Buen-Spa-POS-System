import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  async getDashboard(branchId: string, date: Date = new Date()) {
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setHours(23, 59, 59, 999);

    const [orders, appointments, cashSession, staffCount, clientCount] = await Promise.all([
      this.prisma.order.findMany({
        where: { branchId, createdAt: { gte: start, lte: end } },
        include: { payments: true },
      }),
      this.prisma.appointment.findMany({
        where: { branchId, startTime: { gte: start, lte: end } },
      }),
      this.prisma.cashSession.findFirst({ where: { branchId, status: 'OPEN' } }),
      this.prisma.staff.count({ where: { branchId, isActive: true } }),
      this.prisma.client.count({ where: { branchId } }),
    ]);

    const totalSales = orders.reduce((sum, o) => sum + o.total, 0);
    const paidSales = orders.reduce((sum, o) => sum + o.paidTotal, 0);
    const cashPayments = orders
      .flatMap(o => o.payments.filter(p => p.method === 'CASH' && p.status === 'COMPLETED'))
      .reduce((sum, p) => sum + p.amount, 0);
    const cardPayments = orders
      .flatMap(o => o.payments.filter(p => ['CARD', 'GCASH', 'PAYMAYA'].includes(p.method) && p.status === 'COMPLETED'))
      .reduce((sum, p) => sum + p.amount, 0);

    return {
      date: date.toISOString().split('T')[0],
      orders: orders.length,
      totalSales,
      paidSales,
      outstanding: totalSales - paidSales,
      cashPayments,
      cardPayments,
      appointments: appointments.length,
      completedAppointments: appointments.filter(a => a.status === 'COMPLETED').length,
      noShows: appointments.filter(a => a.status === 'NO_SHOW').length,
      staffCount,
      clientCount,
      cashSession: cashSession ? { code: cashSession.code, expectedCash: cashSession.expectedCash, actualCash: cashSession.actualCash, variance: cashSession.variance } : null,
    };
  }

  async getSalesReport(branchId: string, period: { from: Date; to: Date }) {
    const orders = await this.prisma.order.findMany({
      where: { branchId, createdAt: { gte: period.from, lte: period.to }, status: { not: 'VOIDED' } },
      include: { items: { include: { service: true, product: true } }, payments: true, client: true },
    });

    const byService = new Map();
    const byProduct = new Map();
    const byPaymentMethod = new Map();
    let totalSales = 0;
    let totalTax = 0;

    for (const order of orders) {
      totalSales += order.total;
      totalTax += order.taxTotal;
      for (const payment of order.payments) {
        if (payment.status === 'COMPLETED') {
          const key = payment.method;
          byPaymentMethod.set(key, (byPaymentMethod.get(key) || 0) + payment.amount);
        }
      }
      for (const item of order.items) {
        if (item.type === 'SERVICE' && item.service) {
          const key = item.service.name;
          byService.set(key, (byService.get(key) || 0) + item.lineTotal);
        } else if (item.type === 'PRODUCT' && item.product) {
          const key = item.product.name;
          byProduct.set(key, (byProduct.get(key) || 0) + item.lineTotal);
        }
      }
    }

    return {
      period,
      totalOrders: orders.length,
      totalSales,
      totalTax,
      byService: Array.from(byService.entries()).map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount),
      byProduct: Array.from(byProduct.entries()).map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount),
      byPaymentMethod: Array.from(byPaymentMethod.entries()).map(([method, amount]) => ({ method, amount })),
    };
  }

  async getUtilizationReport(branchId: string, period: { from: Date; to: Date }) {
    const appointments = await this.prisma.appointment.findMany({
      where: { branchId, startTime: { gte: period.from, lte: period.to } },
      include: {
        room: true,
        services: { include: { service: true, staff: true } },
        staff: { include: { staff: true } },
      },
    });

    const staffUtilization = new Map();
    const roomUtilization = new Map();

    for (const apt of appointments) {
      const hours = (apt.endTime.getTime() - apt.startTime.getTime()) / (1000 * 60 * 60);
      for (const aptStaff of apt.staff) {
        const key = aptStaff.staff.fullName;
        staffUtilization.set(key, (staffUtilization.get(key) || 0) + hours);
      }
      if (apt.room) {
        const key = apt.room.name;
        roomUtilization.set(key, (roomUtilization.get(key) || 0) + hours);
      }
    }

    return {
      period,
      staffUtilization: Array.from(staffUtilization.entries()).map(([name, hours]) => ({ name, hours })).sort((a, b) => b.hours - a.hours),
      roomUtilization: Array.from(roomUtilization.entries()).map(([name, hours]) => ({ name, hours })).sort((a, b) => b.hours - a.hours),
    };
  }

  async getCommissionReport(branchId: string, cutoffId: string) {
    const cutoff = await this.prisma.payrollCutoff.findFirst({ where: { id: cutoffId, branchId } });
    if (!cutoff) throw new Error('Cutoff not found');

    const entries = await this.prisma.commissionEntry.findMany({
      where: { cutoffId },
      include: { staff: true, rule: true, appointment: true, orderItem: true },
    });

    const byStaff = new Map();
    for (const entry of entries) {
      const key = entry.staff.fullName;
      const existing = byStaff.get(key) || { staffName: key, total: 0, count: 0, details: [] };
      existing.total += entry.amount;
      existing.count += 1;
      existing.details.push({
        amount: entry.amount,
        rule: entry.rule?.name,
        baseAmount: entry.baseAmount,
        appointment: entry.appointment?.code,
        orderItem: entry.orderItem?.name,
      });
      byStaff.set(key, existing);
    }

    return {
      cutoff: { code: cutoff.code, periodStart: cutoff.periodStart, periodEnd: cutoff.periodEnd, status: cutoff.status },
      totalAmount: cutoff.totalAmount,
      entryCount: cutoff.entryCount,
      byStaff: Array.from(byStaff.values()),
    };
  }
}