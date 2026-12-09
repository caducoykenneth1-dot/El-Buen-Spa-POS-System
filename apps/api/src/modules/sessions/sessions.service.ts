import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  SessionStatus,
  AppointmentStatus,
  OrderStatus,
  OrderType,
  PaymentMethod,
  StaffRole,
  Prisma,
} from '@prisma/client';
import { WebsocketGateway } from '../../modules/websocket/websocket.gateway';

@Injectable()
export class SessionsService {
  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => WebsocketGateway))
    private websocketGateway: WebsocketGateway,
  ) {}

  async startSession(branchId: string, data: {
    appointmentId: string;
    staffId: string;
    durationMin: number;
  }) {
    const { appointmentId, staffId, durationMin } = data;

    // Verify appointment exists and belongs to branch
    const appointment = await this.prisma.appointment.findFirst({
      where: { id: appointmentId, branchId },
      include: {
        services: { include: { service: true } },
        staff: true,
        client: true,
      },
    });

    if (!appointment) {
      throw new NotFoundException('Appointment not found');
    }

    if (appointment.status === 'CANCELLED' || appointment.status === 'NO_SHOW') {
      throw new BadRequestException('Cannot start session for cancelled/no-show appointment');
    }

    // Verify staff exists and is a therapist
    const staff = await this.prisma.staff.findFirst({
      where: { id: staffId, branchId, isActive: true },
    });

    if (!staff) {
      throw new NotFoundException('Staff not found');
    }

    // Check if session already exists for this appointment
    const existingSession = await this.prisma.session.findUnique({
      where: { appointmentId },
    });

    if (existingSession) {
      throw new BadRequestException('Session already exists for this appointment');
    }

    // Generate session code
    const today = new Date();
    const dateStr = today.toISOString().split('T')[0].replace(/-/g, '');
    const count = await this.prisma.session.count({
      where: {
        branchId,
        createdAt: {
          gte: new Date(today.setHours(0, 0, 0, 0)),
          lt: new Date(today.setHours(23, 59, 59, 999)),
        },
      },
    });
    const code = `SES-${dateStr}-${String(count + 1).padStart(4, '0')}`;

    // Create session
    const session = await this.prisma.session.create({
      data: {
        code,
        status: 'ACTIVE',
        startTime: new Date(),
        durationMin,
        elapsedSeconds: 0,
        overtimeSeconds: 0,
        appointmentId,
        staffId,
        branchId,
      },
      include: { staff: true, appointment: { include: { client: true } } },
    });

    // Update appointment status to IN_SERVICE
    await this.prisma.appointment.update({
      where: { id: appointmentId },
      data: {
        status: 'IN_SERVICE',
        startedAt: new Date(),
      },
    });

    // Emit WebSocket events
    this.websocketGateway.emitAppointmentStatus(branchId, {
      appointmentId,
      status: 'IN_SERVICE',
      therapistId: staffId,
      roomId: appointment.roomId,
    });

    // Emit session started event
    this.websocketGateway.emitToBranch(branchId, 'session:started', {
      session,
      appointment: {
        id: appointment.id,
        code: appointment.code,
        clientName: `${appointment.client.firstName} ${appointment.client.lastName}`,
        serviceName: appointment.services[0]?.service?.name,
      },
      therapist: { id: staff.id, name: staff.fullName },
    });

    return session;
  }

  async tickSession(branchId: string, sessionId: string, data: {
    elapsedSeconds: number;
    overtimeSeconds?: number;
  }) {
    const { elapsedSeconds, overtimeSeconds = 0 } = data;

    const session = await this.prisma.session.findFirst({
      where: { id: sessionId, branchId },
    });

    if (!session) {
      throw new NotFoundException('Session not found');
    }

    if (session.status === 'COMPLETED') {
      throw new BadRequestException('Cannot tick completed session');
    }

    let status: SessionStatus = 'ACTIVE';
    if (overtimeSeconds > 0) {
      status = 'OVERTIME';
    }

    const updated = await this.prisma.session.update({
      where: { id: sessionId },
      data: {
        elapsedSeconds,
        overtimeSeconds,
        status,
        syncedAt: new Date(),
      },
    });

    // Emit timer tick event for real-time updates
    this.websocketGateway.emitToBranch(branchId, 'session:tick', {
      sessionId,
      elapsedSeconds,
      overtimeSeconds,
      status,
    });

    return updated;
  }

  async completeSession(branchId: string, sessionId: string, data: {
    elapsedSeconds?: number;
    overtimeSeconds?: number;
  }) {
    const { elapsedSeconds, overtimeSeconds = 0 } = data;

    const session = await this.prisma.session.findFirst({
      where: { id: sessionId, branchId },
      include: { appointment: { include: { services: { include: { service: true } } } } },
    });

    if (!session) {
      throw new NotFoundException('Session not found');
    }

    if (session.status === 'COMPLETED') {
      throw new BadRequestException('Session already completed');
    }

    const finalElapsed = elapsedSeconds ?? session.elapsedSeconds;
    const finalOvertime = overtimeSeconds ?? session.overtimeSeconds;

    const updated = await this.prisma.session.update({
      where: { id: sessionId },
      data: {
        status: 'COMPLETED',
        endTime: new Date(),
        elapsedSeconds: finalElapsed,
        overtimeSeconds: finalOvertime,
        syncedAt: new Date(),
      },
    });

    const appointmentId = session.appointmentId!;

    // Update appointment status to COMPLETED
    await this.prisma.appointment.update({
      where: { id: appointmentId },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
      },
    });

    // Complete appointment services
    await this.prisma.appointmentService.updateMany({
      where: { appointmentId, status: { not: 'DONE' } },
      data: { status: 'DONE', completedAt: new Date() },
    });

    // Emit WebSocket events
    this.websocketGateway.emitAppointmentStatus(branchId, {
      appointmentId,
      status: 'COMPLETED',
      therapistId: session.staffId,
    });

    this.websocketGateway.emitToBranch(branchId, 'session:completed', {
      session: updated,
      appointmentId: session.appointmentId,
    });

    return updated;
  }

  async getSession(branchId: string, sessionId: string) {
    const session = await this.prisma.session.findFirst({
      where: { id: sessionId, branchId },
      include: {
        staff: true,
        appointment: {
          include: {
            client: true,
            services: { include: { service: true, variant: true } },
          },
        },
      },
    });

    if (!session) {
      throw new NotFoundException('Session not found');
    }

    return session;
  }

  async getActiveSessions(branchId: string) {
    return this.prisma.session.findMany({
      where: {
        branchId,
        status: { in: ['ACTIVE', 'PAUSED', 'OVERTIME'] },
      },
      include: {
        staff: true,
        appointment: {
          include: {
            client: true,
            services: { include: { service: true } },
          },
        },
      },
      orderBy: { startTime: 'asc' },
    });
  }

  async getSessionsByStaff(branchId: string, staffId: string, date?: Date) {
    const where: Prisma.SessionWhereInput = {
      branchId,
      staffId,
    };

    if (date) {
      const startOfDay = new Date(date);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(date);
      endOfDay.setHours(23, 59, 59, 999);
      where.startTime = { gte: startOfDay, lte: endOfDay };
    }

    return this.prisma.session.findMany({
      where,
      include: {
        appointment: {
          include: {
            client: true,
            services: { include: { service: true } },
          },
        },
      },
      orderBy: { startTime: 'desc' },
    });
  }

  // Walk-in intake: creates appointment + order + starts session
  async createWalkIn(branchId: string, userId: string, data: {
    clientId: string;
    serviceId: string;
    roomId?: string;
    notes?: string;
  }) {
    const { clientId, serviceId, roomId, notes } = data;

    // Verify client
    const client = await this.prisma.client.findFirst({
      where: { id: clientId, branchId },
    });
    if (!client) throw new NotFoundException('Client not found');

    // Verify service
    const service = await this.prisma.service.findFirst({
      where: { id: serviceId, branchId, isActive: true },
    });
    if (!service) throw new NotFoundException('Service not found');

    // Get next available therapist from rotation
    const therapist = await this.getNextTherapist(branchId);
    if (!therapist) throw new BadRequestException('No available therapists checked in');

    // Verify room if provided
    let assignedRoomId = roomId;
    if (roomId) {
      const room = await this.prisma.room.findFirst({
        where: { id: roomId, branchId, isActive: true },
      });
      if (!room) throw new NotFoundException('Room not found');
    } else {
      // Auto-assign available room
      const availableRoom = await this.prisma.room.findFirst({
        where: { branchId, isActive: true, type: 'TREATMENT' },
      });
      if (availableRoom) assignedRoomId = availableRoom.id;
    }

    const now = new Date();
    const endTime = new Date(now.getTime() + service.durationMin * 60000);

    // Create appointment
    const appointment = await this.prisma.appointment.create({
      data: {
        code: `WK-${now.toISOString().split('T')[0].replace(/-/g, '')}-${Math.random().toString(36).substr(2, 6).toUpperCase()}`,
        status: 'IN_SERVICE',
        startTime: now,
        endTime,
        totalDuration: service.durationMin,
        totalPrice: service.basePrice,
        notes,
        isWalkIn: true,
        startedAt: now,
        branchId,
        clientId,
        roomId: assignedRoomId,
        services: {
          create: {
            sequence: 0,
            price: service.basePrice,
            durationMin: service.durationMin,
            status: 'IN_PROGRESS',
            serviceId,
            staffId: therapist.id,
            roomId: assignedRoomId,
            startedAt: now,
          },
        },
        staff: {
          create: {
            staffId: therapist.id,
            role: 'PRIMARY',
          },
        },
      },
      include: {
        client: true,
        services: { include: { service: true } },
        staff: { include: { staff: true } },
      },
    });

    // Create order
    const order = await this.prisma.order.create({
      data: {
        code: `ORD-${now.toISOString().split('T')[0].replace(/-/g, '')}-${Math.random().toString(36).substr(2, 6).toUpperCase()}`,
        type: 'SERVICE',
        status: 'OPEN',
        subtotal: service.basePrice,
        taxTotal: Math.round(service.basePrice * (service.taxRate.toNumber() / 100)),
        total: service.basePrice + Math.round(service.basePrice * (service.taxRate.toNumber() / 100)),
        balance: service.basePrice + Math.round(service.basePrice * (service.taxRate.toNumber() / 100)),
        branchId,
        clientId,
        appointmentId: appointment.id,
        items: {
          create: {
            type: 'SERVICE',
            name: service.name,
            quantity: 1,
            unitPrice: service.basePrice,
            discount: 0,
            taxRate: service.taxRate,
            taxAmount: Math.round(service.basePrice * (service.taxRate.toNumber() / 100)),
            lineTotal: service.basePrice + Math.round(service.basePrice * (service.taxRate.toNumber() / 100)),
            serviceId,
            sortOrder: 0,
          },
        },
      },
    });

    // Start session
    const session = await this.startSession(branchId, {
      appointmentId: appointment.id,
      staffId: therapist.id,
      durationMin: service.durationMin,
    });

    // Emit WebSocket events
    this.websocketGateway.emitAppointmentCreated(branchId, appointment);
    this.websocketGateway.emitToBranch(branchId, 'order:created', { order });
    this.websocketGateway.emitToBranch(branchId, 'rotation:next-changed', {
      nextTherapistId: therapist.id,
      nextTherapistName: therapist.fullName,
    });

    return { appointment, order, session, therapist };
  }

  // Check-in reservation: convert BOOKED/CONFIRMED appointment to IN_SERVICE + start session
  async checkInAppointment(branchId: string, appointmentId: string, data: {
    staffId?: string;
    roomId?: string;
  }) {
    const { staffId, roomId } = data;

    const appointment = await this.prisma.appointment.findFirst({
      where: { id: appointmentId, branchId },
      include: {
        services: { include: { service: true } },
        staff: { include: { staff: true } },
        client: true,
      },
    });

    if (!appointment) {
      throw new NotFoundException('Appointment not found');
    }

    if (!['BOOKED', 'CONFIRMED', 'ARRIVED'].includes(appointment.status)) {
      throw new BadRequestException('Appointment cannot be checked in');
    }

    // Determine therapist
    let therapistId = staffId;
    if (!therapistId) {
      // Use assigned therapist or get from rotation
      if (appointment.staff.length > 0) {
        therapistId = appointment.staff[0].staffId;
      } else {
        const therapist = await this.getNextTherapist(branchId);
        if (!therapist) throw new BadRequestException('No available therapists checked in');
        therapistId = therapist.id;
      }
    }

    // Verify therapist
    const therapist = await this.prisma.staff.findFirst({
      where: { id: therapistId, branchId, isActive: true },
    });
    if (!therapist) throw new NotFoundException('Therapist not found');

    // Update appointment with therapist if not assigned
    if (appointment.staff.length === 0) {
      await this.prisma.appointmentStaff.create({
        data: {
          appointmentId: appointment.id,
          staffId: therapistId,
          role: 'PRIMARY',
        },
      });
    }

    // Update room if provided
    if (roomId && roomId !== appointment.roomId) {
      await this.prisma.appointment.update({
        where: { id: appointmentId },
        data: { roomId },
      });
      // Also update appointment services
      await this.prisma.appointmentService.updateMany({
        where: { appointmentId },
        data: { roomId },
      });
    }

    // Start session
    const durationMin = appointment.services[0]?.durationMin || appointment.totalDuration;
    const session = await this.startSession(branchId, {
      appointmentId: appointment.id,
      staffId: therapistId!,
      durationMin,
    });

    // Update appointment status
    await this.prisma.appointment.update({
      where: { id: appointmentId },
      data: {
        status: 'IN_SERVICE',
        checkedInAt: new Date(),
        startedAt: new Date(),
      },
    });

    // Emit WebSocket events
    this.websocketGateway.emitAppointmentStatus(branchId, {
      appointmentId,
      status: 'IN_SERVICE',
      therapistId,
      roomId: roomId || appointment.roomId,
    });

    return { appointment, session, therapist };
  }

  private async getNextTherapist(branchId: string) {
    // Get rotation rule
    const rotationRule = await this.prisma.rotationRule.findUnique({
      where: { branchId },
    });

    // Rotation should follow active clock-ins, even if an old record has a stale status.
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const attendance = await this.prisma.attendance.findMany({
      where: {
        date: { gte: today, lt: tomorrow },
        timeIn: { not: null },
        timeOut: null,
        staff: { branchId, isActive: true, role: 'THERAPIST' },
      },
      include: { staff: true },
      orderBy: { staff: { rotationPosition: 'asc' } },
    });

    if (attendance.length === 0) return null;

    // Return first therapist in rotation
    return attendance[0].staff;
  }
}