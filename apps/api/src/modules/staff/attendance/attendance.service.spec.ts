import { ConflictException } from '@nestjs/common';
import { AttendanceStatus } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { WebsocketGateway } from '../../websocket/websocket.gateway';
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
