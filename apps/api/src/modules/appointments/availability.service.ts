import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export interface TimeSlot {
  start: Date;
  end: Date;
  staffId?: string;
  roomId?: string;
}

@Injectable()
export class AvailabilityService {
  constructor(private prisma: PrismaService) {}

  async getAvailableSlots(
    branchId: string,
    date: Date,
    serviceId: string,
    staffId?: string,
    roomId?: string,
  ): Promise<TimeSlot[]> {
    const service = await this.prisma.service.findUnique({
      where: { id: serviceId },
      include: { variants: true },
    });
    if (!service) throw new Error('Service not found');

    const duration = service.durationMin;
    const buffer = service.bufferMin;
    const totalDuration = duration + buffer;

    const dayStart = new Date(date);
    dayStart.setHours(9, 0, 0, 0);
    const dayEnd = new Date(date);
    dayEnd.setHours(21, 0, 0, 0);

    const existingAppointments = await this.prisma.appointment.findMany({
      where: {
        branchId,
        startTime: { gte: dayStart, lt: dayEnd },
        status: { in: ['BOOKED', 'CONFIRMED', 'ARRIVED', 'IN_SERVICE'] },
      },
      include: { staff: true, services: true },
    });

    const staff = await this.prisma.staff.findMany({
      where: { branchId, isActive: true, role: 'THERAPIST', ...(staffId ? { id: staffId } : {}) },
      include: { services: true },
    });

    const rooms = await this.prisma.room.findMany({
      where: { branchId, isActive: true, ...(roomId ? { id: roomId } : {}) },
    });

    const slots: TimeSlot[] = [];
    const slotInterval = 30; // 30-minute intervals

    for (const staffMember of staff) {
      const canPerform = staffMember.services.some(s => s.serviceId === serviceId);
      if (!canPerform) continue;

      for (const room of rooms) {
        let currentTime = new Date(dayStart);
        while (currentTime < dayEnd) {
          const slotEnd = new Date(currentTime.getTime() + totalDuration * 60000);
          if (slotEnd > dayEnd) break;

          const hasConflict = existingAppointments.some(apt => {
            const aptStaff = apt.staff.some(s => s.staffId === staffMember.id);
            const aptRoom = apt.roomId === room.id;
            const timeOverlap = currentTime < apt.endTime && slotEnd > apt.startTime;
            return timeOverlap && (aptStaff || aptRoom);
          });

          if (!hasConflict) {
            slots.push({
              start: new Date(currentTime),
              end: slotEnd,
              staffId: staffMember.id,
              roomId: room.id,
            });
          }

          currentTime = new Date(currentTime.getTime() + slotInterval * 60000);
        }
      }
    }

    return slots.sort((a, b) => a.start.getTime() - b.start.getTime());
  }

  async checkAvailability(
    branchId: string,
    startTime: Date,
    endTime: Date,
    staffId?: string,
    roomId?: string,
    excludeAppointmentId?: string,
  ): Promise<boolean> {
    const where: any = {
      branchId,
      startTime: { lt: endTime },
      endTime: { gt: startTime },
      status: { in: ['BOOKED', 'CONFIRMED', 'ARRIVED', 'IN_SERVICE'] },
    };
    if (excludeAppointmentId) where.id = { not: excludeAppointmentId };

    const conflicts = await this.prisma.appointment.findMany({
      where,
      include: { staff: true },
    });

    for (const apt of conflicts) {
      if (staffId && apt.staff.some(s => s.staffId === staffId)) return false;
      if (roomId && apt.roomId === roomId) return false;
    }

    return true;
  }

  async getWalkInSlots(branchId: string, date: Date, durationMin: number) {
    return this.getAvailableSlots(branchId, date, { durationMin } as any);
  }
}