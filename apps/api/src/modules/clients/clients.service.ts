import { NoteType } from '@prisma/client';
import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { normalizePagination } from '../../common/utils/pagination';

@Injectable()
export class ClientsService {
  constructor(private prisma: PrismaService) {}

  async findAll(branchId: string, query: { search?: string; page?: number; limit?: number }) {
    const { search, page, limit } = query;
    const pagination = normalizePagination(page, limit, 20);
    const where: any = { branchId };

    if (search) {
      where.OR = [
        { firstName: { contains: search } },
        { lastName: { contains: search } },
        { email: { contains: search } },
        { phone: { contains: search } },
        { code: { contains: search } },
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
        skip: pagination.skip,
        take: pagination.limit,
      }),
      this.prisma.client.count({ where }),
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
    const duplicate = await this.prisma.client.findFirst({
      where: {
        branchId,
        firstName: { equals: data.firstName },
        lastName: { equals: data.lastName },
      },
      select: { id: true },
    });
    if (duplicate) throw new ConflictException('A client with this name already exists');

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
    if (data.firstName !== undefined || data.lastName !== undefined) {
      const current = await this.prisma.client.findUnique({ where: { id }, select: { firstName: true, lastName: true } });
      const firstName = data.firstName ?? current?.firstName;
      const lastName = data.lastName ?? current?.lastName;
      const duplicate = await this.prisma.client.findFirst({
        where: {
          branchId,
          id: { not: id },
          firstName: { equals: firstName },
          lastName: { equals: lastName },
        },
        select: { id: true },
      });
      if (duplicate) throw new ConflictException('A client with this name already exists');
    }
    return this.prisma.client.update({ where: { id }, data });
  }

  async delete(id: string, branchId: string) {
    const client = await this.prisma.client.findFirst({
      where: { id, branchId },
      include: { _count: { select: { appointments: true, orders: true, packages: true } } },
    });
    if (!client) throw new NotFoundException('Client not found');
    if (client._count.appointments || client._count.orders || client._count.packages) {
      throw new ConflictException('Clients with appointment, order, or package history cannot be deleted');
    }
    return this.prisma.client.delete({ where: { id } });
  }

  async findNotes(clientId: string, branchId: string) {
    await this.findById(clientId, branchId);
    return this.prisma.clientNote.findMany({
      where: { clientId },
      include: { staff: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findConsents(clientId: string, branchId: string) {
    await this.findById(clientId, branchId);
    return this.prisma.clientConsent.findMany({ where: { clientId }, orderBy: { signedAt: 'desc' } });
  }

  async addNote(clientId: string, branchId: string, userId: string, data: { content: string; type?: NoteType; isPrivate?: boolean }) {
    await this.findById(clientId, branchId);
    const staff = await this.prisma.staff.findFirst({ where: { userId, branchId }, select: { id: true } });
    return this.prisma.clientNote.create({
      data: { clientId, ...data, staffId: staff?.id },
      include: { staff: true },
    });
  }

  async updateNote(clientId: string, noteId: string, branchId: string, data: { content?: string; type?: NoteType; isPrivate?: boolean }) {
    await this.findById(clientId, branchId);
    const note = await this.prisma.clientNote.findFirst({ where: { id: noteId, clientId } });
    if (!note) throw new NotFoundException('Client note not found');
    return this.prisma.clientNote.update({ where: { id: noteId }, data, include: { staff: true } });
  }

  async deleteNote(clientId: string, noteId: string, branchId: string) {
    await this.findById(clientId, branchId);
    const note = await this.prisma.clientNote.findFirst({ where: { id: noteId, clientId }, select: { id: true } });
    if (!note) throw new NotFoundException('Client note not found');
    return this.prisma.clientNote.delete({ where: { id: noteId } });
  }

  async addConsent(clientId: string, branchId: string, data: { type: string; version: string; ipAddress?: string; userAgent?: string }) {
    await this.findById(clientId, branchId);
    return this.prisma.clientConsent.create({ data: { clientId, ...data } });
  }

  async updateConsent(clientId: string, consentId: string, branchId: string, data: { type?: string; version?: string; ipAddress?: string; userAgent?: string }) {
    await this.findById(clientId, branchId);
    const consent = await this.prisma.clientConsent.findFirst({ where: { id: consentId, clientId } });
    if (!consent) throw new NotFoundException('Client consent not found');
    return this.prisma.clientConsent.update({ where: { id: consentId }, data });
  }

  async deleteConsent(clientId: string, consentId: string, branchId: string) {
    await this.findById(clientId, branchId);
    const consent = await this.prisma.clientConsent.findFirst({ where: { id: consentId, clientId }, select: { id: true } });
    if (!consent) throw new NotFoundException('Client consent not found');
    return this.prisma.clientConsent.delete({ where: { id: consentId } });
  }
}
