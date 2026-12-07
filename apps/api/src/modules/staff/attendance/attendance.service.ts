import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { AttendanceStatus, StaffRole } from '@prisma/client';
import { AttendanceCheckInDto, StaffAttendanceDto } from './dto/attendance-check-in.dto';

@Injectable()
export class AttendanceService {
  constructor(private prisma: PrismaService) {}

  async findAll(branchId: string, query: { dateFrom?: string; dateTo?: string; staffId?: string }) {
    const { dateFrom, dateTo, staffId } = query;
    const where: any = { staff: { branchId } };
    if (staffId) where.staffId = staffId;
    if (dateFrom || dateTo) {
      where.date = {};
      if (dateFrom) where.date.gte = new Date(dateFrom);
      if (dateTo) where.date.lte = new Date(dateTo);
    }

    return this.prisma.attendance.findMany({
      where,
      include: { staff: true },
      orderBy: { date: 'desc' },
    });
  }

  async upsert(branchId: string, data: {
    staffId: string;
    date: string;
    timeIn?: string;
    timeOut?: string;
    breakMin?: number;
    status?: AttendanceStatus;
    notes?: string;
  }) {
    const staff = await this.prisma.staff.findFirst({ where: { id: data.staffId, branchId } });
    if (!staff) throw new NotFoundException('Staff not found');

    const date = new Date(data.date);
    date.setHours(0, 0, 0, 0);

    return this.prisma.attendance.upsert({
      where: { staffId_date: { staffId: data.staffId, date } },
      create: {
        staffId: data.staffId,
        date,
        timeIn: data.timeIn ? new Date(data.timeIn) : null,
        timeOut: data.timeOut ? new Date(data.timeOut) : null,
        breakMin: data.breakMin || 0,
        status: data.status || 'PRESENT',
        notes: data.notes,
      },
      update: {
        timeIn: data.timeIn ? new Date(data.timeIn) : undefined,
        timeOut: data.timeOut ? new Date(data.timeOut) : undefined,
        breakMin: data.breakMin,
        status: data.status,
        notes: data.notes,
      },
      include: { staff: true },
    });
  }

  async clockIn(staffId: string, branchId: string) {
    const now = new Date();
    const date = new Date(now);
    date.setHours(0, 0, 0, 0);

    return this.upsert(branchId, { staffId, date: date.toISOString(), timeIn: now.toISOString(), status: 'PRESENT' });
  }

  async clockOut(staffId: string, branchId: string) {
    const now = new Date();
    const date = new Date(now);
    date.setHours(0, 0, 0, 0);

    const existing = await this.prisma.attendance.findUnique({ where: { staffId_date: { staffId, date } } });
    if (!existing) throw new NotFoundException('No clock-in record for today');

    return this.prisma.attendance.update({
      where: { id: existing.id },
      data: { timeOut: now, status: 'PRESENT' },
      include: { staff: true },
    });
  }

  // New methods for Phase 1
  async checkIn(branchId: string, userId: string, data: AttendanceCheckInDto) {
    const now = new Date();
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);

    // Verify all staff belong to this branch
    const staffIds = data.attendance.map(a => a.staffId);
    const staff = await this.prisma.staff.findMany({
      where: { id: { in: staffIds }, branchId },
      select: { id: true },
    });

    const foundStaffIds = new Set(staff.map(s => s.id));
    const missingStaffIds = staffIds.filter(id => !foundStaffIds.has(id));
    if (missingStaffIds.length > 0) {
      throw new NotFoundException(`Staff not found in this branch: ${missingStaffIds.join(', ')}`);
    }

    // Bulk upsert attendance records
    const results = await this.prisma.$transaction(
      data.attendance.map(({ staffId, status }) =>
        this.prisma.attendance.upsert({
          where: { staffId_date: { staffId, date: today } },
          create: {
            staffId,
            date: today,
            timeIn: status === 'PRESENT' || status === 'LATE' ? now : null,
            status,
            notes: status === 'ABSENT' ? 'Marked absent at shift open' : undefined,
          },
          update: {
            timeIn: status === 'PRESENT' || status === 'LATE' ? now : undefined,
            status,
            notes: status === 'ABSENT' ? 'Marked absent at shift open' : undefined,
          },
          include: { staff: true },
        })
      )
    );

    return {
      date: today.toISOString().split('T')[0],
      checkedInBy: userId,
      attendance: results,
    };
  }

  async getTodayAttendance(branchId: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Get all active therapists for this branch
    const allStaff = await this.prisma.staff.findMany({
      where: {
        branchId,
        isActive: true,
        role: 'THERAPIST', // Only therapists for shift check-in
      },
      orderBy: { fullName: 'asc' },
    });

    // Get existing attendance records for today
    const existingAttendance = await this.prisma.attendance.findMany({
      where: {
        date: { gte: today, lt: tomorrow },
        staff: { branchId },
      },
      include: { staff: true },
    });

    // Create a map for quick lookup
    const attendanceMap = new Map(existingAttendance.map(a => [a.staffId, a]));

    // Combine staff with their attendance status
    return allStaff.map(staff => {
      const attendance = attendanceMap.get(staff.id);
      return {
        staffId: staff.id,
        employeeCode: staff.employeeCode,
        fullName: staff.fullName,
        role: staff.role,
        status: attendance?.status || 'ABSENT', // Default to ABSENT if not checked in yet
        timeIn: attendance?.timeIn,
        timeOut: attendance?.timeOut,
        breakMin: attendance?.breakMin || 0,
        notes: attendance?.notes,
        attendanceId: attendance?.id,
        isCheckedIn: !!attendance,
      };
    });
  }

  async autoCreateAttendanceForShiftOpen(branchId: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Get all active therapists
    const therapists = await this.prisma.staff.findMany({
      where: {
        branchId,
        isActive: true,
        role: 'THERAPIST',
      },
    });

    // Create default ABSENT records for all therapists
    const results = await this.prisma.$transaction(
      therapists.map(therapist =>
        this.prisma.attendance.upsert({
          where: { staffId_date: { staffId: therapist.id, date: today } },
          create: {
            staffId: therapist.id,
            date: today,
            status: 'ABSENT',
            notes: 'Auto-created at shift open - pending check-in',
          },
          update: {}, // Don't update if already exists
          include: { staff: true },
        })
      )
    );

    return results;
  }
}