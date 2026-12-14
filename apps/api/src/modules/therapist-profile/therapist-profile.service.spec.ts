import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { TherapistProfileService } from './therapist-profile.service';

describe('TherapistProfileService branch isolation', () => {
  const prisma = {
    staff: { findFirst: jest.fn() },
    attendance: { findMany: jest.fn() },
    workplaceIncident: { findMany: jest.fn() },
    session: { findMany: jest.fn(), count: jest.fn() },
    commissionEntry: { findMany: jest.fn(), aggregate: jest.fn() },
    appointment: { findMany: jest.fn() },
    orderItem: { findMany: jest.fn() },
    commissionRule: { findMany: jest.fn(), update: jest.fn(), create: jest.fn() },
  };
  const service = new TherapistProfileService(prisma as unknown as PrismaService);
  const range = { from: new Date('2025-01-01'), to: new Date('2025-01-31') };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.staff.findFirst.mockResolvedValue(null);
  });

  it('returns not found for every staff-ID route when the therapist is outside the branch', async () => {
    const requests = [
      () => service.getProfile('branch-2', 'staff-1', {}),
      () => service.getAttendance('branch-2', 'staff-1', range),
      () => service.getIncidents('branch-2', 'staff-1', range),
      () => service.getSessions('branch-2', 'staff-1', range),
      () => service.getCommissions('branch-2', 'staff-1', range),
      () => service.getAppointments('branch-2', 'staff-1', range),
      () => service.calculatePerformance('branch-2', 'staff-1', range, range),
      () => service.getIncidentsList('branch-2', 'staff-1'),
      () => service.getPayslipData('branch-2', 'staff-1', '2025-01-01', '2025-01-31'),
      () => service.setTherapistCommissionOverride('branch-2', { staffId: 'staff-1', rate: 10 }),
    ];

    for (const request of requests) {
      await expect(request()).rejects.toBeInstanceOf(NotFoundException);
    }

    expect(prisma.attendance.findMany).not.toHaveBeenCalled();
    expect(prisma.workplaceIncident.findMany).not.toHaveBeenCalled();
    expect(prisma.session.findMany).not.toHaveBeenCalled();
    expect(prisma.commissionEntry.findMany).not.toHaveBeenCalled();
    expect(prisma.appointment.findMany).not.toHaveBeenCalled();
    expect(prisma.commissionEntry.aggregate).not.toHaveBeenCalled();
  });

  it('includes the authenticated branch in related appointment queries', async () => {
    prisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    prisma.appointment.findMany.mockResolvedValue([]);

    await service.getAppointments('branch-1', 'staff-1', range);

    expect(prisma.appointment.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        branchId: 'branch-1',
        staff: { some: { staffId: 'staff-1' } },
      }),
    }));
  });
});
