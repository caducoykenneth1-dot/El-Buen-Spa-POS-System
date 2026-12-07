import { IsArray, ValidateNested, IsUUID, IsEnum } from 'class-validator';
import { Type } from 'class-transformer';
import { AttendanceStatus } from '@prisma/client';

export class StaffAttendanceDto {
  @IsUUID()
  staffId: string;

  @IsEnum(AttendanceStatus)
  status: AttendanceStatus;
}

export class AttendanceCheckInDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => StaffAttendanceDto)
  attendance: StaffAttendanceDto[];
}