import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { StaffRole } from '@prisma/client';
import { normalizePagination } from '../../common/utils/pagination';
import { requireStringArray } from '../../common/utils/string-array';

@Injectable()
export class StaffService {
  constructor(private prisma: PrismaService) {}

  async findAll(branchId: string, query: {
    search?: string;
    role?: StaffRole;
    status?: string;
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: string;
  }) {
    const where: any = { branchId };
    if (query.role) where.role = query.role;
    if (query.status === 'ACTIVE') where.isActive = true;
    if (query.status === 'INACTIVE') where.isActive = false;
    if (query.search) {
      where.OR = [
        { fullName: { contains: query.search } },
        { employeeCode: { contains: query.search } },
        { email: { contains: query.search } },
      ];
    }

    const pagination = normalizePagination(query.page, query.limit, 20);
    const sortBy = ['fullName', 'hireDate', 'rotationPosition', 'createdAt'].includes(query.sortBy ?? '')
      ? query.sortBy!
      : 'fullName';
    const sortOrder = query.sortOrder === 'desc' ? 'desc' : 'asc';
    const [staff, total] = await Promise.all([
      this.prisma.staff.findMany({
        where,
        include: { user: true, services: { include: { service: true } } },
        orderBy: { [sortBy]: sortOrder },
        skip: pagination.skip,
        take: pagination.limit,
      }),
      this.prisma.staff.count({ where }),
    ]);

    return {
      data: staff.map((member) => this.toStaffDto(member)),
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(total / pagination.limit),
    };
  }

  async findById(id: string, branchId: string) {
    const staff = await this.prisma.staff.findFirst({
      where: { id, branchId },
      include: { user: true, services: { include: { service: true } } },
    });
    if (!staff) throw new NotFoundException('Staff not found');
    return this.toStaffDto(staff);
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
    status?: string;
    rotationPosition?: number;
    commissionOverride?: number;
  }) {
    this.rejectUnsupportedCommissionOverride(data.commissionOverride);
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
        hireDate: data.hireDate ? new Date(data.hireDate) : undefined,
        userId: data.userId,
        isActive: data.status !== 'INACTIVE',
        rotationPosition: data.rotationPosition ?? 0,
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

    return this.toStaffDto(staff);
  }

  async update(id: string, branchId: string, data: any) {
    await this.findById(id, branchId);
    this.rejectUnsupportedCommissionOverride(data.commissionOverride);
    const updated = await this.prisma.staff.update({
      where: { id },
      data: {
        ...(data.fullName !== undefined ? { fullName: data.fullName } : {}),
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
        ...(data.email !== undefined ? { email: data.email } : {}),
        ...(data.hireDate !== undefined ? { hireDate: data.hireDate ? new Date(data.hireDate) : null } : {}),
        ...(data.status !== undefined ? { isActive: data.status === 'ACTIVE' } : {}),
        ...(data.rotationPosition !== undefined ? { rotationPosition: data.rotationPosition } : {}),
        ...(data.userId !== undefined ? { userId: data.userId || null } : {}),
      },
      include: { services: { include: { service: true } } },
    });
    return this.toStaffDto(updated);
  }

  async delete(id: string, branchId: string) {
    await this.findById(id, branchId);
    return this.toStaffDto(await this.prisma.staff.update({ where: { id }, data: { isActive: false } }));
  }

  async assignServices(staffId: string, branchId: string, serviceIds: string[]) {
    await this.findById(staffId, branchId);
    await this.prisma.staffService.deleteMany({ where: { staffId } });
    return this.prisma.staffService.createMany({
      data: serviceIds.map((serviceId, i) => ({ staffId, serviceId, isPrimary: i === 0, sortOrder: i })),
    });
  }

  async updateRotationPositions(branchId: string, updates: Array<{ id: string; rotationPosition: number }>) {
    if (!Array.isArray(updates) || updates.some((item) =>
      !item.id || !Number.isSafeInteger(item.rotationPosition) || item.rotationPosition < 0,
    )) {
      throw new BadRequestException('Rotation updates must include staff IDs and non-negative integer positions');
    }

    const ids = [...new Set(updates.map((item) => item.id))];
    const staff = await this.prisma.staff.findMany({
      where: { id: { in: ids }, branchId },
      select: { id: true },
    });
    if (staff.length !== ids.length) {
      throw new BadRequestException('Rotation update contains an invalid staff member');
    }

    await this.prisma.$transaction(
      updates.map((item) => this.prisma.staff.update({
        where: { id: item.id },
        data: { rotationPosition: item.rotationPosition },
      })),
    );
    return this.prisma.staff.findMany({
      where: { branchId, role: 'THERAPIST', isActive: true },
      orderBy: { rotationPosition: 'asc' },
    });
  }

  async resetRotationToSeniority(branchId: string) {
    const staff = await this.prisma.staff.findMany({
      where: { branchId, role: 'THERAPIST', isActive: true },
    });
    staff.sort((a, b) => {
      const seniority = (a.hireDate?.getTime() ?? Number.MAX_SAFE_INTEGER) -
        (b.hireDate?.getTime() ?? Number.MAX_SAFE_INTEGER);
      return seniority || a.fullName.localeCompare(b.fullName);
    });

    await this.prisma.$transaction(
      staff.map((member, index) => this.prisma.staff.update({
        where: { id: member.id },
        data: { rotationPosition: index },
      })),
    );
    return staff.map((member, rotationPosition) => ({ ...member, rotationPosition }));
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

  async getAssignments(staffId: string, branchId: string, date: string) {
    const start = new Date(`${date}T00:00:00`);
    const end = new Date(`${date}T23:59:59.999`);
    if (Number.isNaN(start.getTime())) throw new BadRequestException('Invalid assignment date');

    const [appointments, rules] = await Promise.all([
      this.prisma.appointment.findMany({
        where: {
          branchId,
          startTime: { gte: start, lte: end },
          staff: { some: { staffId } },
        },
        include: {
          services: { include: { service: true, staff: true } },
        },
        orderBy: { startTime: 'asc' },
      }),
      this.prisma.commissionRule.findMany({
        where: { branchId, isActive: true, appliesTo: { in: ['SERVICE', 'ALL'] } },
        orderBy: { priority: 'desc' },
      }),
    ]);

    return appointments.flatMap((appointment) =>
      appointment.services
        .filter((appointmentService) => appointmentService.staffId === staffId)
        .map((appointmentService) => {
          const rule = rules.find((candidate) =>
            candidate.effectiveFrom <= appointment.startTime &&
            (!candidate.effectiveTo || candidate.effectiveTo >= appointment.startTime) &&
            (!requireStringArray(candidate.staffIds).length || requireStringArray(candidate.staffIds).includes(staffId)) &&
            (!requireStringArray(candidate.serviceIds).length || requireStringArray(candidate.serviceIds).includes(appointmentService.serviceId)),
          );
          const commissionRate = rule?.type === 'PERCENTAGE' ? Number(rule.value) / 100 : 0;
          const grossSales = appointmentService.price / 100;
          const status = appointment.status === 'COMPLETED'
            ? 'COMPLETED'
            : appointment.status === 'IN_SERVICE'
              ? 'IN_PROGRESS'
              : appointment.status === 'CANCELLED' || appointment.status === 'NO_SHOW'
                ? 'CANCELLED'
                : 'SCHEDULED';

          return {
            id: appointmentService.id,
            staffId,
            date: appointment.startTime.toISOString().slice(0, 10),
            appointmentId: appointment.id,
            serviceId: appointmentService.serviceId,
            serviceName: appointmentService.service.name,
            startTime: appointment.startTime.toISOString().slice(11, 19),
            endTime: appointment.endTime.toISOString().slice(11, 19),
            durationMin: appointmentService.durationMin,
            grossSales,
            commissionRate,
            commissionEarned: Math.round(appointmentService.price * commissionRate) / 100,
            status,
          };
        }),
    );
  }

  private rejectUnsupportedCommissionOverride(value: number | undefined) {
    if (value !== undefined) {
      throw new BadRequestException('Per-staff commission overrides are not supported; configure a commission rule instead');
    }
  }

  private toStaffDto<T extends { isActive: boolean }>(staff: T) {
    return {
      ...staff,
      status: staff.isActive ? 'ACTIVE' : 'INACTIVE',
    };
  }
}