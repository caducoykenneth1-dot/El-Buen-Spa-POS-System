import { AppointmentsService } from './appointments.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AvailabilityService } from './availability.service';
import { WebsocketGateway } from '../../modules/websocket/websocket.gateway';

describe('AppointmentsService.findAll', () => {
  it('filters appointments by client within the current branch', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const count = jest.fn().mockResolvedValue(0);
    const prisma = {
      appointment: { findMany, count },
    } as unknown as PrismaService;
    const service = new AppointmentsService(
      prisma,
      {} as AvailabilityService,
      {} as WebsocketGateway,
    );

    await service.findAll('branch-1', { clientId: 'client-1' });

    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { branchId: 'branch-1', clientId: 'client-1' },
    }));
    expect(count).toHaveBeenCalledWith({ where: { branchId: 'branch-1', clientId: 'client-1' } });
  });

  it('filters appointments by an inclusive-start, exclusive-end date range', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const count = jest.fn().mockResolvedValue(0);
    const prisma = {
      appointment: { findMany, count },
    } as unknown as PrismaService;
    const service = new AppointmentsService(
      prisma,
      {} as AvailabilityService,
      {} as WebsocketGateway,
    );
    const startDate = '2026-12-07T16:00:00.000Z';
    const endDate = '2026-12-14T16:00:00.000Z';

    await service.findAll('branch-1', { startDate, endDate });

    const where = {
      branchId: 'branch-1',
      startTime: { gte: new Date(startDate), lt: new Date(endDate) },
    };
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where }));
    expect(count).toHaveBeenCalledWith({ where });
  });

  it('rejects invalid date ranges before querying the database', async () => {
    const findMany = jest.fn();
    const count = jest.fn();
    const prisma = {
      appointment: { findMany, count },
    } as unknown as PrismaService;
    const service = new AppointmentsService(
      prisma,
      {} as AvailabilityService,
      {} as WebsocketGateway,
    );

    await expect(service.findAll('branch-1', {
      startDate: 'invalid',
      endDate: '2026-12-14T16:00:00.000Z',
    })).rejects.toThrow('A valid startDate and endDate range is required');
    expect(findMany).not.toHaveBeenCalled();
    expect(count).not.toHaveBeenCalled();
  });
});

describe('AppointmentsService.create', () => {
  it('rejects appointment start times in the past before querying the database', async () => {
    const service = new AppointmentsService(
      {} as PrismaService,
      {} as AvailabilityService,
      {} as WebsocketGateway,
    );

    await expect(service.create('branch-1', 'user-1', {
      clientId: 'client-1',
      serviceIds: ['service-1'],
      startTime: new Date(Date.now() - 60_000).toISOString(),
    })).rejects.toThrow('Appointments cannot be scheduled in the past');
  });

  it('omits an empty optional variant ID when creating appointment services', async () => {
    const createAppointment = jest.fn().mockResolvedValue({ id: 'appointment-1' });
    const prisma = {
      client: { findFirst: jest.fn().mockResolvedValue({ id: 'client-1' }) },
      service: {
        findMany: jest.fn().mockResolvedValue([{
          id: 'service-1',
          durationMin: 60,
          basePrice: 100,
          variants: [],
        }]),
      },
      appointment: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: createAppointment,
      },
    } as unknown as PrismaService;
    const availability = {
      checkAvailability: jest.fn().mockResolvedValue(true),
    } as unknown as AvailabilityService;
    const websocket = {
      emitAppointmentCreated: jest.fn(),
    } as unknown as WebsocketGateway;
    const service = new AppointmentsService(prisma, availability, websocket);

    await service.create('branch-1', 'user-1', {
      clientId: 'client-1',
      serviceIds: ['service-1'],
      variantIds: [''],
      startTime: new Date(Date.now() + 60 * 60_000).toISOString(),
    });

    expect(createAppointment).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        services: {
          create: [{
            serviceId: 'service-1',
            durationMin: 60,
            price: 100,
            sequence: 0,
          }],
        },
      }),
    }));
  });

  it('rejects moving an appointment to a past start time', async () => {
    const service = new AppointmentsService(
      {} as PrismaService,
      {} as AvailabilityService,
      {} as WebsocketGateway,
    );
    const existingStartTime = new Date(Date.now() + 60 * 60_000);
    jest.spyOn(service, 'findById').mockResolvedValue({
      status: 'BOOKED',
      startTime: existingStartTime,
      endTime: new Date(existingStartTime.getTime() + 60 * 60_000),
      totalDuration: 60,
    } as Awaited<ReturnType<AppointmentsService['findById']>>);

    await expect(service.update('appointment-1', 'branch-1', {
      startTime: new Date(Date.now() - 60_000).toISOString(),
    })).rejects.toThrow('Appointments cannot be scheduled in the past');
  });
});
