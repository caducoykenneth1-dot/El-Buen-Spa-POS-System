import { Injectable, NotFoundException, ConflictException, BadRequestException, Inject, forwardRef } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { normalizePagination } from '../../common/utils/pagination';
import { AvailabilityService } from './availability.service';
import { canTransition, isTerminalStatus } from './status-machine';
import { AppointmentStatus, OrderItemType } from '@prisma/client';
import { WebsocketGateway } from '../../modules/websocket/websocket.gateway';

@Injectable()
export class AppointmentsService {
  constructor(
    private prisma: PrismaService,
    private availability: AvailabilityService,
    @Inject(forwardRef(() => WebsocketGateway))
    private websocketGateway: WebsocketGateway,
  ) {}

  async findAll(branchId: string, query: {
    date?: string;
    startDate?: string;
    endDate?: string;
    staffId?: string;
    roomId?: string;
    clientId?: string;
    status?: string;
    page?: number;
    limit?: number;
  }) {
    const { date, startDate, endDate, staffId, roomId, clientId, status, page, limit } = query;
    const pagination = normalizePagination(page, limit, 50);
    const where: any = { branchId };

    if (startDate || endDate) {
      const rangeStart = startDate ? new Date(startDate) : null;
      const rangeEnd = endDate ? new Date(endDate) : null;
      if (!rangeStart || !rangeEnd || Number.isNaN(rangeStart.getTime()) || Number.isNaN(rangeEnd.getTime()) || rangeEnd <= rangeStart) {
        throw new BadRequestException('A valid startDate and endDate range is required');
      }
      where.startTime = { gte: rangeStart, lt: rangeEnd };
    } else if (date) {
      const start = new Date(date);
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setDate(end.getDate() + 1);
      where.startTime = { gte: start, lt: end };
    }
    if (staffId) where.staff = { some: { staffId } };
    if (roomId) where.roomId = roomId;
    if (clientId) where.clientId = clientId;
    if (status) where.status = status;

    const [data, total] = await Promise.all([
      this.prisma.appointment.findMany({
        where,
        include: {
          client: true,
          room: true,
          services: { include: { service: true, variant: true, staff: true } },
          staff: { include: { staff: true } },
        },
        orderBy: { startTime: 'asc' },
        skip: pagination.skip,
        take: pagination.limit,
      }),
      this.prisma.appointment.count({ where }),
    ]);

    return {
      data,
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(total / pagination.limit),
    };
  }

  async findById(id: string, branchId: string) {
    const appointment = await this.prisma.appointment.findFirst({
      where: { id, branchId },
      include: {
        client: true,
        room: true,
        services: { include: { service: true, variant: true, staff: true } },
        staff: { include: { staff: true } },
        statusHistory: { include: { changedBy: true }, orderBy: { createdAt: 'desc' } },
        order: { include: { items: true, payments: true } },
      },
    });
    if (!appointment) throw new NotFoundException('Appointment not found');
    return appointment;
  }

  async create(branchId: string, userId: string, data: {
    clientId: string;
    serviceIds: string[];
    variantIds?: string[];
    staffIds?: string[];
    roomId?: string;
    startTime: string;
    notes?: string;
    source?: string;
    isWalkIn?: boolean;
  }) {
    const startTime = new Date(data.startTime);
    if (Number.isNaN(startTime.getTime())) {
      throw new BadRequestException('Invalid appointment start time');
    }
    if (startTime <= new Date()) {
      throw new BadRequestException('Appointments cannot be scheduled in the past');
    }

    const client = await this.prisma.client.findFirst({ where: { id: data.clientId, branchId } });
    if (!client) throw new NotFoundException('Client not found');

    const services = await this.prisma.service.findMany({
      where: { id: { in: data.serviceIds }, branchId },
      include: { variants: true },
    });
    if (services.length !== data.serviceIds.length) throw new BadRequestException('Invalid services');

    let totalDuration = 0;
    let totalPrice = 0;
    const appointmentServices = [];

    for (let i = 0; i < data.serviceIds.length; i++) {
      const service = services.find(s => s.id === data.serviceIds[i]);
      if (!service) throw new BadRequestException('Invalid service');
      const requestedVariantId = data.variantIds?.[i];
      let variantId: string | undefined;
      let duration = service.durationMin;
      let price = service.basePrice;

      if (requestedVariantId) {
        const variant = service.variants.find(v => v.id === requestedVariantId);
        if (!variant) throw new BadRequestException('Invalid service variant');
        variantId = variant.id;
        duration = variant.durationMin;
        price = variant.price;
      }

      totalDuration += duration;
      totalPrice += price;
      appointmentServices.push({
        serviceId: service.id,
        ...(variantId ? { variantId } : {}),
        durationMin: duration,
        price,
        sequence: i,
      });
    }

    const endTime = new Date(startTime.getTime() + totalDuration * 60000);

    const clientConflict = await this.prisma.appointment.findFirst({
      where: {
        branchId,
        clientId: data.clientId,
        startTime: { lt: endTime },
        endTime: { gt: startTime },
        status: { in: ['BOOKED', 'CONFIRMED', 'ARRIVED', 'IN_SERVICE'] },
      },
      select: { id: true },
    });
    if (clientConflict) throw new ConflictException('Client already has an appointment during this time');

    const available = await this.availability.checkAvailability(
      branchId, startTime, endTime, data.staffIds?.[0], data.roomId
    );
    if (!available) throw new ConflictException('Time slot not available');

    const lastApt = await this.prisma.appointment.findFirst({
      where: { branchId },
      orderBy: { code: 'desc' },
      select: { code: true },
    });
    let nextNumber = 1;
    if (lastApt?.code) {
      const match = lastApt.code.match(/APT-(\d+)-(\d+)/);
      if (match) nextNumber = parseInt(match[2]) + 1;
    }
    const dateStr = startTime.toISOString().split('T')[0].replace(/-/g, '');
    const code = `APT-${dateStr}-${String(nextNumber).padStart(4, '0')}`;

    const appointment = await this.prisma.appointment.create({
      data: {
        code,
        branchId,
        clientId: data.clientId,
        roomId: data.roomId,
        startTime,
        endTime,
        totalDuration,
        totalPrice,
        notes: data.notes,
        source: data.source || 'manual',
        isWalkIn: data.isWalkIn || false,
        services: { create: appointmentServices },
        staff: { create: (data.staffIds || []).map(staffId => ({ staffId, role: 'PRIMARY' })) },
        statusHistory: { create: { toStatus: 'BOOKED', changedById: userId } },
      },
      include: {
        client: true,
        room: true,
        services: { include: { service: true, variant: true, staff: true } },
        staff: { include: { staff: true } },
      },
    });

    // Emit WebSocket event
    this.websocketGateway.emitAppointmentCreated(branchId, appointment);

    return appointment;
  }

  async update(id: string, branchId: string, data: {
    startTime?: string;
    endTime?: string;
    staffId?: string;
    staffIds?: string[];
    roomId?: string | null;
    notes?: string | null;
  }) {
    const appointment = await this.findById(id, branchId);
    if (appointment.status !== 'BOOKED' && appointment.status !== 'CONFIRMED') {
      throw new BadRequestException('Only booked or confirmed appointments can be edited');
    }

    const startTime = data.startTime !== undefined ? new Date(data.startTime) : appointment.startTime;
    const endTime = data.endTime
      ? new Date(data.endTime)
      : data.startTime
        ? new Date(startTime.getTime() + appointment.totalDuration * 60000)
        : appointment.endTime;
    if (Number.isNaN(startTime.getTime()) || Number.isNaN(endTime.getTime()) || endTime <= startTime) {
      throw new BadRequestException('Appointment end time must be after its start time');
    }
    const clientConflict = await this.prisma.appointment.findFirst({
      where: {
        branchId,
        clientId: appointment.clientId,
        id: { not: id },
        startTime: { lt: endTime },
        endTime: { gt: startTime },
        status: { in: ['BOOKED', 'CONFIRMED', 'ARRIVED', 'IN_SERVICE'] },
      },
      select: { id: true },
    });
    if (clientConflict) throw new ConflictException('Client already has an appointment during this time');
    if (
      data.startTime !== undefined
      && startTime.getTime() !== appointment.startTime.getTime()
      && startTime <= new Date()
    ) {
      throw new BadRequestException('Appointments cannot be scheduled in the past');
    }

    const staffIds = data.staffIds ?? (data.staffId ? [data.staffId] : undefined);
    if (staffIds) {
      const staff = await this.prisma.staff.findMany({
        where: { id: { in: staffIds }, branchId, isActive: true },
        select: { id: true },
      });
      if (staff.length !== new Set(staffIds).size) {
        throw new BadRequestException('One or more selected staff members are invalid');
      }
    }

    const roomId = data.roomId === undefined ? appointment.roomId : data.roomId;
    if (roomId) {
      const room = await this.prisma.room.findFirst({ where: { id: roomId, branchId, isActive: true } });
      if (!room) throw new BadRequestException('Selected room is invalid');
    }

    const available = await this.availability.checkAvailability(
      branchId,
      startTime,
      endTime,
      staffIds?.[0],
      roomId ?? undefined,
      id,
    );
    if (!available) throw new ConflictException('Time slot not available');

    const updated = await this.prisma.appointment.update({
      where: { id },
      data: {
        startTime,
        endTime,
        roomId,
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
        ...(staffIds
          ? {
              staff: {
                deleteMany: {},
                create: staffIds.map((staffId, index) => ({
                  staffId,
                  role: index === 0 ? 'PRIMARY' : 'ASSISTANT',
                })),
              },
            }
          : {}),
      },
      include: {
        client: true,
        room: true,
        services: { include: { service: true, variant: true, staff: true } },
        staff: { include: { staff: true } },
      },
    });

    this.websocketGateway.emitAppointmentUpdated(branchId, updated);
    return updated;
  }

  async updateStatus(id: string, branchId: string, userId: string, status: AppointmentStatus, reason?: string) {
    const appointment = await this.findById(id, branchId);

    if (!canTransition(appointment.status, status)) {
      throw new BadRequestException(`Cannot transition from ${appointment.status} to ${status}`);
    }

    const updateData: any = { status };
    const now = new Date();

    switch (status) {
      case 'CONFIRMED': updateData.checkedInAt = null; break;
      case 'ARRIVED': updateData.checkedInAt = now; break;
      case 'IN_SERVICE': updateData.startedAt = now; break;
      case 'COMPLETED': updateData.completedAt = now; break;
      case 'CANCELLED': updateData.cancelledAt = now; updateData.cancelReason = reason; break;
      case 'NO_SHOW': updateData.cancelledAt = now; updateData.cancelReason = 'No show'; break;
    }

    const updated = await this.prisma.appointment.update({
      where: { id },
      data: {
        ...updateData,
        statusHistory: { create: { fromStatus: appointment.status, toStatus: status, reason, changedById: userId } },
      },
      include: { statusHistory: { include: { changedBy: true } }, staff: true },
    });

    // Emit WebSocket event for status change
    const therapistId = updated.staff?.[0]?.staffId;
    const roomId = updated.roomId;
    this.websocketGateway.emitAppointmentStatus(branchId, {
      appointmentId: id,
      status,
      therapistId,
      roomId,
    });

    if (status === 'COMPLETED') {
      await this.completeAppointmentServices(id, branchId);
    }

    return updated;
  }

  private async completeAppointmentServices(appointmentId: string, branchId: string) {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: { services: { include: { service: { include: { consumables: true } } } } },
    });
    if (!appointment) throw new NotFoundException('Appointment not found');

    for (const aptService of appointment.services) {
      await this.prisma.appointmentService.update({
        where: { id: aptService.id },
        data: { status: 'DONE', completedAt: new Date() },
      });

      for (const consumable of aptService.service.consumables) {
        await this.prisma.stockMovement.create({
          data: {
            productId: consumable.productId,
            branchId,
            type: 'CONSUME',
            quantity: consumable.quantity,
            reference: `Appointment ${appointment.code}`,
            notes: `Consumed for ${aptService.service.name}`,
          },
        });

        await this.prisma.stockLevel.update({
          where: { productId_branchId: { productId: consumable.productId, branchId } },
          data: { quantity: { decrement: consumable.quantity } },
        });
      }
    }

    await this.createOrderFromAppointment(appointmentId, branchId);
  }

  private async createOrderFromAppointment(appointmentId: string, branchId: string) {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: { client: true, services: { include: { service: true, variant: true } } },
    });
    if (!appointment) throw new NotFoundException('Appointment not found');

    const orderItems = appointment.services.map((s, i) => ({
      type: OrderItemType.SERVICE,
      name: s.service.name + (s.variant ? ` - ${s.variant.name}` : ''),
      quantity: 1,
      unitPrice: s.price,
      taxRate: s.service.taxRate,
      taxAmount: Math.round(s.price * Number(s.service.taxRate) / 100),
      lineTotal: s.price + Math.round(s.price * Number(s.service.taxRate) / 100),
      sortOrder: i,
      serviceId: s.serviceId,
    }));

    const subtotal = orderItems.reduce((sum, item) => sum + item.unitPrice, 0);
    const taxTotal = orderItems.reduce((sum, item) => sum + item.taxAmount, 0);
    const total = subtotal + taxTotal;

    const lastOrder = await this.prisma.order.findFirst({
      where: { branchId },
      orderBy: { code: 'desc' },
      select: { code: true },
    });
    let nextNumber = 1;
    if (lastOrder?.code) {
      const match = lastOrder.code.match(/ORD-(\d+)-(\d+)/);
      if (match) nextNumber = parseInt(match[2]) + 1;
    }
    const dateStr = new Date().toISOString().split('T')[0].replace(/-/g, '');
    const code = `ORD-${dateStr}-${String(nextNumber).padStart(4, '0')}`;

    return this.prisma.order.create({
      data: {
        code,
        branchId,
        clientId: appointment.clientId,
        appointmentId: appointment.id,
        type: 'SERVICE',
        subtotal,
        taxTotal,
        total,
        balance: total,
        items: { create: orderItems },
      },
    });
  }

  async checkIn(id: string, branchId: string, userId: string) {
    return this.updateStatus(id, branchId, userId, 'ARRIVED');
  }

  async startService(id: string, branchId: string, userId: string) {
    return this.updateStatus(id, branchId, userId, 'IN_SERVICE');
  }

  async complete(id: string, branchId: string, userId: string) {
    return this.updateStatus(id, branchId, userId, 'COMPLETED');
  }

  async cancel(id: string, branchId: string, userId: string, reason: string) {
    return this.updateStatus(id, branchId, userId, 'CANCELLED', reason);
  }

  async noShow(id: string, branchId: string, userId: string) {
    return this.updateStatus(id, branchId, userId, 'NO_SHOW');
  }

  async getAvailability(branchId: string, date: string, serviceId: string, staffId?: string, roomId?: string) {
    return this.availability.getAvailableSlots(branchId, new Date(date), serviceId, staffId, roomId);
  }
}
