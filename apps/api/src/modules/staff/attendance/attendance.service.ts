import { Injectable, NotFoundException, ConflictException, Inject, forwardRef } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { AttendanceStatus, Prisma } from '@prisma/client';
import { AttendanceCheckInDto } from './dto/attendance-check-in.dto';
import {
  assertValidAttendanceState,
  isAttendanceClockedIn,
  normalizeAttendanceStatus,
} from './attendance-state';
import { WebsocketGateway } from '../../../modules/websocket/websocket.gateway';
import { AuditService } from '../../audit/audit.service';

@Injectable()
export class AttendanceService {
  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => WebsocketGateway))
    private websocketGateway: WebsocketGateway,
    private audit: AuditService,
  ) {}

  async findAll(branchId: string, query: { dateFrom?: string; dateTo?: string; staffId?: string }) {
    const { dateFrom, dateTo, staffId } = query;
    const where: any = { staff: { branchId } };
    if (staffId) where.staffId = staffId;
    if (dateFrom || dateTo) {
      where.date = {};
      if (dateFrom) where.date.gte = new Date(dateFrom);
      if (dateTo) where.date.lte = new Date(dateTo);
    }

    const records = await this.prisma.attendance.findMany({
      where,
      include: { staff: true },
      orderBy: { date: 'desc' },
    });
    return records.map((record) => ({
      ...record,
      status: normalizeAttendanceStatus(record.status, record.timeIn),
    }));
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

    const where = { staffId_date: { staffId: data.staffId, date } };
    const existing = await this.prisma.attendance.findUnique({ where });
    const timeIn = data.timeIn ? new Date(data.timeIn) : existing?.timeIn;
    const timeOut = data.timeOut ? new Date(data.timeOut) : existing?.timeOut;
    const status = data.status ?? existing?.status ?? 'PRESENT';
    assertValidAttendanceState(status, timeIn, timeOut);

    return this.prisma.attendance.upsert({
      where,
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
        notes: data.notes !== undefined
          ? data.notes
          : status === 'PRESENT' || status === 'LATE' ? null : undefined,
      },
      include: { staff: true },
    });
  }

  async update(id: string, branchId: string, userId: string, data: {
    timeIn?: string | null;
    timeOut?: string | null;
    breakMin?: number;
    status?: AttendanceStatus;
    notes?: string | null;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const record = await tx.attendance.findFirst({
        where: { id, staff: { branchId } },
        select: {
          id: true,
          staffId: true,
          date: true,
          status: true,
          timeIn: true,
          timeOut: true,
          breakMin: true,
          notes: true,
        },
      });
      if (!record) throw new NotFoundException('Attendance record not found');

      const timeIn = data.timeIn !== undefined
        ? (data.timeIn ? new Date(data.timeIn) : null)
        : record.timeIn;
      const timeOut = data.timeOut !== undefined
        ? (data.timeOut ? new Date(data.timeOut) : null)
        : record.timeOut;
      assertValidAttendanceState(data.status ?? record.status, timeIn, timeOut);

      const updated = await tx.attendance.update({
        where: { id },
        data: {
          ...(data.timeIn !== undefined ? { timeIn: data.timeIn ? new Date(data.timeIn) : null } : {}),
          ...(data.timeOut !== undefined ? { timeOut: data.timeOut ? new Date(data.timeOut) : null } : {}),
          ...(data.breakMin !== undefined ? { breakMin: data.breakMin } : {}),
          ...(data.status !== undefined ? { status: data.status } : {}),
          ...(data.notes !== undefined
            ? { notes: data.notes }
            : data.status === 'PRESENT' || data.status === 'LATE' ? { notes: null } : {}),
        },
        include: { staff: true },
      });
      await this.audit.log({
        action: 'ATTENDANCE_UPDATED',
        entity: 'ATTENDANCE',
        entityId: id,
        before: record,
        after: {
          id: updated.id,
          staffId: updated.staffId,
          date: updated.date,
          status: updated.status,
          timeIn: updated.timeIn,
          timeOut: updated.timeOut,
          breakMin: updated.breakMin,
          notes: updated.notes,
        },
        userId,
        branchId,
      }, tx);
      return updated;
    });
  }

  async delete(id: string, branchId: string, userId: string) {
    return this.prisma.$transaction(async (tx) => {
      const record = await tx.attendance.findFirst({
        where: { id, staff: { branchId } },
        select: {
          id: true,
          staffId: true,
          date: true,
          status: true,
          timeIn: true,
          timeOut: true,
          breakMin: true,
          notes: true,
        },
      });
      if (!record) throw new NotFoundException('Attendance record not found');
      const deleted = await tx.attendance.delete({ where: { id } });
      await this.audit.log({
        action: 'ATTENDANCE_DELETED',
        entity: 'ATTENDANCE',
        entityId: id,
        before: record,
        after: null,
        userId,
        branchId,
      }, tx);
      return deleted;
    });
  }

  async clockIn(staffId: string, branchId: string) {
    const now = new Date();
    const date = new Date(now);
    date.setHours(0, 0, 0, 0);

    const staff = await this.prisma.staff.findFirst({
      where: { id: staffId, branchId, isActive: true },
    });
    if (!staff) throw new NotFoundException('Active staff member not found in this branch');

    const existing = await this.prisma.attendance.findUnique({
      where: { staffId_date: { staffId, date } },
    });
    if (existing?.timeIn || existing?.timeOut) throw new ConflictException('Staff member is already clocked in today');

    let result;
    if (existing) {
      const update = await this.prisma.attendance.updateMany({
        where: { id: existing.id, timeIn: null, timeOut: null },
        data: { timeIn: now, status: 'PRESENT', notes: null },
      });
      if (update.count !== 1) throw new ConflictException('Staff member is already clocked in today');
      result = await this.prisma.attendance.findUniqueOrThrow({
        where: { id: existing.id },
        include: { staff: true },
      });
    } else {
      try {
        result = await this.prisma.attendance.create({
          data: { staffId, date, timeIn: now, status: 'PRESENT' },
          include: { staff: true },
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          throw new ConflictException('Staff member is already clocked in today');
        }
        throw error;
      }
    }

    this.websocketGateway.emitTherapistCheckedIn(branchId, {
      staffId,
      employeeCode: staff.employeeCode,
      fullName: staff.fullName,
    });
    this.websocketGateway.emitTherapistStatus(branchId, {
      staffId,
      status: 'PRESENT',
      timeIn: now.toISOString(),
      timeOut: null,
    });

    return result;
  }

  async clockOut(staffId: string, branchId: string) {
    const now = new Date();
    const date = new Date(now);
    date.setHours(0, 0, 0, 0);

    const existing = await this.prisma.attendance.findFirst({
      where: { staffId, date, staff: { branchId } },
    });
    if (!existing?.timeIn) throw new NotFoundException('No clock-in record for today');
    if (existing.timeOut) throw new ConflictException('Staff member is already clocked out today');

    const update = await this.prisma.attendance.updateMany({
      where: { id: existing.id, timeIn: { not: null }, timeOut: null },
      data: { timeOut: now, status: 'PRESENT' },
    });
    if (update.count !== 1) throw new ConflictException('Staff member has already been clocked out');

    const result = await this.prisma.attendance.findUniqueOrThrow({
      where: { id: existing.id },
      include: { staff: true },
    });

    // Emit WebSocket event
    this.websocketGateway.emitTherapistCheckedOut(branchId, { staffId });
    this.websocketGateway.emitTherapistStatus(branchId, {
      staffId,
      status: 'PRESENT',
      timeIn: existing.timeIn?.toISOString() ?? null,
      timeOut: now.toISOString(),
    });

    return result;
  }

  async scanBadge(branchId: string, employeeCode: string) {
    const staff = await this.prisma.staff.findFirst({
      where: { employeeCode, branchId, isActive: true },
      select: { id: true, employeeCode: true, fullName: true },
    });
    if (!staff) throw new NotFoundException('Active staff badge not found in this branch');

    const now = new Date();
    const date = new Date(now);
    date.setHours(0, 0, 0, 0);
    const existing = await this.prisma.attendance.findUnique({
      where: { staffId_date: { staffId: staff.id, date } },
    });
    if (existing?.timeOut) throw new ConflictException('Staff member has already clocked out today');

    if (!existing?.timeIn) {
      const attendance = await this.clockIn(staff.id, branchId);
      return { action: 'CLOCK_IN', staff, attendance };
    }

    const attendance = await this.clockOut(staff.id, branchId);
    return { action: 'CLOCK_OUT', staff, attendance };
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
      select: { id: true, employeeCode: true, fullName: true },
    });

    const foundStaffIds = new Set(staff.map(s => s.id));
    const missingStaffIds = staffIds.filter(id => !foundStaffIds.has(id));
    if (missingStaffIds.length > 0) {
      throw new NotFoundException(`Staff not found in this branch: ${missingStaffIds.join(', ')}`);
    }

    const staffMap = new Map(staff.map(s => [s.id, s]));

    const existingAttendance = await this.prisma.attendance.findMany({
      where: { staffId: { in: staffIds }, date: today },
      select: { staffId: true, timeIn: true, timeOut: true },
    });
    const existingAttendanceByStaff = new Map(existingAttendance.map((record) => [record.staffId, record]));

    for (const { staffId, status } of data.attendance) {
      const existing = existingAttendanceByStaff.get(staffId);
      const clearsClockTimes = status === 'ABSENT' || status === 'ON_LEAVE';
      const timeIn = clearsClockTimes
        ? null
        : existing?.timeIn ?? (status === 'PRESENT' || status === 'LATE' ? now : null);
      const timeOut = clearsClockTimes ? null : existing?.timeOut;
      assertValidAttendanceState(status, timeIn, timeOut);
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
            timeIn: status === 'ABSENT' || status === 'ON_LEAVE'
              ? null
              : (status === 'PRESENT' || status === 'LATE') &&
                !existingAttendanceByStaff.get(staffId)?.timeIn ? now : undefined,
            timeOut: status === 'ABSENT' || status === 'ON_LEAVE' ? null : undefined,
            status,
            notes: status === 'ABSENT'
              ? 'Marked absent at shift open'
              : status === 'PRESENT' || status === 'LATE' ? null : undefined,
          },
          include: { staff: true },
        })
      )
    );

    // Emit WebSocket events for each checked-in therapist
    for (const result of results) {
      const staffInfo = staffMap.get(result.staffId);
      if (staffInfo) {
        const status = normalizeAttendanceStatus(result.status, result.timeIn);
        if (isAttendanceClockedIn(result.timeIn, result.timeOut)) {
          this.websocketGateway.emitTherapistCheckedIn(branchId, {
            staffId: result.staffId,
            employeeCode: staffInfo.employeeCode,
            fullName: staffInfo.fullName,
          });
        }
        this.websocketGateway.emitTherapistStatus(branchId, {
          staffId: result.staffId,
          status,
          timeIn: result.timeIn?.toISOString() ?? null,
          timeOut: result.timeOut?.toISOString() ?? null,
        });
      }
    }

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
      const status = attendance
        ? normalizeAttendanceStatus(attendance.status, attendance.timeIn)
        : 'ABSENT';
      return {
        staffId: staff.id,
        employeeCode: staff.employeeCode,
        fullName: staff.fullName,
        role: staff.role,
        status,
        timeIn: attendance?.timeIn,
        timeOut: attendance?.timeOut,
        breakMin: attendance?.breakMin || 0,
        notes: attendance?.notes,
        attendanceId: attendance?.id,
        isCheckedIn: isAttendanceClockedIn(attendance?.timeIn, attendance?.timeOut),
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

    // Emit WebSocket events for auto-created attendance (all ABSENT initially)
    for (const result of results) {
      const status = normalizeAttendanceStatus(result.status, result.timeIn);
      this.websocketGateway.emitTherapistStatus(branchId, {
        staffId: result.staffId,
        status,
        timeIn: result.timeIn?.toISOString() ?? null,
        timeOut: result.timeOut?.toISOString() ?? null,
      });
    }

    return results.map((result) => ({
      ...result,
      status: normalizeAttendanceStatus(result.status, result.timeIn),
    }));
  }
}