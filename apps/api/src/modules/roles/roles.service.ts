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
    const managerPermissions = [
      'dashboard:read',
      'clients:manage',
      'pos:manage',
      'staff:manage',
      'attendance:manage',
      'inventory:manage',
      'services:manage',
      'packages:manage',
      'expenses:manage',
      'reports:read',
      'commissions:manage',
    ];
    const defaultRoles = [
      { name: 'owner', description: 'Full system access', permissions: ['*'] },
      { name: 'manager', description: 'Operational management; no owner-level account, role, branch, audit, refund, or payroll payment access', permissions: managerPermissions },
      { name: 'receptionist', description: 'Front desk operations', permissions: [
        'dashboard:live', 'reservation:read', 'reservation:write', 'walkin:write',
        'rotation:assign', 'session:manage', 'checkout:update', 'attendance:check-in',
      ] },
    ];

    for (const role of defaultRoles) {
      await this.prisma.role.upsert({
        where: { name: role.name },
        update: role.name === 'manager'
          ? { description: role.description, permissions: role.permissions }
          : {},
        create: role,
      });
    }
  }
}
