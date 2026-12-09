import { Injectable, NotFoundException, ConflictException, ForbiddenException } from '@nestjs/common';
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
        staffProfile: true,
      },
    });
  }

  async findById(id: string, branchId?: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, ...(branchId ? { branchId } : {}) },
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

  async update(id: string, branchId: string, data: Partial<{
    email: string;
    fullName: string;
    phone: string;
    avatarUrl: string;
    isActive: boolean;
    passwordHash: string;
  }>) {
    await this.findById(id, branchId);
    return this.prisma.user.update({
      where: { id },
      data,
      include: {
        roles: { include: { role: true } },
        branch: true,
      },
    });
  }

  async assignRole(userId: string, roleId: string, branchId: string, actorId: string, actorRoles: string[]) {
    if (userId === actorId) throw new ConflictException('You cannot change your own login role');
    await this.findById(userId, branchId);
    const role = await this.prisma.role.findUnique({ where: { id: roleId } });
    if (!role || !['owner', 'manager', 'admin', 'receptionist', 'front_desk'].includes(role.name.toLowerCase())) {
      throw new ConflictException('Only Owner/Manager and Receptionist roles can be assigned');
    }
    if (['owner', 'manager', 'admin'].includes(role.name.toLowerCase())
      && !actorRoles.some((name) => ['owner', 'admin'].includes(name.toLowerCase()))) {
      throw new ForbiddenException('Only an Owner can assign Owner/Manager roles');
    }
    return this.prisma.userRole.create({
      data: { userId, roleId },
      include: { role: true },
    });
  }

  async removeRole(userId: string, roleId: string, branchId: string, actorId: string, actorRoles: string[]) {
    if (userId === actorId) throw new ConflictException('You cannot change your own login role');
    await this.findById(userId, branchId);
    const role = await this.prisma.role.findUnique({ where: { id: roleId } });
    if (!role) throw new NotFoundException('Role not found');
    if (['owner', 'manager', 'admin'].includes(role.name.toLowerCase())
      && !actorRoles.some((name) => ['owner', 'admin'].includes(name.toLowerCase()))) {
      throw new ForbiddenException('Only an Owner can remove Owner/Manager roles');
    }
    return this.prisma.userRole.delete({
      where: { userId_roleId: { userId, roleId } },
    });
  }

  async delete(id: string, branchId: string) {
    await this.findById(id, branchId);
    return this.prisma.user.delete({ where: { id } });
  }
}
