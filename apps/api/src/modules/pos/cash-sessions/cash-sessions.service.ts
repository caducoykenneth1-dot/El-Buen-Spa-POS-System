import { Injectable, NotFoundException, BadRequestException, Inject, forwardRef } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { CashSessionStatus, CashMovementType } from '@prisma/client';
import { WebsocketGateway } from '../../../modules/websocket/websocket.gateway';

@Injectable()
export class CashSessionsService {
  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => WebsocketGateway))
    private websocketGateway: WebsocketGateway,
  ) {}

  async findAll(branchId: string, query: { date?: string; status?: string }) {
    const { date, status } = query;
    const where: any = { branchId };

    if (date) {
      const start = new Date(date);
      start.setHours(0, 0, 0, 0);
      const end = new Date(date);
      end.setHours(23, 59, 59, 999);
      where.openedAt = { gte: start, lte: end };
    }
    if (status) where.status = status;

    return this.prisma.cashSession.findMany({
      where,
      include: { openedBy: true, closedBy: true, movements: { include: { staff: true } } },
      orderBy: { openedAt: 'desc' },
    });
  }

  async getCurrent(branchId: string) {
    return this.prisma.cashSession.findFirst({
      where: { branchId, status: 'OPEN' },
      include: { openedBy: true, movements: { include: { staff: true } }, orders: { include: { payments: true } } },
    });
  }

  async open(branchId: string, userId: string, data: { openingFloat: number; notes?: string }) {
    const existing = await this.getCurrent(branchId);
    if (existing) throw new BadRequestException('Cash session already open');

    const lastSession = await this.prisma.cashSession.findFirst({
      where: { branchId },
      orderBy: { code: 'desc' },
      select: { code: true },
    });
    let nextNumber = 1;
    if (lastSession?.code) {
      const match = lastSession.code.match(/CS-(\d+)-(\d+)/);
      if (match) nextNumber = parseInt(match[2]) + 1;
    }
    const dateStr = new Date().toISOString().split('T')[0].replace(/-/g, '');
    const code = `CS-${dateStr}-${String(nextNumber).padStart(3, '0')}`;

    const session = await this.prisma.cashSession.create({
      data: {
        code,
        branchId,
        openingFloat: data.openingFloat,
        expectedCash: data.openingFloat,
        openedById: userId,
        notes: data.notes,
      },
      include: { openedBy: true },
    });

    // Emit WebSocket event
    this.websocketGateway.emitCashSessionOpened(branchId, session);

    return session;
  }

  async close(sessionId: string, branchId: string, userId: string, data: { actualCash: number; notes?: string }) {
    const session = await this.prisma.cashSession.findFirst({ where: { id: sessionId, branchId } });
    if (!session) throw new NotFoundException('Cash session not found');
    if (session.status !== 'OPEN') throw new BadRequestException('Session already closed');

    const sales = await this.prisma.payment.aggregate({
      where: { order: { cashSessionId: sessionId }, method: 'CASH', status: 'COMPLETED' },
      _sum: { amount: true },
    });
    const refunds = await this.prisma.payment.aggregate({
      where: { order: { cashSessionId: sessionId }, method: 'CASH', status: 'REFUNDED' },
      _sum: { amount: true },
    });
    const payouts = await this.prisma.cashMovement.aggregate({
      where: { cashSessionId: sessionId, type: 'PAYOUT' },
      _sum: { amount: true },
    });
    const drops = await this.prisma.cashMovement.aggregate({
      where: { cashSessionId: sessionId, type: 'DROP' },
      _sum: { amount: true },
    });

    const expectedCash = session.openingFloat + (sales._sum.amount || 0) - (refunds._sum.amount || 0) - (payouts._sum.amount || 0) - (drops._sum.amount || 0);
    const variance = data.actualCash - expectedCash;
    const status = variance === 0 ? 'CLOSED' : 'DISCREPANCY';

    const closedSession = await this.prisma.cashSession.update({
      where: { id: sessionId },
      data: {
        expectedCash,
        actualCash: data.actualCash,
        variance,
        status,
        closedAt: new Date(),
        closedById: userId,
        notes: data.notes,
      },
      include: { openedBy: true, closedBy: true, movements: true },
    });

    // Emit WebSocket event
    this.websocketGateway.emitCashSessionClosed(branchId, closedSession);

    return closedSession;
  }

  async addMovement(sessionId: string, branchId: string, data: {
    type: CashMovementType;
    amount: number;
    reference?: string;
    description?: string;
    staffId?: string;
  }) {
    const session = await this.prisma.cashSession.findFirst({ where: { id: sessionId, branchId } });
    if (!session) throw new NotFoundException('Cash session not found');
    if (session.status !== 'OPEN') throw new BadRequestException('Session not open');

    const movement = await this.prisma.cashMovement.create({
      data: { cashSessionId: sessionId, ...data },
      include: { staff: true },
    });

    // Emit WebSocket event
    this.websocketGateway.emitCashSessionMovement(branchId, movement);

    return movement;
  }
}