import { BadRequestException, ConflictException } from '@nestjs/common';
import { AttendanceStatus } from '@prisma/client';

export function isAttendanceClockedIn(
  timeIn?: Date | null,
  timeOut?: Date | null,
): boolean {
  return Boolean(timeIn && !timeOut);
}

export function normalizeAttendanceStatus(
  status: AttendanceStatus,
  timeIn?: Date | null,
): AttendanceStatus {
  if (timeIn && (status === 'ABSENT' || status === 'ON_LEAVE')) {
    return 'PRESENT';
  }
  return status;
}

export function assertValidAttendanceState(
  status: AttendanceStatus,
  timeIn?: Date | null,
  timeOut?: Date | null,
): void {
  if (timeIn && !Number.isFinite(timeIn.getTime())) {
    throw new BadRequestException('Invalid clock-in time');
  }
  if (timeOut && !Number.isFinite(timeOut.getTime())) {
    throw new BadRequestException('Invalid clock-out time');
  }
  if (timeOut && !timeIn) {
    throw new BadRequestException('A clock-out requires a clock-in');
  }
  if (timeIn && timeOut && timeOut < timeIn) {
    throw new BadRequestException('Clock-out cannot be earlier than clock-in');
  }
  if ((status === 'ABSENT' || status === 'ON_LEAVE') && (timeIn || timeOut)) {
    throw new ConflictException('Staff with clock times cannot be marked absent or on leave');
  }
}
