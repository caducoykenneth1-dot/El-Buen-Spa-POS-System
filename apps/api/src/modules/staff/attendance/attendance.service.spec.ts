import { ConflictException } from '@nestjs/common';
import { AttendanceStatus } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { WebsocketGateway } from '../../websocket/websocket.gateway';
import { AuditService } from '../../audit/audit.service';
import { AttendanceService } from './attendance.service';

describe('AttendanceService.scanBadge', () => {
  const prisma = {
    staff: { findFirst: jest.fn(), findMany: jest.fn() },
    attendance: { findUnique: jest.fn(), findMany: jest.fn() },
    $transaction: jest.fn(),
  };
  const service = new AttendanceService(
    prisma as unknown as PrismaService,
    {} as unknown as WebsocketGateway,
    { log: jest.fn() } as unknown as AuditService,
  );
  const staff = { id: 'staff-1', employeeCode: 'EMP-001', fullName: 'Test Staff' };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.staff.findFirst.mockResolvedValue(staff);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('clocks in an active staff badge from the authenticated branch', async () => {
    prisma.attendance.findUnique.mockResolvedValue(null);
    const clockIn = jest.spyOn(service, 'clockIn').mockResolvedValue({} as never);

    await expect(service.scanBadge('branch-1', 'EMP-001')).resolves.toMatchObject({
      action: 'CLOCK_IN',
      staff,
    });
    expect(prisma.staff.findFirst).toHaveBeenCalledWith({
      where: { employeeCode: 'EMP-001', branchId: 'branch-1', isActive: true },
      select: { id: true, employeeCode: true, fullName: true },
    });
    expect(clockIn).toHaveBeenCalledWith('staff-1', 'branch-1');
  });

  it('clocks out a staff member who has already clocked in', async () => {
    prisma.attendance.findUnique.mockResolvedValue({ timeIn: new Date(), timeOut: null });
    const clockOut = jest.spyOn(service, 'clockOut').mockResolvedValue({} as never);

    await expect(service.scanBadge('branch-1', 'EMP-001')).resolves.toMatchObject({
      action: 'CLOCK_OUT',
      staff,
    });
    expect(clockOut).toHaveBeenCalledWith('staff-1', 'branch-1');
  });

  it('rejects a second scan after clock-out', async () => {
    prisma.attendance.findUnique.mockResolvedValue({ timeIn: new Date(), timeOut: new Date() });

    await expect(service.scanBadge('branch-1', 'EMP-001')).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('AttendanceService.checkIn', () => {
  const prisma = {
    staff: { findFirst: jest.fn(), findMany: jest.fn() },
    attendance: { findUnique: jest.fn(), findMany: jest.fn(), upsert: jest.fn() },
    $transaction: jest.fn(),
  };
  const websocket = {
    emitTherapistCheckedIn: jest.fn(),
    emitTherapistStatus: jest.fn(),
  };
  const service = new AttendanceService(
    prisma as unknown as PrismaService,
    websocket as unknown as WebsocketGateway,
    { log: jest.fn() } as unknown as AuditService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('allows a clocked-in therapist to be marked absent and clears their clock times', async () => {
    const timeIn = new Date();
    const timeOut = new Date(timeIn.getTime() + 60_000);
    prisma.staff.findMany.mockResolvedValue([
      { id: 'staff-1', employeeCode: 'EMP-001', fullName: 'Test Staff' },
    ]);
    prisma.attendance.findMany.mockResolvedValue([
      { staffId: 'staff-1', timeIn, timeOut },
    ]);
    prisma.attendance.upsert.mockResolvedValue({
      staffId: 'staff-1',
      status: AttendanceStatus.ABSENT,
      timeIn: null,
      timeOut: null,
    });
    prisma.$transaction.mockImplementation((operations) => Promise.all(operations));

    await service.checkIn('branch-1', 'user-1', {
      attendance: [{ staffId: 'staff-1', status: AttendanceStatus.ABSENT }],
    });

    expect(prisma.attendance.upsert).toHaveBeenCalledWith(expect.objectContaining({
      update: expect.objectContaining({
        status: AttendanceStatus.ABSENT,
        timeIn: null,
        timeOut: null,
      }),
    }));
    expect(websocket.emitTherapistStatus).toHaveBeenCalledWith('branch-1', expect.objectContaining({
      status: AttendanceStatus.ABSENT,
      timeIn: null,
      timeOut: null,
    }));
  });
});

describe('AttendanceService audited mutations', () => {
  const record = {
    id: 'attendance-1',
    staffId: 'staff-1',
    date: new Date('2025-01-01T00:00:00.000Z'),
    status: AttendanceStatus.PRESENT,
    timeIn: new Date('2025-01-01T08:00:00.000Z'),
    timeOut: null,
    breakMin: 0,
    notes: null,
  };
  const prisma = {
    attendance: {
      findFirst: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const transaction = { attendance: prisma.attendance };
  const audit = { log: jest.fn().mockResolvedValue(null) };
  const service = new AttendanceService(
    prisma as unknown as PrismaService,
    {} as unknown as WebsocketGateway,
    audit as unknown as AuditService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation((callback) => callback(transaction));
  });

  it('returns not found and does not mutate or log cross-branch attendance', async () => {
    prisma.attendance.findFirst.mockResolvedValue(null);

    await expect(service.update('attendance-1', 'branch-2', 'manager-1', { notes: 'Corrected' }))
      .rejects.toThrow('Attendance record not found');
    await expect(service.delete('attendance-1', 'branch-2', 'manager-1'))
      .rejects.toThrow('Attendance record not found');

    expect(prisma.attendance.update).not.toHaveBeenCalled();
    expect(prisma.attendance.delete).not.toHaveBeenCalled();
    expect(audit.log).not.toHaveBeenCalled();
  });

  it('logs before and after values for manager attendance updates', async () => {
    const updated = { ...record, notes: 'Corrected' };
    prisma.attendance.findFirst.mockResolvedValue(record);
    prisma.attendance.update.mockResolvedValue(updated);

    await service.update('attendance-1', 'branch-1', 'manager-1', { notes: 'Corrected' });

    expect(audit.log).toHaveBeenCalledWith(expect.objectContaining({
      action: 'ATTENDANCE_UPDATED',
      entity: 'ATTENDANCE',
      entityId: 'attendance-1',
      before: record,
      after: updated,
      userId: 'manager-1',
      branchId: 'branch-1',
    }), transaction);
  });

  it('audits attendance deletion with before values and the manager actor', async () => {
    prisma.attendance.findFirst.mockResolvedValue(record);
    prisma.attendance.delete.mockResolvedValue(record);

    await service.delete('attendance-1', 'branch-1', 'manager-1');

    expect(audit.log).toHaveBeenCalledWith(expect.objectContaining({
      action: 'ATTENDANCE_DELETED',
      entity: 'ATTENDANCE',
      entityId: 'attendance-1',
      before: record,
      after: null,
      userId: 'manager-1',
      branchId: 'branch-1',
    }), transaction);
  });
});
