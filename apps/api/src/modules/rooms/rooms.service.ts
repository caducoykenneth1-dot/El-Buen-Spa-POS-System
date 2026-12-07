import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class RoomsService {
  constructor(private prisma: PrismaService) {}

  async findAll(branchId: string) {
    return this.prisma.room.findMany({
      where: { branchId, isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  async findById(id: string, branchId: string) {
    const room = await this.prisma.room.findFirst({ where: { id, branchId } });
    if (!room) throw new NotFoundException('Room not found');
    return room;
  }

  async create(branchId: string, data: any) {
    const existing = await this.prisma.room.findFirst({ where: { branchId, code: data.code } });
    if (existing) throw new ConflictException('Room code already exists');
    return this.prisma.room.create({ data: { ...data, branchId } });
  }

  async update(id: string, branchId: string, data: any) {
    await this.findById(id, branchId);
    return this.prisma.room.update({ where: { id }, data });
  }

  async delete(id: string, branchId: string) {
    await this.findById(id, branchId);
    return this.prisma.room.update({ where: { id }, data: { isActive: false } });
  }
}