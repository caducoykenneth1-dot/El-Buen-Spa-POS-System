import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import * as bcrypt from 'bcrypt';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async findByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
      include: {
        roles: { include: { role: true } },
        branch: true,
      },
    });
  }

  async findById(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: {
        roles: { include: { role: true } },
        branch: true,
      },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async findAll(branchId?: string) {
    return this.prisma.user.findMany({
      where: branchId ? { branchId } : {},
      include: {
        roles: { include: { role: true } },
        branch: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateLastLogin(userId: string) {
    return this.prisma.user.update({
      where: { id: userId },
      data: { lastLoginAt: new Date() },
    });
  }

  async create(data: {
    email: string;
    passwordHash: string;
    fullName: string;
    phone?: string;
    branchId: string;
  }) {
    const existing = await this.findByEmail(data.email).catch(() => null);
    if (existing) {
      throw new ConflictException('Email already exists');
    }
    return this.prisma.user.create({
      data,
      include: {
        roles: { include: { role: true } },
        branch: true,
      },
    });
  }

  async update(id: string, data: Partial<{
    email: string;
    fullName: string;
    phone: string;
    avatarUrl: string;
    isActive: boolean;
    passwordHash: string;
  }>) {
    return this.prisma.user.update({
      where: { id },
      data,
      include: {
        roles: { include: { role: true } },
        branch: true,
      },
    });
  }

  async assignRole(userId: string, roleId: string) {
    return this.prisma.userRole.create({
      data: { userId, roleId },
      include: { role: true },
    });
  }

  async removeRole(userId: string, roleId: string) {
    return this.prisma.userRole.delete({
      where: { userId_roleId: { userId, roleId } },
    });
  }

  async delete(id: string) {
    await this.findById(id);
    return this.prisma.user.delete({ where: { id } });
  }
}