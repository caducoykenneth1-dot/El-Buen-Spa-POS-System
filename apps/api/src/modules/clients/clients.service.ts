import { NoteType } from '@prisma/client';
import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ClientsService {
  constructor(private prisma: PrismaService) {}

  async findAll(branchId: string, query: { search?: string; page?: number; limit?: number }) {
    const { search, page = 1, limit = 20 } = query;
    const where: any = { branchId };

    if (search) {
      where.OR = [
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.client.findMany({
        where,
        include: {
          packages: { where: { status: 'ACTIVE' } },
          _count: { select: { appointments: true, orders: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.client.count({ where }),
    ]);

    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findById(id: string, branchId: string) {
    const client = await this.prisma.client.findFirst({
      where: { id, branchId },
      include: {
        packages: { where: { status: 'ACTIVE' }, include: { packageDef: true } },
        appointments: { take: 10, orderBy: { startTime: 'desc' }, include: { services: { include: { service: true } } } },
        orders: { take: 10, orderBy: { createdAt: 'desc' }, include: { items: true } },
        notes_: { take: 10, orderBy: { createdAt: 'desc' }, include: { staff: true } },
      },
    });
    if (!client) {
      throw new NotFoundException('Client not found');
    }
    return client;
  }

  async create(branchId: string, data: any) {
    const lastClient = await this.prisma.client.findFirst({
      where: { branchId },
      orderBy: { code: 'desc' },
      select: { code: true },
    });
    let nextNumber = 1;
    if (lastClient?.code) {
      const match = lastClient.code.match(/CLI-(\d+)/);
      if (match) nextNumber = parseInt(match[1]) + 1;
    }
    const code = `CLI-${String(nextNumber).padStart(4, '0')}`;

    return this.prisma.client.create({
      data: { ...data, branchId, code },
    });
  }

  async update(id: string, branchId: string, data: any) {
    await this.findById(id, branchId);
    return this.prisma.client.update({ where: { id }, data });
  }

  async addNote(clientId: string, branchId: string, data: { content: string; type?: NoteType; isPrivate?: boolean; staffId?: string }) {
    await this.findById(clientId, branchId);
    return this.prisma.clientNote.create({
      data: { clientId, ...data },
      include: { staff: true },
    });
  }

  async addConsent(clientId: string, branchId: string, data: { type: string; version: string; ipAddress?: string; userAgent?: string }) {
    await this.findById(clientId, branchId);
    return this.prisma.clientConsent.create({ data: { clientId, ...data } });
  }
}