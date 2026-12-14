import { AttendanceStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsDateString, IsEnum, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class UpsertAttendanceDto {
  @IsString()
  staffId: string;

  @IsDateString()
  date: string;

  @IsOptional()
  @IsDateString()
  timeIn?: string;

  @IsOptional()
  @IsDateString()
  timeOut?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  breakMin?: number;

  @IsOptional()
  @IsEnum(AttendanceStatus)
  status?: AttendanceStatus;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

export class UpdateAttendanceDto {
  @IsOptional()
  @IsDateString()
  timeIn?: string | null;

  @IsOptional()
  @IsDateString()
  timeOut?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  breakMin?: number;

  @IsOptional()
  @IsEnum(AttendanceStatus)
  status?: AttendanceStatus;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string | null;
}
