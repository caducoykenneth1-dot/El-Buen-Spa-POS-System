import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class PosService {
  constructor(private prisma: PrismaService) {}

  async getDashboardStats(branchId: string, date: Date = new Date()) {
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setHours(23, 59, 59, 999);

    const [orders, appointments, cashSession] = await Promise.all([
      this.prisma.order.findMany({
        where: { branchId, createdAt: { gte: start, lte: end } },
        include: { payments: true },
      }),
      this.prisma.appointment.findMany({
        where: { branchId, startTime: { gte: start, lte: end } },
      }),
      this.prisma.cashSession.findFirst({
        where: { branchId, status: 'OPEN' },
      }),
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
      cashSession: cashSession ? { code: cashSession.code, expectedCash: cashSession.expectedCash } : null,
    };
  }
}