import { BadRequestException, ConflictException } from '@nestjs/common';
import {
  assertValidAttendanceState,
  isAttendanceClockedIn,
  normalizeAttendanceStatus,
} from './attendance-state';

describe('attendance state', () => {
  const timeIn = new Date('2026-12-09T04:40:00.000Z');

  it('treats a clocked-in record as present when its stored status is absent', () => {
    expect(normalizeAttendanceStatus('ABSENT', timeIn)).toBe('PRESENT');
  });

  it('does not mark a clocked-out record as currently clocked in', () => {
    expect(isAttendanceClockedIn(timeIn, new Date('2026-12-09T08:00:00.000Z'))).toBe(false);
  });

  it('rejects marking an attendance record with clock times absent', () => {
    expect(() => assertValidAttendanceState('ABSENT', timeIn, null)).toThrow(ConflictException);
  });

  it('rejects a clock-out earlier than the clock-in', () => {
    expect(() => assertValidAttendanceState(
      'PRESENT',
      timeIn,
      new Date('2026-12-09T04:00:00.000Z'),
    )).toThrow(BadRequestException);
  });
});
