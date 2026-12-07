import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class RolesService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    return this.prisma.role.findMany({ orderBy: { name: 'asc' } });
  }

  async findById(id: string) {
    const role = await this.prisma.role.findUnique({ where: { id } });
    if (!role) {
      throw new NotFoundException('Role not found');
    }
    return role;
  }

  async findByName(name: string) {
    return this.prisma.role.findUnique({ where: { name } });
  }

  async create(data: { name: string; description?: string; permissions: string[] }) {
    const existing = await this.findByName(data.name);
    if (existing) {
      throw new ConflictException('Role already exists');
    }
    return this.prisma.role.create({ data });
  }

  async update(id: string, data: Partial<{ name: string; description: string; permissions: string[] }>) {
    await this.findById(id);
    return this.prisma.role.update({ where: { id }, data });
  }

  async delete(id: string) {
    await this.findById(id);
    return this.prisma.role.delete({ where: { id } });
  }

  async seedDefaultRoles() {
    const defaultRoles = [
      { name: 'owner', description: 'Full system access', permissions: ['*'] },
      { name: 'manager', description: 'Branch management access', permissions: [
        'branch:read', 'branch:write',
        'user:read', 'user:write',
        'client:read', 'client:write',
        'service:read', 'service:write',
        'appointment:read', 'appointment:write',
        'pos:read', 'pos:write', 'pos:refund',
        'package:read', 'package:write',
        'staff:read', 'staff:write',
        'inventory:read', 'inventory:write',
        'report:read',
      ] },
      { name: 'front_desk', description: 'Front desk operations', permissions: [
        'client:read', 'client:write',
        'service:read',
        'appointment:read', 'appointment:write',
        'pos:read', 'pos:write',
        'package:read', 'package:write',
        'inventory:read',
      ] },
      { name: 'therapist', description: 'Therapist operations', permissions: [
        'appointment:read',
        'client:read',
        'service:read',
      ] },
      { name: 'cashier', description: 'Cashier operations', permissions: [
        'pos:read', 'pos:write',
        'client:read',
        'inventory:read',
      ] },
    ];

    for (const role of defaultRoles) {
      await this.create(role).catch(() => {});
    }
  }
}