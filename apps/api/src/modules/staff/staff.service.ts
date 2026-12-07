import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { StaffRole } from '@prisma/client';

@Injectable()
export class StaffService {
  constructor(private prisma: PrismaService) {}

  async findAll(branchId: string) {
    return this.prisma.staff.findMany({
      where: { branchId, isActive: true },
      include: { user: true, services: { include: { service: true } } },
      orderBy: { fullName: 'asc' },
    });
  }

  async findById(id: string, branchId: string) {
    const staff = await this.prisma.staff.findFirst({
      where: { id, branchId },
      include: { user: true, services: { include: { service: true } } },
    });
    if (!staff) throw new NotFoundException('Staff not found');
    return staff;
  }

  async create(branchId: string, data: {
    employeeCode: string;
    fullName: string;
    phone?: string;
    email?: string;
    role?: StaffRole;
    hireDate?: Date;
    userId?: string;
    serviceIds?: string[];
  }) {
    const existing = await this.prisma.staff.findFirst({ where: { branchId, employeeCode: data.employeeCode } });
    if (existing) throw new ConflictException('Employee code already exists');

    const staff = await this.prisma.staff.create({
      data: {
        branchId,
        employeeCode: data.employeeCode,
        fullName: data.fullName,
        phone: data.phone,
        email: data.email,
        role: data.role || 'THERAPIST',
        hireDate: data.hireDate,
        userId: data.userId,
        services: data.serviceIds
          ? {
              create: data.serviceIds.map((serviceId, i) => ({
                serviceId,
                isPrimary: i === 0,
                sortOrder: i,
              })),
            }
          : undefined,
      },
      include: { services: { include: { service: true } } },
    });

    return staff;
  }

  async update(id: string, branchId: string, data: any) {
    await this.findById(id, branchId);
    return this.prisma.staff.update({
      where: { id },
      data: { ...data, services: undefined },
      include: { services: { include: { service: true } } },
    });
  }

  async assignServices(staffId: string, branchId: string, serviceIds: string[]) {
    await this.findById(staffId, branchId);
    await this.prisma.staffService.deleteMany({ where: { staffId } });
    return this.prisma.staffService.createMany({
      data: serviceIds.map((serviceId, i) => ({ staffId, serviceId, isPrimary: i === 0, sortOrder: i })),
    });
  }

  async getSchedule(staffId: string, branchId: string, date: Date) {
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setHours(23, 59, 59, 999);

    return this.prisma.appointment.findMany({
      where: {
        branchId,
        startTime: { gte: start, lte: end },
        status: { in: ['BOOKED', 'CONFIRMED', 'ARRIVED', 'IN_SERVICE'] },
        staff: { some: { staffId } },
      },
      include: { client: true, services: { include: { service: true } }, room: true },
      orderBy: { startTime: 'asc' },
    });
  }
}